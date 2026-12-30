// Firefox ESR inside a container whose only way out is the Tor SOCKS port. These prefs keep every request on the
// proxy (names resolved at the exit, no direct fallback, no WebRTC/IPv6/prefetch side channels) and turn off
// Mozilla's background services. The network layer stays fail-closed even if a pref were ignored.
user_pref("network.proxy.socks_version", 5);
user_pref("network.proxy.no_proxies_on", "");
user_pref("network.trr.mode", 5);
user_pref("network.predictor.enabled", false);
user_pref("network.prefetch-next", false);
user_pref("network.http.speculative-parallel-limit", 0);
user_pref("browser.urlbar.speculativeConnect.enabled", false);
user_pref("media.peerconnection.ice.no_host", true);
user_pref("media.navigator.enabled", false);
user_pref("geo.enabled", false);
user_pref("browser.safebrowsing.malware.enabled", false);
user_pref("browser.safebrowsing.phishing.enabled", false);
user_pref("browser.safebrowsing.downloads.enabled", false);
user_pref("datareporting.healthreport.uploadEnabled", false);
user_pref("datareporting.policy.dataSubmissionEnabled", false);
user_pref("toolkit.telemetry.enabled", false);
user_pref("app.normandy.enabled", false);
user_pref("extensions.getAddons.cache.enabled", false);
user_pref("extensions.update.enabled", false);
user_pref("browser.search.update", false);
user_pref("browser.aboutwelcome.enabled", false);
user_pref("trailhead.firstrun.didSeeAboutWelcome", true);
user_pref("browser.startup.homepage_override.mstone", "ignore");
user_pref("privacy.resistFingerprinting", false);
user_pref("privacy.trackingprotection.enabled", true);
user_pref("network.cookie.cookieBehavior", 5);
user_pref("network.proxy.type", 1);
user_pref("network.proxy.socks", "__SOCKS_HOST__");
user_pref("network.proxy.socks_port", __SOCKS_PORT__);
user_pref("network.proxy.socks_remote_dns", true);      // no local DNS: names resolve at the exit
user_pref("network.proxy.failover_direct", false);      // fail closed
user_pref("network.proxy.allow_hijacking_localhost", true);
user_pref("network.dns.disableIPv6", true);
user_pref("network.dns.disablePrefetch", true);
user_pref("media.peerconnection.enabled", false);       // no WebRTC inside the remote browser
user_pref("browser.startup.page", 1);
user_pref("browser.download.useDownloadDir", true);
user_pref("browser.download.folderList", 2);
user_pref("browser.download.dir", "__DL__");
user_pref("browser.download.always_ask_before_handling_new_types", false);
// Logins survive a browser relaunch inside the same session: cookies and site storage live in the profile, which is
// in tmpfs (RAM) and deleted with the session. No history, downloads, form data, disk cache or saved passwords.
user_pref("browser.privatebrowsing.autostart", false);
user_pref("places.history.enabled", false);
user_pref("browser.formfill.enable", false);
user_pref("browser.cache.disk.enable", false);
user_pref("signon.rememberSignons", false);
user_pref("browser.download.manager.addToRecentDocs", false);
// After a relaunch the open tabs come back (session file is in the same RAM profile).
user_pref("browser.sessionstore.resume_from_crash", true);
user_pref("browser.sessionstore.max_resumed_crashes", 3);
user_pref("browser.shell.checkDefaultBrowser", false);
user_pref("devtools.debugger.remote-enabled", false);
user_pref("marionette.enabled", false);
user_pref("dom.disable_open_during_load", true);
user_pref("ui.prefersReducedMotion", 1);
// The worker has no default route on purpose (fail-closed); without these Firefox thinks it is offline.
user_pref("network.manage-offline-status", false);
user_pref("network.offline-mirrors-connectivity", false);
user_pref("network.connectivity-service.enabled", false);
user_pref("network.captive-portal-service.enabled", false);
user_pref("intl.language_notification.shown", true);
// One window only: tabs cannot be torn off into a second window, and links/popups that ask for a new window open as tabs.
user_pref("browser.tabs.allowTabDetach", false);
user_pref("browser.link.open_newwindow", 3);
user_pref("browser.link.open_newwindow.restriction", 0);
user_pref("browser.link.open_newwindow.override.external", 3);
// Memory: fewer content processes, no cached back/forward pages, a capped image cache, tabs unloaded under pressure.
// One content process holds every tab: the room is already its own sandboxed container, so a second one only costs RAM.
user_pref("dom.ipc.processCount", 1);
user_pref("dom.ipc.processCount.webIsolated", 1);
user_pref("browser.sessionhistory.max_total_viewers", 0);
user_pref("browser.cache.memory.capacity", 16384);            // 16 MB in-memory HTTP cache (was 64)
user_pref("image.mem.surfacecache.max_size_kb", 98304);       // decoded images: 96 MB at most (was 256)
user_pref("image.mem.surfacecache.min_expiration_ms", 30000); // decoded images out of sight are dropped sooner
user_pref("browser.tabs.unloadOnLowMemory", true);
user_pref("browser.tabs.min_inactive_duration_before_unload", 300000);
user_pref("browser.low_commit_space_threshold_mb", 768);
user_pref("media.memory_cache_max_size", 16384);
// The profile and temp files live in tmpfs (RAM): the media cache for plain video files is capped too.
user_pref("media.cache_size", 131072);
user_pref("media.cache_readahead_limit", 60);
user_pref("media.cache_resume_threshold", 30);
// Fewer helper processes: the extension runs in the main process, network in-process.
user_pref("extensions.webextensions.remote", false);
user_pref("network.process.enabled", false);
// Every session starts with an empty profile, so whatever Firefox fetches for itself comes again each time, through Tor, and
// is unpacked while the first page loads. What nothing here uses stays off: tracker lists (uBlock Origin Lite blocks them),
// the list of bad add-ons (none can be installed) and DRM/WebRTC modules (both are off).
// So do the thousands of intermediate certificates: fetching and storing them was a fifth of what a new browser spends.
// Sites send their own. The list of revoked certificates still comes.
user_pref("security.remote_settings.intermediates.enabled", false);
user_pref("browser.safebrowsing.provider.mozilla.updateURL", "");
user_pref("browser.safebrowsing.provider.mozilla.gethashURL", "");
user_pref("extensions.blocklist.enabled", false);
user_pref("media.gmp-manager.updateEnabled", false);
user_pref("media.gmp-provider.enabled", false);
// Nothing reads the accessibility tree inside the container; animations of the browser's own UI are not needed.
user_pref("accessibility.force_disabled", 1);
user_pref("toolkit.cosmeticAnimations.enabled", false);
user_pref("browser.sessionstore.interval", 60000);
user_pref("browser.sessionstore.max_tabs_undo", 2);
// No client-side titlebar: with tabs drawn in the titlebar, dragging the empty tab strip asks the window manager
// to move the window. With it off there is no drag handle at all (openbox draws no decorations either).
user_pref("browser.tabs.inTitlebar", 0);
user_pref("browser.tabs.drawInTitlebar", false);
user_pref("toolkit.legacyUserProfileCustomizations.stylesheets", true);  // loads chrome/userChrome.css (no window dragging)
// One process per site (Fission) costs ~100+ MB per room here; the room is already its own sandboxed container.
user_pref("fission.autostart", false);
user_pref("fission.webContentIsolationStrategy", 0);
user_pref("dom.ipc.processPrelaunch.enabled", false);
// Downloads are off: the download folder is read-only (see agent.ts), the button is hidden, nothing is kept.
user_pref("browser.download.start_downloads_in_tmp_dir", false);
user_pref("browser.download.autohideButton", true);
user_pref("browser.download.panel.shown", true);
// Closing the last tab leaves an empty new tab instead of quitting the browser; no keyboard shortcut quits it either.
user_pref("browser.tabs.closeWindowWithLastTab", false);
user_pref("browser.quitShortcut.disabled", true);
user_pref("browser.warnOnQuit", false);
// New tabs focus the address bar; without these Firefox drops a suggestion list (top sites, quick actions,
// "Open Firefox View") over the page. Typing still searches with Encriva.
user_pref("browser.urlbar.suggest.topsites", false);
user_pref("browser.urlbar.suggest.quickactions", false);
user_pref("browser.urlbar.quickactions.enabled", false);
user_pref("browser.urlbar.suggest.history", false);
user_pref("browser.urlbar.suggest.bookmark", false);
user_pref("browser.urlbar.suggest.openpage", false);
user_pref("browser.urlbar.suggest.engines", false);
user_pref("browser.urlbar.suggest.recentsearches", false);
user_pref("browser.urlbar.suggest.searches", false);
user_pref("browser.urlbar.trending.featureGate", false);
user_pref("browser.urlbar.shortcuts.quickactions", false);
user_pref("browser.tabs.firefox-view", false);
user_pref("browser.tabs.firefox-view-next", false);
// No result rows at all: the focused, pre-filled address bar of a new tab then has nothing to drop down. Enter still
// opens the address or searches with Encriva.
user_pref("browser.urlbar.maxRichResults", 0);
user_pref("xpinstall.signatures.required", false);  // our own new-tab extension is unsigned (Firefox ESR honours this)
user_pref("extensions.autoDisableScopes", 0);
// Quiet new tab: no translation offer, no bookmarks-toolbar hint.
user_pref("browser.translations.enable", false);
user_pref("browser.translations.automaticallyPopup", false);
user_pref("browser.toolbars.bookmarks.visibility", "never");
// Light mode everywhere: browser UI theme and what pages see in prefers-color-scheme.
user_pref("extensions.activeThemeID", "firefox-compact-light@mozilla.org");
user_pref("ui.systemUsesDarkTheme", 0);
user_pref("layout.css.prefers-color-scheme.content-override", 1);
// Fixed internal address for our new-tab extension, so the browser can start on it directly (and it is the homepage).
user_pref("extensions.webextensions.uuids", "{\"newtab@openparty.local\":\"6f1c2a4e-8b3d-4e5f-9a7b-0c1d2e3f4a5b\"}");
user_pref("browser.startup.homepage", "moz-extension://6f1c2a4e-8b3d-4e5f-9a7b-0c1d2e3f4a5b/newtab.html");
// Page fullscreen (YouTube's ⛶) fills the browser's own window instead of resizing the X window past the stream:
// the streamer sizes windows to the room's resolution, and a real X fullscreen got clipped or broke the layout.
user_pref("full-screen-api.ignore-widgets", true);
user_pref("full-screen-api.warning.timeout", 0);
user_pref("full-screen-api.transition-duration.enter", "0 0");
user_pref("full-screen-api.transition-duration.leave", "0 0");
// Firefox's extras off: view, sidebar, screenshots, PiP toggle, reader view, pocket, tab groups, sync, profile UI.
user_pref("browser.tabs.firefox-view", false);
user_pref("browser.tabs.firefox-view-next", false);
user_pref("sidebar.revamp", false);
user_pref("sidebar.verticalTabs", false);
user_pref("screenshots.browser.component.enabled", false);
user_pref("extensions.screenshots.disabled", true);
user_pref("media.videocontrols.picture-in-picture.video-toggle.enabled", false);
user_pref("media.videocontrols.picture-in-picture.enabled", false);
user_pref("reader.parse-on-load.enabled", false);
user_pref("extensions.pocket.enabled", false);
user_pref("browser.tabs.groups.enabled", false);
user_pref("identity.fxaccounts.enabled", false);
user_pref("browser.profiles.enabled", false);
user_pref("devtools.policy.disabled", true);
user_pref("browser.shell.checkDefaultBrowser", false);
user_pref("browser.aboutConfig.showWarning", false);
// Everything is painted by the processor here. A blur behind a panel (video players, menus) repaints on every frame of what
// is under it; pages have a plain background ready for browsers without it.
user_pref("layout.css.backdrop-filter.enabled", false);
