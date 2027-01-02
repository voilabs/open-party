// Browser worker agent. One room = one Xvfb display + one PulseAudio + one openbox + one browser (our own, Firefox ESR, Chromium, Brave or
// Tor Browser, via Tor) with a throwaway profile in tmpfs. Reachable only on the internal `ctl` network, with a shared secret.
import { spawn, type Subprocess } from 'bun';
import { mkdirSync, rmSync, readFileSync, writeFileSync, cpSync, readdirSync, existsSync, copyFileSync } from 'node:fs';
import { timingSafeEqual } from 'node:crypto';
import { connect } from 'node:net';
import os from 'node:os';
import { pageOf } from './page';
import { attachTunnel, cut, startRelay, tunnelSocket, type Relay, type TunnelData, type Way } from './relay';

const SECRET = process.env.WORKER_SECRET || '';
if (SECRET.length < 32) { console.error('[worker] WORKER_SECRET must be at least 32 chars'); process.exit(1); }
const MAX = Math.max(1, Number(process.env.WORKER_MAX_SESSIONS) || 4);
const TOR: Way = { host: process.env.TOR_SOCKS_HOST || 'tor', port: Number(process.env.TOR_SOCKS_PORT) || 9050 };
/** The other way out: next to the streamer (its exit.ts), which has it open only while the admin panel says so. */
const EXIT: Way = { host: process.env.EXIT_SOCKS_HOST || 'streamer', port: 1080 };
/** Tor, until the backend says otherwise. */
let way = TOR;
const SESSION_MEM_MB = Number(process.env.SESSION_MEM_MB) || 2560;
const FF = '/usr/lib/firefox-esr/firefox-esr', TB = '/opt/ow/tor-browser', PARTY = '/opt/ow/party';
type Kind = 'party' | 'firefox' | 'chromium' | 'brave' | 'tor';
/** Goes out through Tor and nothing else, whatever the panel has chosen or the owner lends. */
const torOnly = (k: Kind) => k === 'tor';
/** Brave is Chromium with other covers: started, locked down and saved the same way. */
const chromish = (b: Kind) => b === 'chromium' || b === 'brave';
/** The browsers this machine has, with their versions. */
const BROWSERS = (() => { const out: Partial<Record<Kind, string>> = {};
  for (const [k, f, exe] of [['party', `${PARTY}/version`, `${PARTY}/node_modules/electron/dist/electron`], ['firefox', '/opt/ow-firefox-version', FF], ['chromium', '/opt/ow/chromium-version', '/usr/bin/chromium'], ['brave', '/opt/ow/brave/version', '/usr/bin/brave-browser'], ['tor', `${TB}/version`, `${TB}/Browser/firefox`]] as [Kind, string, string][])
    if (existsSync(exe)) { let v = '?'; try { v = readFileSync(f, 'utf8').replace('Mozilla Firefox', 'Firefox').replace('Brave Browser', 'Brave').replace(/ built on.*/, '').trim(); } catch {} out[k] = v; }
  return out; })();
// KSM opt-in (Linux 6.4+): every Firefox started from here inherits it, so the host can merge the many identical memory
// pages of rooms running the same browser. Needs the host's KSM on (scripts/host-tune.sh); refused without
// CAP_SYS_RESOURCE, in which case nothing changes.
try {
  const { dlopen, FFIType } = require('bun:ffi');
  const libc = dlopen('libc.so.6', { prctl: { args: [FFIType.i32, FFIType.u64, FFIType.u64, FFIType.u64, FFIType.u64], returns: FFIType.i32 }, waitpid: { args: [FFIType.i32, FFIType.ptr, FFIType.i32], returns: FFIType.i32 } });
  // A closed browser leaves its helper processes to this one, the container's first. Nobody else collects them, and each would
  // hold a place under the process limit for good. Only what is still there at the next look: Bun collects its own at once.
  let left = new Set<number>();
  setInterval(() => { const now = new Set<number>();
    for (const d of readdirSync('/proc')) if (/^\d+$/.test(d)) try { const f = readFileSync(`/proc/${d}/stat`, 'utf8').split(') ').pop()!.split(' '); if (f[0] === 'Z' && +f[1] === process.pid) now.add(+d); } catch {}
    for (const p of now) if (left.has(p)) { libc.symbols.waitpid(p, null, 1 /* WNOHANG */); now.delete(p); }
    left = now; }, 15_000);
  // Browsers run as the same user as this process: they must not be able to read its memory or its environment (the secret).
  if (libc.symbols.prctl(4 /* PR_SET_DUMPABLE */, 0, 0, 0, 0) !== 0) console.error('[worker] could not hide this process from the browsers');
  const r = libc.symbols.prctl(67 /* PR_SET_MEMORY_MERGE */, 1, 0, 0, 0);
  console.log(r === 0 ? '[worker] KSM merging on for browsers' : '[worker] KSM merging not allowed here (needs CAP_SYS_RESOURCE / kernel 6.4+)');
} catch { console.log('[worker] KSM merging unavailable'); }
/** A folder only root can write to. The room's own would not do: Firefox makes it writable again. */
const NO_DOWNLOADS = '/opt/ow/no-downloads';
const SCREEN = { w: 1920, h: 1080 };

const ABOUT = ['preferences', 'settings', 'firefoxview', 'logins', 'addons', 'debugging', 'devtools', 'profiles', 'support', 'config', 'policies', 'telemetry', 'processes', 'protections', 'downloads', 'profiling', 'serviceworkers', 'networking', 'memory', 'performance', 'sync', 'certificate', 'crashes', 'webrtc', 'translations', 'studies', 'cache', 'compat', 'glean', 'third-party', 'windows-messages', 'manage', 'editprofile', 'newprofile', 'import', 'restricted', 'torconnect', 'rulesets'];
type Sess = { browser: Kind; ff?: Subprocess; launchFf?: () => void; relaunches?: number[]; relay?: Relay; room: string; gen: string; display: number; dir: string; procs: Subprocess[]; started: number; cpu: number; rss: number; lastTicks?: number; lastAt?: number; pssAt?: number };
const sessions = new Map<string, Sess>();

const same = (got: string | null) => { const a = Buffer.from(got ?? ''), b = Buffer.from(SECRET); return a.length === b.length && timingSafeEqual(a, b); };
const json = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status, headers: { 'content-type': 'application/json' } });
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** A time zone the browser knows, or nothing. */
const zone = (z: unknown) => { if (typeof z !== 'string' || !/^[A-Za-z][A-Za-z0-9_+\/-]{1,63}$/.test(z)) return; try { new Intl.DateTimeFormat('en', { timeZone: z }); return z; } catch { return; } };

function freeDisplay() { for (let n = 10; n < 200; n++) if (![...sessions.values()].some((s) => s.display === n) && !existsSync(`/tmp/.X11-unix/X${n}`)) return n; throw new Error('no display'); }

async function waitFor(path: string, ms = 10000) { const t = Date.now(); while (!existsSync(path)) { if (Date.now() - t > ms) throw new Error('timeout ' + path); await wait(50); } }

// fresh: the control plane has no record of this room, so whatever runs here is an orphan and must not be handed out.
async function start(room: string, fresh = false, saved?: string, size?: { w: number; h: number }, fps = 30, home = false, tz?: string, browser: Kind = 'firefox') {
  if (!/^[0-9a-f-]{36}$/.test(room)) throw new Error('bad room id');
  if (sessions.has(room)) { if (!fresh) return sessions.get(room)!; await stop(room); }
  if (sessions.size >= MAX) throw new Error('worker full');
  const display = freeDisplay();
  const gen = crypto.randomUUID().slice(0, 8);
  crashed.delete(room); crashedAt.delete(room);
  const dir = `/tmp/rooms/${room}-${gen}`;  // per generation: a late cleanup of an old session can never hit this one
  mkdirSync(`${dir}/profile`, { recursive: true, mode: 0o700 });
  const pa = `/tmp/.X11-unix/pa-${display}`; mkdirSync(pa, { recursive: true, mode: 0o700 });
  // What another browser left behind is no use to this one.
  const mark = markOf(browser), resume = saved && browser !== 'tor' && (mark ? saved.startsWith(mark) : !/^[a-z]+:/.test(saved)) ? saved.slice(mark.length) : undefined;
  const s: Sess = { browser, room, gen, display, dir, procs: [], started: Date.now(), cpu: 0, rss: 0 };
  sessions.set(room, s);
  try {
    const env = { ...process.env, WORKER_SECRET: undefined, DISPLAY: `:${display}`, PULSE_SERVER: `unix:${pa}/native`, XDG_RUNTIME_DIR: dir, HOME: dir };
    const run = (cmd: string[], e = env) => { const p = spawn(cmd, { env: e, stdout: 'ignore', stderr: 'ignore' }); s.procs.push(p); p.exited.then(() => onExit(room, gen, cmd[0])); return p; };
    run(['Xvfb', `:${display}`, '-screen', '0', `${SCREEN.w}x${SCREEN.h}x24`, '-nolisten', 'tcp', '-ac', '-dpi', '96', '+extension', 'RANDR']);
    await waitFor(`/tmp/.X11-unix/X${display}`);
    run(['openbox', '--config-file', '/opt/ow/openbox.xml']);
    run(['pulseaudio', '--daemonize=no', '--exit-idle-time=-1', '--disallow-exit', '-n', '--use-pid-file=no', '--log-target=stderr',
      `--load=module-native-protocol-unix socket=${pa}/native auth-anonymous=1`, '--load=module-null-sink sink_name=room rate=48000 channels=2', '--load=module-always-sink']);
    await waitFor(`${pa}/native`);
    spawn(['pactl', 'set-default-sink', 'room'], { env }).exited;
    // No local DNS in this container: the proxy must be given as an address.
    const relay = await startRelay(() => (torOnly(browser) ? TOR : way), home && !torOnly(browser));
    if (sessions.get(room) !== s) { relay.close(); throw new Error('session stopped during start'); }  // stopped meanwhile: leave no orphan
    s.relay = relay;
    if (browser === 'party') { party(s, env, resume, size, tz); return s; }
    if (chromish(browser)) { chromium(s, env, resume, size, tz); return s; }
    // No part of the browser UI is a window-drag handle: Firefox never asks the window manager to move the window,
    // so it stays where openbox put it (maximized, full screen).
    mkdirSync(`${dir}/profile/chrome`, { recursive: true });
    writeFileSync(`${dir}/profile/chrome/userChrome.css`, '* { -moz-window-dragging: no-drag !important; }\n' +
      // One tab left: it has no close button.
      '.tabbrowser-tab:only-of-type .tab-close-button { display: none !important; }\n' +
      // Downloads and history are off: their buttons and menu entries go too.
      '.urlbarView, #extension-new-tab-notification, #extension-new-tab-notification-container, #extension-homepage-notification { display: none !important; }\n' + // App menu: only New Tab, Bookmarks, Find and Zoom are left; windows, private mode, passwords, add-ons, print, save,
      // settings, more tools, help and quit are gone (the matching policies block them too).
      // Browser chrome beyond tabs + address bar: Firefox View, sidebar, all-tabs list, account, extensions panel,
      // toolbar/tab/urlbar context menus (customize, move to window, send to device...) and the library are hidden.
      '#firefox-view-button, #sidebar-button, #sidebar-box, #sidebar-main, #alltabs-button, #fxa-toolbar-menu-button, #unified-extensions-button, ' +
      '#library-button, #home-button, #import-button, #save-to-pocket-button, #toolbar-context-menu, #tabContextMenu, #customizationui-widget-panel, ' +
      '#context_moveTabOptions, #context_sendTabToDevice, #context_openTabInWindow, #appMenu-bookmarks-button ~ toolbarseparator, ' +
      '#identity-popup-more-info-footer, #identity-popup-clear-sitedata-footer, #pageActionButton, #reader-mode-button, #picture-in-picture-button, ' +
      '#translations-button, #context-take-screenshot, #context-viewsource, #context-viewpartialsource-selection, #context-bookmarkpage, ' +
      '#appMenu-new-window-button2, #appMenu-new-private-window-button2, #appMenu-passwords-button, #appMenu-extensions-themes-button, ' +
      '#appMenu-print-button2, #appMenu-save-file-button2, #appMenu-settings-button, #appMenu-more-button2, #appMenu-help-button2, ' +
      '#appMenu-quit-button2, #appMenu-history-button, #appMenu-downloads-button, #appMenu-fxa-status2, #appMenu-fxa-separator, ' +
      '#appMenu-proton-update-banner, #appMenu-protonMainView toolbarseparator:has(+ #appMenu-print-button2), ' +
      '#appMenu-protonMainView toolbarseparator:has(+ #appMenu-settings-button), #appMenu-protonMainView toolbarseparator:has(+ #appMenu-quit-button2), ' +
      '#context-savepage, #context-savelink, #context-saveimage, #context-savevideo, #context-saveaudio, #context-openlinkintab + #context-openlinkinwindow, ' +
      '#context-openlinkinwindow, #context-openlinkprivate, #context-print-selection, #context-inspect, #context-inspect-a11y, ' +
      // Tor Browser's own: its new identity restarts the whole browser, the others are settings.
      '#new-identity-button, #appMenu-new-identity, #security-level-button, #appMenuNewCircuit ~ toolbarseparator, #_73a6fe31-595d-460b-a920-fcc0f8843232_-browser-action, ' +
      '#downloads-button, #history-panelmenu, #appMenu-history-button, #appMenu-downloads-button, #menu_openDownloads, #history-menu { display: none !important; }\n');
    // Settings pages answer to no policy (WebsiteFilter knows only web addresses): they stay empty.
    writeFileSync(`${dir}/profile/chrome/userContent.css`, `@-moz-document ${ABOUT.map((x) => `url-prefix("about:${x}")`).join(', ')} { :root { display: none !important; } }\n`);
    // The new-tab page is also the homepage. Installed by policy alone it arrives only after the first window has loaded,
    // so a fresh profile opened on an empty page. Put it in the profile beforehand: Firefox picks it up while starting.
    mkdirSync(`${dir}/profile/extensions`, { recursive: true });
    copyFileSync('/opt/ow/newtab.xpi', `${dir}/profile/extensions/newtab@openparty.local.xpi`);
    writeFileSync(`${dir}/profile/user.js`, readFileSync(browser === 'tor' ? '/opt/ow/tor-user.js' : '/opt/ow/user.js', 'utf8')
      .replace('__SOCKS_HOST__', '127.0.0.1').replace('__SOCKS_PORT__', String(s.relay.port)).replace('__DL__', NO_DOWNLOADS)
      // Painting faster than the stream's frame rate is work nobody sees.
      + `user_pref("layout.frame_rate", ${fps});\n`);
    // "Pick up where you left off": the room's last session file (tabs + their back/forward pages), kept briefly in Redis
    // by the server after an idle close, is put back into the fresh RAM profile and restored once on launch.
    if (resume) { writeFileSync(`${dir}/profile/sessionstore.jsonlz4`, Buffer.from(resume, 'base64'), { mode: 0o600 }); writeFileSync(`${dir}/profile/user.js`, 'user_pref("browser.sessionstore.resume_session_once", true);\n', { flag: 'a' }); }
    // The browser alone can be relaunched in place (same display, same RAM profile): a crash or the memory cap
    // then keeps the room's logins and open tabs instead of tearing the whole session down.
    s.launchFf = () => {
      // A step below the display and the sound: when the machine is short of time, those must not wait for a page.
      const p = spawn(['nice', '-n', '5', browser === 'tor' ? `${TB}/Browser/firefox` : FF, '--class', 'Encriva', '-profile', `${dir}/profile`, '--no-remote', ...(size ? ['--width', String(size.w), '--height', String(size.h)] : [])], { env: {
        ...env, MOZ_CRASHREPORTER_DISABLE: '1', MOZ_APP_LAUNCHER: 'encriva', OW_RATE_FILE: `/tmp/.X11-unix/rate-${display}`,
        // The clock of whoever opened the room. A container runs on UTC, so sites showed the wrong hour, and YouTube stops a
        // video after 45-60 seconds in a browser on UTC (Mozilla bug 2101361).
        ...(tz && browser !== 'tor' ? { TZ: tz } : {}),
        // No Tor of its own: the room's relay is the way out, and there is nothing to connect first.
        ...(browser === 'tor' ? { TOR_SKIP_LAUNCH: '1', TOR_PROVIDER: 'none', TOR_SOCKS_HOST: '127.0.0.1', TOR_SOCKS_PORT: String(relay.port), FONTCONFIG_PATH: `${TB}/Browser/fontconfig`, FONTCONFIG_FILE: 'fonts.conf' } : {}),
      }, stdout: 'ignore', stderr: 'ignore' });
      s.procs = s.procs.filter((x) => x !== s.ff); s.ff = p; s.procs.push(p);
      p.exited.then(() => { if (s.ff === p) browserExited(s); });
    };
    s.launchFf();
    return s;
  } catch (e) { if (sessions.get(room) === s) await stop(room); throw e; }  // never tear down a newer generation
}

/** What stands in front of a kept session, so that another browser is never given it. Firefox's has nothing. */
const SAVED = 'chromium:', OURS = 'party:', markOf = (b: Kind) => (b === 'party' ? OURS : chromish(b) ? SAVED : '');
/** No local DNS and no way around the relay, no graphics card, no cache on the disk (it is memory here). */
const ENGINE = (s: Sess) => [`--proxy-server=socks5://127.0.0.1:${s.relay!.port}`, '--proxy-bypass-list=<-loopback>', '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1', '--disable-quic', '--disable-background-networking', '--disable-breakpad',
  '--disable-gpu', '--ozone-platform=x11', '--force-device-scale-factor=1', '--autoplay-policy=no-user-gesture-required', '--disk-cache-size=1', '--media-cache-size=67108864', '--renderer-process-limit=3'];
/** Our own browser (browser/main.js). It writes its open tabs to one file and opens them again when it finds it. */
function party(s: Sess, env: Record<string, string | undefined>, resume: string | undefined, size: { w: number; h: number } | undefined, tz: string | undefined) {
  const prof = `${s.dir}/profile`;
  if (resume) writeFileSync(`${prof}/tabs.json`, Buffer.from(resume, 'base64'), { mode: 0o600 });
  s.launchFf = () => {
    const p = spawn(['nice', '-n', '5', `${PARTY}/node_modules/electron/dist/electron`, `--user-data-dir=${prof}`, '--class=Encriva', ...ENGINE(s), '--password-store=basic',
      '--disable-blink-features=PictureInPictureAPI,DocumentPictureInPictureAPI,FileSystemAccessLocal', ...(size ? [`--window-size=${size.w},${size.h}`] : [])],
      { env: { ...env, LD_PRELOAD: `${PARTY}/no-dialogs.so`, ...(tz ? { TZ: tz } : {}) }, stdout: 'ignore', stderr: 'ignore' });
    s.procs = s.procs.filter((x) => x !== s.ff); s.ff = p; s.procs.push(p);
    p.exited.then(() => { if (s.ff === p) browserExited(s); });
  };
  s.launchFf();
}

/** Brave's own bars and buttons stay away. */
const BRAVE = { sidebar: { sidebar_show_option: 3 }, show_side_panel_button: false, enable_window_closing_confirm: false, tabs_search_show: false, wallet: { show_wallet_icon_on_toolbar: false }, rewards: { show_brave_rewards_button_in_location_bar: false }, today: { should_show_toolbar_button: false }, brave_vpn: { show_button: false }, default_accelerators: {}, p3a: { notice_acknowledged: true } };
function chromium(s: Sess, env: Record<string, string | undefined>, resume: string | undefined, size: { w: number; h: number } | undefined, tz: string | undefined) {
  const prof = `${s.dir}/profile`, def = `${prof}/Default`; cpSync(`/opt/ow/${s.browser}/profile`, prof, { recursive: true }); mkdirSync(`${def}/Sessions`, { recursive: true, mode: 0o700 });
  // The window manager draws the frame, and it draws none: no minimise and close buttons, nothing to drag the window by.
  writeFileSync(`${def}/Preferences`, JSON.stringify({ ...JSON.parse(readFileSync(`${def}/Preferences`, 'utf8')), browser: { custom_chrome_frame: false, has_seen_welcome_page: true }, download: { default_directory: NO_DOWNLOADS }, profile: { exit_type: 'Normal', name: 'Open Party' }, ...(s.browser === 'brave' ? { brave: BRAVE } : {}) }));
  writeFileSync(`${prof}/First Run`, '');
  let again = false;
  if (resume) try { for (const [name, data] of Object.entries(JSON.parse(Buffer.from(resume, 'base64').toString()) as Record<string, string>)) if (/^(Session|Tabs)_\d+$/.test(name)) { writeFileSync(`${def}/Sessions/${name}`, Buffer.from(data, 'base64'), { mode: 0o600 }); again = true; } } catch {}
  s.launchFf = () => {
    for (const f of ['SingletonLock', 'SingletonSocket', 'SingletonCookie']) rmSync(`${prof}/${f}`, { force: true });
    const at = Date.now(), p = spawn(['nice', '-n', '5', s.browser === 'brave' ? 'brave-browser' : 'chromium', `--user-data-dir=${prof}`, '--class=Encriva', '--no-first-run', '--no-default-browser-check',
      ...ENGINE(s),
      // Brave reads its advert lists as components: with those off it blocks nothing.
      '--force-webrtc-ip-handling-policy=disable_non_proxied_udp', ...(s.browser === 'brave' ? [] : ['--disable-component-update']), '--disable-sync',
      '--password-store=basic', '--use-mock-keychain', '--hide-crash-restore-bubble',
      // No floating video windows, no media button, no tab search: only the tabs and the address bar.
      '--disable-blink-features=PictureInPictureAPI,DocumentPictureInPictureAPI', '--disable-features=GlobalMediaControls,WebAppInstallation,TabSearch,ReadingList,SplitView,MediaRouter',
      '--window-position=0,0', ...(size ? [`--window-size=${size.w},${size.h}`] : []), ...(again ? ['--restore-last-session'] : [])],
      { env: { ...env, ...(tz ? { TZ: tz } : {}) }, stdout: 'ignore', stderr: 'ignore' });
    s.procs = s.procs.filter((x) => x !== s.ff); s.ff = p; s.procs.push(p);
    p.exited.then((code) => { if (s.ff !== p) return;
      // Closing the last tab closes Chromium: that is no crash, a new window comes at once.
      const closed = code === 0 && Date.now() - at > 5000; again = !closed;
      if (closed && sessions.get(s.room) === s) try { rmSync(`${def}/Sessions`, { recursive: true, force: true }); return s.launchFf!(); } catch {}
      browserExited(s); });
  };
  s.launchFf();
}

async function stop(room: string) {
  const s = sessions.get(room); if (!s) return false;
  sessions.delete(room);
  s.relay?.close();
  for (const p of s.procs.reverse()) try { p.kill('SIGKILL'); } catch {}
  // Profile, downloads, cache: all in tmpfs (RAM). Removed once every process has really exited.
  await Promise.race([Promise.all(s.procs.map((p) => p.exited)), wait(5000)]);
  rmSync(s.dir, { recursive: true, force: true }); rmSync(`/tmp/.X11-unix/pa-${s.display}`, { recursive: true, force: true }); rmSync(`/tmp/.X11-unix/X${s.display}`, { force: true }); rmSync(`/tmp/.X11-unix/rate-${s.display}`, { force: true });
  return true;
}

const RELAUNCH_MAX = 3, RELAUNCH_WINDOW = 10 * 60_000;
/** The browser died (crash, or killed over the memory cap): start it again on the same profile, a few times at most. */
function browserExited(s: Sess) {
  if (sessions.get(s.room) !== s) return;
  const now = Date.now(); s.relaunches = (s.relaunches ?? []).filter((t) => now - t < RELAUNCH_WINDOW);
  if (s.relaunches.length >= RELAUNCH_MAX || !s.launchFf) { onExit(s.room, s.gen, 'browser (relaunch budget spent)'); return; }
  s.relaunches.push(now); console.log(`[worker] browser exited in ${s.room}, relaunching on the same profile (${s.relaunches.length}/${RELAUNCH_MAX})`);
  try { s.launchFf(); } catch { onExit(s.room, s.gen, 'browser relaunch'); }
}
const crashed = new Map<string, string>(); const crashedAt = new Map<string, number>();  // room → generation of the browser that died (so a late report never hits its replacement)
function onExit(room: string, gen: string, what: string) { const s = sessions.get(room); if (!s || s.gen !== gen) return; crashed.set(room, gen); crashedAt.set(room, Date.now()); console.log(`[worker] ${what} exited in ${room}, stopping session`); stop(room); }

// How many processors the whole machine really uses, over the last 15 seconds. The load average also counts what only waits
// its turn, so a machine with time to spare looked nearly full. Time taken by the host's other guests counts as used.
const cpuTimes = () => { try { const v = readFileSync('/proc/stat', 'utf8').split('\n')[0].trim().split(/\s+/).slice(1, 9).map(Number), all = v.reduce((a, b) => a + b, 0); return { all, used: all - v[3] - v[4] }; } catch { return null; } };
const cpuSeen = [cpuTimes()];
setInterval(() => { cpuSeen.push(cpuTimes()); if (cpuSeen.length > 4) cpuSeen.shift(); }, 5000);
function cpuBusy() { const a = cpuSeen[0], b = cpuSeen.at(-1); return a && b && b.all > a.all ? (b.used - a.used) / (b.all - a.all) * os.cpus().length : undefined; }

// Resource accounting per session from /proc: RSS and CPU of each process tree. Over the memory cap = killed.
const TICK = 100; // USER_HZ
function treeOf(pids: number[]) {
  const all = readdirSync('/proc').filter((x) => /^\d+$/.test(x)).map(Number);
  const parent = new Map<number, number>();
  for (const p of all) try { const st = readFileSync(`/proc/${p}/stat`, 'utf8'); parent.set(p, Number(st.slice(st.lastIndexOf(')') + 2).split(' ')[1])); } catch {}
  const out = new Set(pids); let grew = true;
  while (grew) { grew = false; for (const [p, pp] of parent) if (out.has(pp) && !out.has(p)) { out.add(p); grew = true; } }
  return [...out];
}
setInterval(() => {
  for (const s of sessions.values()) {
    let ticks = 0, rss = 0; const pids = treeOf(s.procs.map((x) => x.pid)), now = Date.now();
    for (const p of pids) try {
      const f = readFileSync(`/proc/${p}/stat`, 'utf8').split(') ')[1].split(' '); ticks += Number(f[11]) + Number(f[12]); rss += Number(f[21]) * 4096;
    } catch {}
    if (s.lastTicks !== undefined) s.cpu = Math.round(((ticks - s.lastTicks) / TICK) / ((now - s.lastAt!) / 1000) * 100);
    s.lastTicks = ticks; s.lastAt = now;
    // PSS, not RSS: Firefox runs many processes sharing the same libraries, and summing RSS counted those pages
    // once per process (a ~1 GB browser looked like 1.8 GB and was killed for nothing). But the kernel walks every page to
    // add it up and holds the browser up meanwhile, so it is asked now and then, and at once when RSS says it may matter.
    if (now - (s.pssAt ?? 0) > 30_000 || (rss / 1048576 > SESSION_MEM_MB && now - (s.pssAt ?? 0) > 6000)) {
      let sum = 0;
      for (const p of pids) try { sum += Number(/^Pss:\s+(\d+)/m.exec(readFileSync(`/proc/${p}/smaps_rollup`, 'utf8'))?.[1]) * 1024 || 0; } catch {}
      s.rss = Math.round((sum || rss) / 1048576); s.pssAt = now;
    }
    if (s.rss > SESSION_MEM_MB) {
      // Over the cap: kill only the browser's process tree; browserExited() brings it back with the same profile.
      s.pssAt = 0; if (s.ff && s.launchFf) { console.log(`[worker] ${s.room} over memory cap (${s.rss} MB), restarting the browser`); for (const p of treeOf([s.ff.pid]).reverse()) try { process.kill(p, 'SIGKILL'); } catch {} }
      else { console.log(`[worker] ${s.room} over memory cap (${s.rss} MB), stopping`); crashed.set(s.room, s.gen); crashedAt.set(s.room, Date.now()); stop(s.room); }
    }
  }
}, 3000);

/** The panel changed the way out: open rooms follow at once, and nothing goes on over the old one. */
function setWay(to: unknown) { const w = to === 'exit' ? EXIT : TOR; if (w === way) return; way = w; for (const s of sessions.values()) if (!torOnly(s.browser) && s.relay && !s.relay.home && !s.relay.waiting) cut(s.relay); }
function reachable(at = way): Promise<boolean> {
  return new Promise((res) => {
    const c = connect({ host: at.host, port: at.port, family: 4 }); const t = setTimeout(() => { c.destroy(); res(false); }, 2000);
    // SOCKS5 greeting: Tor and our own exit answer 05 00.
    c.on('connect', () => { at.ip = c.remoteAddress; c.write(Buffer.from([5, 1, 0])); });
    c.on('data', (d) => { clearTimeout(t); c.destroy(); res(d[0] === 5 && d[1] === 0); });
    c.on('error', () => { clearTimeout(t); at.ip = undefined; res(false); });
  });
}

// Link previews for chat: fetched the way the room's browser goes out, so the viewers' IPs never reach the site, nor the server's while that is Tor or a proxy.
// The image comes back inline (small, capped) for the same reason. Nothing is kept.
async function torGet(url: string, max: number, out: Way) {
  const p = Bun.spawn(['curl', '-sL', '--max-redirs', '3', '--max-time', '10', '--max-filesize', String(max), '--proto', '=http,https', '--proto-redir', '=http,https',
    '--socks5-hostname', `${out.host}:${out.port}`, '-A', 'Mozilla/5.0 (Windows NT 10.0; rv:128.0) Gecko/20100101 Firefox/128.0', '-H', 'Accept-Language: tr,en;q=0.8',
    '-w', '\n%{content_type}', '-o', '-', url], { stdout: 'pipe', stderr: 'ignore' });
  const buf = Buffer.from(await new Response(p.stdout).arrayBuffer()); if ((await p.exited) !== 0) return null;
  const nl = buf.lastIndexOf(10); return { body: buf.subarray(0, nl), type: buf.subarray(nl + 1).toString().split(';')[0].trim().toLowerCase() };
}
// Pages can be megabytes; the head (where the meta tags live) is enough: read the first bytes, then stop.
async function torHtml(url: string, max: number, out: Way) {
  const p = Bun.spawn(['curl', '-sL', '--max-redirs', '3', '--max-time', '10', '--proto', '=http,https', '--proto-redir', '=http,https', '-H', 'Accept: text/html',
    '--socks5-hostname', `${out.host}:${out.port}`, '-A', 'Mozilla/5.0 (Windows NT 10.0; rv:128.0) Gecko/20100101 Firefox/128.0', '-H', 'Accept-Language: tr,en;q=0.8', url], { stdout: 'pipe', stderr: 'ignore' });
  const rd = p.stdout.getReader(); const parts: Uint8Array[] = []; let n = 0;
  try { while (n < max) { const { value, done } = await rd.read(); if (done) break; parts.push(value); n += value.length; if (/<\/head>/i.test(Buffer.from(value).toString('latin1'))) break; } } finally { p.kill(); }
  const html = Buffer.concat(parts).subarray(0, max).toString('utf8'); return /<(html|head|meta|title)\b/i.test(html) ? html : null;
}
const ent = (x: string) => x.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n));
async function og(raw: string, out: Way) {
  let url: URL; try { url = new URL(raw); } catch { return { error: 'bad url' }; }
  if (!/^https?:$/.test(url.protocol)) return { error: 'bad url' };
  const html = await torHtml(url.href, 600_000, out); if (!html) return { error: 'no preview' };
  const meta = (k: string) => { for (const m of html.matchAll(/<meta\b[^>]*>/gi)) { const t = m[0]; if (new RegExp(`(?:property|name)=["']${k}["']`, 'i').test(t)) { const c = t.match(/content=["']([^"']*)["']/i); if (c) return ent(c[1]).trim(); } } return ''; };
  const title = (meta('og:title') || meta('twitter:title') || ent(html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] || '').trim()).slice(0, 200);
  const description = (meta('og:description') || meta('twitter:description') || meta('description')).slice(0, 300);
  const site = (meta('og:site_name') || url.hostname.replace(/^www\./, '')).slice(0, 80);
  let image: string | undefined; const src = meta('og:image') || meta('twitter:image');
  if (src) { try { const iu = new URL(src, url); if (/^https?:$/.test(iu.protocol)) { const im = await torGet(iu.href, 350_000, out); if (im && /^image\/(png|jpe?g|webp|gif)$/.test(im.type) && im.body.length) image = `data:${im.type};base64,${im.body.toString('base64')}`; } } catch {} }
  if (!title && !description) return { error: 'no preview' };
  return { title, description, site, image };
}

Bun.serve<TunnelData>({
  port: 9400, hostname: '0.0.0.0',
  websocket: tunnelSocket,
  async fetch(req, srv) {
    const u = new URL(req.url);
    if (u.pathname === '/health') {
      // Without the secret only a sign of life: behind a tunnel anyone can ask, and the rest names the open rooms.
      if (!same(req.headers.get('x-worker-secret'))) return json({ ok: true });
      const [tor, exit] = await Promise.all([reachable(TOR), way === EXIT && reachable()]);
      return json({ ok: true, tor, exit, way: way === EXIT ? 'exit' : 'tor', max: MAX, live: sessions.size, load: os.loadavg()[0], busy: cpuBusy(), cpus: os.cpus().length, memTotal: os.totalmem(), memFree: os.freemem(), tbVersion: BROWSERS.firefox ?? '?', browsers: BROWSERS,
        crashed: drain(),sessions: [...sessions.values()].map((s) => ({ room: s.room, browser: s.browser, display: s.display, started: s.started, cpu: s.cpu, rssMb: s.rss })) });
    }
    if (!same(req.headers.get('x-worker-secret'))) return json({ error: 'forbidden' }, 403);
    const m = u.pathname.match(/^\/sessions\/([0-9a-f-]{36})$/);
    if (m && req.method === 'PUT') {
      const body = await req.json().catch(() => ({})) as { resume?: string; size?: { w?: number; h?: number }; fps?: number; home?: boolean; tz?: unknown; way?: string; browser?: string };
      setWay(body.way);
      const kind = (body.browser ?? 'firefox') as Kind; if (!Object.hasOwn(BROWSERS, kind)) return json({ error: 'this browser is not on this server' }, 400);
      // Fail closed: no browser without its way out, unless the owner's own connection takes its place.
      const out = torOnly(kind) ? TOR : way;
      if ((!body.home || torOnly(kind)) && !(await reachable(out))) return json({ error: `${out === EXIT ? 'exit' : 'tor'} unavailable` }, 503);
      const sz = body.size && Number.isInteger(body.size.w) && Number.isInteger(body.size.h) && body.size.w! >= 320 && body.size.w! <= SCREEN.w && body.size.h! >= 320 && body.size.h! <= SCREEN.h ? { w: body.size.w!, h: body.size.h! } : undefined;
      try { const s = await start(m[1], u.searchParams.get('fresh') === '1', typeof body.resume === 'string' ? body.resume : undefined, sz, Math.max(15, Math.min(60, Math.round(Number(body.fps)) || 30)), !!body.home, zone(body.tz), kind); return json({ display: s.display, gen: s.gen }); } catch (e) { return json({ error: String((e as Error).message) }, 503); }
    }
    if (m && req.method === 'DELETE') return json({ stopped: await stop(m[1]) });
    const rs = u.pathname.match(/^\/sessions\/([0-9a-f-]{36})\/resume$/);
    if (rs && req.method === 'GET') {  // the live session file (open tabs), read just before an idle close
      const s = sessions.get(rs[1]); if (!s) return json({ error: 'no session' }, 404);
      if (s.browser === 'party') try { return json({ data: OURS + readFileSync(`${s.dir}/profile/tabs.json`).toString('base64') }); } catch {}
      if (chromish(s.browser)) try { const at = `${s.dir}/profile/Default/Sessions`, out: Record<string, string> = {};
        for (const f of readdirSync(at)) out[f] = readFileSync(`${at}/${f}`).toString('base64');
        if (Object.keys(out).length) return json({ data: SAVED + Buffer.from(JSON.stringify(out)).toString('base64') }); } catch {}
      for (const f of ['sessionstore-backups/recovery.jsonlz4', 'sessionstore-backups/recovery.baklz4']) { try { return json({ data: readFileSync(`${s.dir}/profile/${f}`).toString('base64') }); } catch {} }
      return json({ error: 'no session file' }, 404);
    }
    // What is open in the room, for the admin panel. Only while its pages leave through the site's own connection: never with Tor, nor
    // with the connection of the room's owner. Whether the exit is the site's own or a proxy, the backend knows (admin.ts).
    const pg = u.pathname.match(/^\/sessions\/([0-9a-f-]{36})\/page$/);
    if (pg && req.method === 'GET') { const s = sessions.get(pg[1]), r = s?.relay; if (!s || !r) return json({ error: 'no session' }, 404);
      return json(way !== EXIT || torOnly(s.browser) || r.home || r.waiting || r.heldUntil > Date.now() ? { hidden: true } : { url: pageOf(s.browser, `${s.dir}/profile`) }); }
    if (u.pathname === '/way' && req.method === 'PUT') { setWay((await req.json().catch(() => ({})) as any).way); return json({ ok: true }); }
    if (u.pathname === '/og' && req.method === 'GET') return json(await og(u.searchParams.get('url') || '', u.searchParams.has('tor') ? TOR : way));
    const nc = u.pathname.match(/^\/sessions\/([0-9a-f-]{36})\/circuit$/);
    if (nc && req.method === 'POST') { const s = sessions.get(nc[1]); if (!s?.relay) return json({ error: 'no session' }, 404); s.relay.ns = crypto.randomUUID(); return json({ ok: true }); }
    // The room's browser goes out through its owner's computer while this socket (the backend's, from the desktop app) is open.
    const tn = u.pathname.match(/^\/sessions\/([0-9a-f-]{36})\/tunnel$/);
    if (tn) { const s = sessions.get(tn[1]); return s?.relay && !torOnly(s.browser) ? attachTunnel(req, srv, s.relay) : json({ error: 'no session' }, 404); }
    return json({ error: 'not found' }, 404);
  },
});
// Crash reports stay listed for a minute (not drained on read): a lost health response or another prober can't swallow one; the server dedupes by room+gen.
function drain() { const now = Date.now(); for (const [room] of crashed) { const t = crashedAt.get(room) ?? now; if (now - t > 60_000) { crashed.delete(room); crashedAt.delete(room); } } return [...crashed].map(([room, gen]) => ({ room, gen })); }
process.on('SIGTERM', () => { for (const r of [...sessions.keys()]) stop(r); process.exit(0); });
// A restarted worker owns no displays: X/pulse sockets left in the shared volume are dead and would make the streamer
// (and freeDisplay) treat them as live. Remove them before serving.
try { for (const f of readdirSync('/tmp/.X11-unix')) if (/^(X\d+|pa-\d+|rate-\d+)$/.test(f)) rmSync(`/tmp/.X11-unix/${f}`, { recursive: true, force: true }); } catch {}
console.log(`[worker] ready, max ${MAX} sessions`);
