// Open Party's own browser: Chromium's engine (Electron) under our own tabs and address bar, and nothing else. What the big
// browsers bring along (extensions, sync, component services, their own pages) is what makes a room heavy.
// Everything drawn around the page is one small page of ours (ui.html); pages can't reach it.
const { app, BaseWindow, WebContentsView, session, ipcMain, protocol, Menu, clipboard } = require('electron');
const { readFileSync, writeFileSync, renameSync } = require('node:fs');
const { join, extname } = require('node:path');

const BAR = 84, NEW = 'ow://newtab/', SEARCH = 'https://encriva.com/search?spyView=0&q=';
/** A tab nobody has looked at for this long, and that makes no sound, gives its memory back until it is opened again. */
const SLEEP = 5 * 60_000;
const arg = (k) => app.commandLine.getSwitchValue(k);
const web = (u) => /^https?:\/\//i.test(u);

app.enableSandbox();
Menu.setApplicationMenu(null);
protocol.registerSchemesAsPrivileged([{ scheme: 'ow', privileges: { standard: true, secure: true } }]);
const agent = () => app.userAgentFallback.replace(/ (Electron|open-party-browser)\/\S+/g, '').replace(/Chrome\/(\d+)\S*/, 'Chrome/$1.0.0.0');

// --- our own pages: a fixed list of files, nothing else on the disk
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.ico': 'image/x-icon', '.woff2': 'font/woff2' };
const serve = (hosts) => ({ url }) => {
  const u = new URL(url), dir = hosts[u.hostname], file = u.pathname === '/' ? `/${u.hostname}.html` : u.pathname;
  if (!dir || !/^\/[\w-]+(\/[\w-]+)?(\.[\w-]+)+$/.test(file) || !TYPES[extname(file)]) return new Response('', { status: 404 });
  try { return new Response(readFileSync(join(__dirname, dir, file)), { headers: { 'content-type': TYPES[extname(file)] } }); } catch { return new Response('', { status: 404 }); }
};

let win, ui, full = false, over = false, menu = [], asking = null;
/** view is null while the tab sleeps; kept is then its history. */
const tabs = []; let on = null, ids = 0;
const wc = (t = on) => t?.view?.webContents;
const say = (m) => { if (!ui.webContents.isDestroyed()) ui.webContents.send('ui', m); };

// --- what the bar shows
let due;
const shown = (u) => !u || u.startsWith('ow://newtab') || u === 'about:blank' ? '' : u.startsWith('ow://error') ? new URL(u).searchParams.get('u') ?? '' : u;
function tell() {
  clearTimeout(due); due = setTimeout(() => { const c = wc(); if (!c) return;
    say({ t: 'state', on: on.id, url: shown(c.getURL()), back: c.navigationHistory.canGoBack(), fwd: c.navigationHistory.canGoForward(), loading: on.loading,
      tabs: tabs.map((t) => ({ id: t.id, title: t.title, icon: t.icon, loading: t.loading, loud: t.loud, muted: !!wc(t)?.isAudioMuted() })) }); }, 30);
  keep();
}
const layout = () => { const { width, height } = win.getContentBounds();
  ui.setBounds({ x: 0, y: 0, width, height: over ? height : BAR }); on?.view?.setBounds(full ? { x: 0, y: 0, width, height } : { x: 0, y: BAR, width, height: Math.max(0, height - BAR) }); };
/** The bar's page grows over the whole window while a menu or a question is open. */
const cover = (yes) => { over = yes; ui.setVisible(!full || yes); layout(); if (yes) ui.webContents.focus(); };

// --- "pick up where you left off": the open tabs with their back and forward pages
const FILE = () => join(app.getPath('userData'), 'tabs.json'); let later;
const history = (t) => { if (!t.view) return t.kept; const h = wc(t).navigationHistory, all = h.getAllEntries(), i = h.getActiveIndex(), from = Math.max(0, i - 8); return { index: i - from, entries: all.slice(from, i + 9) }; };
const save = () => { try { writeFileSync(`${FILE()}.new`, JSON.stringify({ on: tabs.indexOf(on), tabs: tabs.map(history).filter((h) => h?.entries.length) }), { mode: 0o600 }); renameSync(`${FILE()}.new`, FILE()); } catch {} };
const keep = () => { later ??= setTimeout(() => { later = undefined; save(); }, 1000); };

// --- tabs
const PAGE = { sandbox: true, contextIsolation: true, nodeIntegrationInSubFrames: true, devTools: false, disableDialogs: true, spellcheck: false, webviewTag: false, autoplayPolicy: 'no-user-gesture-required', navigateOnDragDrop: false, safeDialogs: true };
/** Nothing opens the machine's file window: the engine itself is told to refuse, in the page and in every frame. */
function noFiles(c) {
  const d = c.debugger, set = (id) => { for (const [m, p] of [['Page.enable', {}], ['Page.setInterceptFileChooserDialog', { enabled: true, cancel: true }], ['Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: false, flatten: true }]]) d.sendCommand(m, p, id).catch(() => {}); };
  try { d.attach('1.3'); } catch { return; }
  d.on('message', (_, m, p) => { if (m === 'Target.attachedToTarget' && /page|frame/.test(p.targetInfo.type)) set(p.sessionId); }); set();
}
function wake(t, given) {
  const v = t.view = new WebContentsView(given ? { webContents: given } : { webPreferences: PAGE }), c = v.webContents;
  v.setBackgroundColor('#0f1113'); c.setWebRTCIPHandlingPolicy('disable_non_proxied_udp'); c.setUserAgent(agent()); noFiles(c);
  const nav = (e) => { const u = e.url; if (!web(u) && !/^(about:blank|about:srcdoc|blob:|data:)/.test(u) && !u.startsWith('ow://newtab')) e.preventDefault(); };
  c.on('will-frame-navigate', nav); c.on('will-redirect', nav); c.on('will-attach-webview', (e) => e.preventDefault());
  // A page that asks "leave this site?" is left.
  c.on('will-prevent-unload', (e) => e.preventDefault());
  // New windows become tabs; one opened by a script keeps its opener, or signing in elsewhere would not come back.
  c.setWindowOpenHandler(({ url, disposition }) => (web(url) || url === 'about:blank' || url === '' ? { action: 'allow', overrideBrowserWindowOptions: { webPreferences: PAGE }, createWindow: (o) => { const n = open(null, { given: o.webContents, after: t, back: disposition === 'background-tab' }); if (!o.webContents) wc(n).loadURL(url || 'about:blank'); return wc(n); } } : { action: 'deny' }));
  c.on('page-title-updated', (_, title) => { t.title = title; tell(); });
  c.on('page-favicon-updated', (_, all) => { t.icon = all.find((x) => /^(https?|data):/.test(x)); tell(); });
  c.on('did-start-navigation', (e) => { if (e.isMainFrame && !e.isSameDocument) { t.icon = undefined; answer(t); } });
  c.on('did-start-loading', () => { t.loading = true; tell(); }); c.on('did-stop-loading', () => { t.loading = false; tell(); });
  // A site that names no colour of its own expects paper.
  c.on('did-navigate', (_, u) => { v.setBackgroundColor(u.startsWith('ow:') ? '#0f1113' : '#ffffff'); t.title = c.getTitle() || shown(u); tell(); }); c.on('did-navigate-in-page', tell);
  c.on('audio-state-changed', (e) => { t.loud = e.audible; tell(); });
  c.on('did-fail-load', (_, code, why, u, main) => { if (main && code !== -3 && !u.startsWith('ow:')) sorry(c, u, why); });
  c.on('render-process-gone', (_, d) => { if (d.reason !== 'clean-exit') sorry(c, c.getURL(), 'CRASHED'); });
  c.on('enter-html-full-screen', () => { if (t !== on) return; full = true; cover(false); }); c.on('leave-html-full-screen', () => { if (t !== on) return; full = false; cover(false); });
  c.on('context-menu', (_, p) => t === on && rightClick(c, p));
  c.on('found-in-page', (_, r) => say({ t: 'found', at: r.activeMatchOrdinal, of: r.matches }));
  c.on('before-input-event', keys); c.on('zoom-changed', (_, d) => zoom(d === 'in' ? 1 : -1));
  c.on('destroyed', () => { if (t.view === v) close(t, true); });  // a page that closed itself
  if (t.kept) { c.navigationHistory.restore(t.kept).catch(() => {}); t.kept = undefined; }
  return c;
}
const sorry = (c, u, why) => { if (!c.isDestroyed()) c.loadURL(`ow://error/?u=${encodeURIComponent(u)}&c=${encodeURIComponent(why)}`).catch(() => {}); };
function open(url, { given, after, back } = {}) {
  const t = { id: ++ids, title: '', seen: Date.now(), loading: false, loud: false };
  tabs.splice(after ? tabs.indexOf(after) + 1 : tabs.length, 0, t); const c = wake(t, given);
  if (url) c.loadURL(url).catch(() => {});
  if (!back || !on) show(t); else tell();
  return t;
}
function show(t) {
  if (!t || t === on) return; const was = on; on = t; full = false; if (was) was.seen = Date.now();
  if (!t.view) wake(t);
  win.contentView.addChildView(t.view, 0); cover(false); if (was?.view) win.contentView.removeChildView(was.view);
  say({ t: 'findoff' }); wc().focus(); tell();
}
/** The last tab stays: a room without one would have nothing to show. */
function close(t, gone) {
  const i = tabs.indexOf(t); if (i < 0) return; if (tabs.length === 1) { if (!gone) return; open(NEW); }
  answer(t); tabs.splice(tabs.indexOf(t), 1); if (t === on) { show(tabs[Math.min(i, tabs.length - 1)]); }
  const v = t.view; t.view = null; if (v && !gone) v.webContents.close(); tell();
}
setInterval(() => { for (const t of tabs) if (t !== on && t.view && !t.loud && !t.loading && Date.now() - t.seen > SLEEP) { t.kept = history(t); const v = t.view; t.view = null; v.webContents.close(); } }, 60_000);

// --- the address bar: an address is opened, anything else is searched
function go(text) {
  const v = text.trim(); if (!v) return; let u = SEARCH + encodeURIComponent(v);
  if (web(v)) u = v; else if (!/\s/.test(v) && /^(\[[0-9a-f:]+\]|[^\s/:?#@]+\.[a-z0-9-]{2,}|\d+(\.\d+){3})(:\d+)?([/?#].*)?$/i.test(v)) u = `https://${v}`;
  try { new URL(u); } catch { return; } wc().loadURL(u).catch(() => {}); wc().focus();
}
const ZOOM = [.5, .67, .75, .8, .9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3];
function zoom(d) { const c = wc(), at = c.getZoomFactor(), i = ZOOM.reduce((b, z, j) => Math.abs(z - at) < Math.abs(ZOOM[b] - at) ? j : b, 0), z = d ? ZOOM[Math.max(0, Math.min(ZOOM.length - 1, i + d))] : 1; c.setZoomFactor(z); say({ t: 'note', text: `Zoom ${Math.round(z * 100)}%` }); }
const step = (d) => show(tabs[(tabs.indexOf(on) + d + tabs.length) % tabs.length]);
const back = () => wc().navigationHistory.goBack(), fwd = () => wc().navigationHistory.goForward(), again = () => { const u = wc().getURL(); if (u.startsWith('ow://error')) wc().loadURL(shown(u)).catch(() => {}); else wc().reload(); };
const address = () => { if (full) return; ui.webContents.focus(); say({ t: 'address' }); };
function keys(e, k) {
  if (k.type !== 'keyDown') return; const c = k.control || k.meta, key = k.key.toLowerCase(); let f;
  if (c && !k.alt) f = key === 't' ? () => { open(NEW); } : key === 'w' ? () => close(on) : key === 'l' ? address : key === 'r' ? again : key === 'f' ? () => { if (!full) { ui.webContents.focus(); say({ t: 'find' }); } }
    : key === 'tab' ? () => step(k.shift ? -1 : 1) : key === 'pagedown' ? () => step(1) : key === 'pageup' ? () => step(-1) : key === '+' || key === '=' ? () => zoom(1) : key === '-' ? () => zoom(-1) : key === '0' ? () => zoom(0)
    : /^[1-8]$/.test(key) ? () => show(tabs[key - 1]) : key === '9' ? () => show(tabs.at(-1)) : /^[psoujh]$/.test(key) ? () => {} : undefined;
  else if (k.alt && !c) f = key === 'arrowleft' ? back : key === 'arrowright' ? fwd : key === 'd' ? address : undefined;
  else f = key === 'f5' ? again : key === 'f6' ? address : /^f(1|3|7|11|12)$/.test(key) ? () => {} : undefined;
  if (f) { e.preventDefault(); f(); }
}

// --- right click
function rightClick(c, p) {
  if (full) return; const e = p.editFlags, it = [], add = (label, run, off) => it.push({ label, run, off }), line = () => it.length && it.at(-1).label && it.push({});
  const copy = (s) => clipboard.writeText(s);
  if (web(p.linkURL)) { add('Open link in new tab', () => open(p.linkURL, { after: on, back: true })); add('Copy link', () => copy(p.linkURL)); line(); }
  if (p.mediaType === 'image' && web(p.srcURL)) { add('Open image in new tab', () => open(p.srcURL, { after: on, back: true })); add('Copy image address', () => copy(p.srcURL)); line(); }
  if (p.isEditable) { add('Cut', () => c.cut(), !e.canCut); add('Copy', () => c.copy(), !e.canCopy); add('Paste', () => c.paste(), !e.canPaste); add('Select all', () => c.selectAll()); }
  else if (p.selectionText.trim()) { const s = p.selectionText.trim(); add('Copy', () => c.copy()); add(`Search for “${s.length > 24 ? `${s.slice(0, 24)}…` : s}”`, () => open(SEARCH + encodeURIComponent(s.slice(0, 500)), { after: on })); }
  if (!it.length || !it.at(-1).label) { add('Back', back, !c.navigationHistory.canGoBack()); add('Forward', fwd, !c.navigationHistory.canGoForward()); add('Reload', again); }
  menu = it; say({ t: 'menu', x: p.x, y: p.y + BAR, items: it.map(({ label, off }) => ({ label, off })) }); cover(true);
}

// --- a page's own alert, confirm and prompt: the page waits, the browser doesn't
const quiet = new WeakMap();
function answer(t, value) { if (!asking || asking.t !== t) return; const { e, kind } = asking; asking = null; try { e.returnValue = value ?? (kind === 'prompt' ? null : false); } catch {} say({ t: 'askoff' }); cover(false); wc()?.focus(); }
ipcMain.on('ask', (e, kind, text, def) => {
  const t = tabs.find((x) => wc(x) === e.sender), none = kind === 'prompt' ? null : false, times = (quiet.get(e.sender) ?? []).filter((x) => Date.now() - x < 10_000); times.push(Date.now()); quiet.set(e.sender, times);
  // From a tab nobody looks at, or again and again: answered no.
  if (!t || t !== on || asking || full || times.length > 4) { e.returnValue = none; return; }
  let host = ''; try { host = new URL(e.senderFrame.url).host; } catch {}
  asking = { t, e, kind }; say({ t: 'ask', kind, host, text: String(text).slice(0, 1000), def: String(def ?? '').slice(0, 1000) }); cover(true);
});

const DO = { new: () => { open(NEW); }, close: (id) => close(tabs.find((t) => t.id === id)), show: (id) => show(tabs.find((t) => t.id === id)), back, fwd, reload: again, stop: () => wc().stop(), go, page: () => wc().focus(),
  mute: (id) => { const c = wc(tabs.find((t) => t.id === id)); c?.setAudioMuted(!c.isAudioMuted()); tell(); },
  move: ([id, to]) => { const i = tabs.findIndex((t) => t.id === id); if (i >= 0) tabs.splice(Math.max(0, Math.min(tabs.length, to)), 0, ...tabs.splice(i, 1)); tell(); },
  find: ([text, forward, next]) => { if (text) wc().findInPage(text, { forward, findNext: !next }); else wc().stopFindInPage('clearSelection'); }, findoff: () => { wc().stopFindInPage('keepSelection'); wc().focus(); },
  pick: (i) => { const it = menu[i]; menu = []; cover(false); wc().focus(); if (it && !it.off) it.run?.(); }, answer: (v) => answer(on, v), ready: () => { say({ t: 'bar', height: BAR }); tell(); } };
ipcMain.on('ui', (e, what, a) => { if (e.sender === ui?.webContents && Object.hasOwn(DO, what)) DO[what](a); });

app.on('window-all-closed', () => {});
app.whenReady().then(async () => {
  app.userAgentFallback = agent(); const pages = session.defaultSession, own = session.fromPartition('ui');
  pages.setUserAgent(agent()); pages.setSpellCheckerEnabled(false);
  pages.protocol.handle('ow', serve({ newtab: 'newtab', error: 'pages' })); own.protocol.handle('ow', serve({ ui: 'pages' }));
  for (const s of [pages, own]) s.protocol.handle('file', () => new Response('', { status: 403 }));
  // Nothing is saved to the machine and nothing on it is asked for.
  pages.on('will-download', (e) => { e.preventDefault(); say({ t: 'note', text: 'Downloads are turned off in rooms' }); });
  const YES = new Set(['fullscreen', 'pointerLock', 'clipboard-sanitized-write', 'mediaKeySystem', 'storage-access', 'top-level-storage-access']);
  pages.setPermissionRequestHandler((_, what, done) => done(YES.has(what))); pages.setPermissionCheckHandler((_, what) => YES.has(what)); pages.setDevicePermissionHandler(() => false);
  pages.registerPreloadScript({ type: 'frame', filePath: join(__dirname, 'page.js') });
  try { const { ElectronBlocker } = require('@ghostery/adblocker-electron'); ElectronBlocker.deserialize(readFileSync(join(__dirname, 'blocker.bin'))).enableBlockingInSession(pages); } catch (e) { console.error('[browser] adverts are not blocked:', e.message); }

  const [width, height] = (arg('window-size') || '1280,720').split(',').map(Number);
  win = new BaseWindow({ x: 0, y: 0, width, height, frame: false, backgroundColor: '#0f1113', title: 'Open Party' }); win.on('resize', layout); win.on('close', (e) => e.preventDefault());
  ui = new WebContentsView({ webPreferences: { partition: 'ui', preload: join(__dirname, 'ui-preload.js'), sandbox: true, contextIsolation: true, devTools: false, spellcheck: false } });
  ui.setBackgroundColor('#00000000'); win.contentView.addChildView(ui); ui.webContents.on('before-input-event', keys); ui.webContents.on('will-navigate', (e) => e.preventDefault()); ui.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  ui.webContents.on('render-process-gone', () => ui.webContents.reload()); ui.webContents.loadURL('ow://ui/');

  let was; try { was = JSON.parse(readFileSync(FILE(), 'utf8')); } catch {}
  for (const h of was?.tabs ?? []) if (Array.isArray(h?.entries) && h.entries.length && h.entries.every((x) => typeof x?.url === 'string' && (web(x.url) || x.url.startsWith('ow://')))) { const e = h.entries[h.index] ?? h.entries.at(-1); tabs.push({ id: ++ids, title: e.title ?? '', seen: Date.now(), loading: false, loud: false, view: null, kept: h }); }
  if (tabs.length) show(tabs[was.on] ?? tabs[0]); else open(NEW);
});
