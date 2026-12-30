# Graph Report - open-watch  (2026-12-31)

## Corpus Check
- 452 files · ~527,402 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 63 file(s) not represented in the graph (top: (none) 20, .ico 10, .ttf 7)

## Summary
- 5734 nodes · 18090 edges · 185 communities (145 shown, 40 thin omitted)
- Extraction: 93% EXTRACTED · 7% INFERRED · 0% AMBIGUOUS · INFERRED: 1193 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `1fdf8ddc`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- worker/agent.ts
- Value
- Plan, rol ve kullanıcı ayrıntıları: tasarım
- cards.rs
- stream.py
- hub.ts
- tf
- c
- turn.ts
- schema.ts
- tunnel.rs
- compilerOptions
- rtc.rs
- scripts
- smoke.ts
- web/package.json
- manifest.json
- newtab.js
- desktop.ts
- sessions.ts
- lib/i18n.ts
- scripts/setup.ts
- src/billing.ts
- audio.rs
- Base.astro
- update.rs
- pricing.astro
- compilerOptions
- streamer/agent.ts
- roles.ts
- opscreen.c
- Demo.astro
- Room.tsx
- react
- stage.rs
- .render
- Subscription.tsx
- routes.ts
- Open Party — Mimari
- cn
- line
- Stateful<Div>
- storage.ts
- streamer/exit.ts
- radix.tsx
- relay.ts
- room/settings.rs
- mail.ts
- shell.rs
- Call
- src/push.ts
- Trackpad
- tray.rs
- room/Profile.tsx
- rooms.ts
- Voice
- bsd.rs
- site/package.json
- rtp.rs
- web/components.json
- web/README.md
- AGENTS.md
- notify.ts
- lend.rs
- Astro Starter Kit: Minimal
- site/tsconfig.json
- tt
- tt
- Shell
- camera.rs
- Input
- client.rs
- Side
- public/install.sh
- dependencies
- Eklenebilecekler
- Decoder
- setup.rs
- openparty-desktop
- Birds.astro
- make.tsx
- server.mjs
- took_over
- net.rs
- build.sh
- workers.ts
- Input
- devDependencies
- Motion.tsx
- scripts
- Log
- api
- host-tune.sh
- Room
- install.sh
- friends.rs
- engine.rs
- time.rs
- linux_macos/mod.rs
- scripts/i18n.ts
- Do
- tell.rs
- Room
- main.js
- sounds.rs
- placed
- locales.ts
- SharedString
- Context
- picker.rs
- Setup
- lib.rs
- turncheck.ts
- c
- eslint.config.mjs
- devDependencies
- with
- prefs.rs
- Open Party — Güven modeli ve gizlilik sınırları
- T
- video.rs
- util.rs
- Tone
- .render
- .paint
- ui.js
- Route
- voice.rs
- app_icon.ts
- macos.rs
- mouse.rs
- packaging/install.sh
- linux.rs
- unsupported.rs
- proxy.ts
- LangMenu.astro
- check-pages.ts
- start.sh
- server/package.json
- dependencies
- pack.sh
- sys/mod.rs
- xattr
- Do
- Tray
- warp/agent.ts
- Open Party
- Win
- OpScreen
- .render
- gboolean
- kit.ts
- chromium/manifest.json
- .paint
- launch
- app/layout.tsx
- chromium/setup.ts
- no-dialogs.c
- src/billing.rs
- profile.sh
- fetch.sh
- one-window.js
- brave.ts
- error.rs
- Discover
- scripts
- set_prop
- area_add
- page.js
- grab
- browser/package.json
- on_refused
- error.js

## God Nodes (most connected - your core abstractions)
1. `tt()` - 311 edges
2. `cn()` - 263 edges
3. `tt()` - 205 edges
4. `routes` - 182 edges
5. `Value` - 169 edges
6. `Icon()` - 161 edges
7. `api()` - 141 edges
8. `c()` - 135 edges
9. `Button` - 123 edges
10. `react` - 104 edges

## Surprising Connections (you probably didn't know these)
- `Looking after it` --references--> `restart()`  [INFERRED]
  README.md → apps/streamer/agent.ts
- `2. Planın kimde olduğu: tek geçmiş tablosu` --references--> `polar()`  [INFERRED]
  docs/design/plan-rol-sistemi.md → apps/server/src/billing.ts
- `2. Planın kimde olduğu: tek geçmiş tablosu` --references--> `source()`  [INFERRED]
  docs/design/plan-rol-sistemi.md → apps/web/src/views/admin/Billing.tsx
- `Run it yourself` --references--> `web()`  [INFERRED]
  README.md → apps/worker/browser/main.js
- `4. Site çalışanı rolleri` --references--> `before()`  [INFERRED]
  docs/design/plan-rol-sistemi.md → apps/site/src/scripts/setup.ts

## Import Cycles
- 1-file cycle: `apps/desktop/src/kit.rs -> apps/desktop/src/kit.rs`
- 1-file cycle: `apps/desktop/src/net.rs -> apps/desktop/src/net.rs`
- 1-file cycle: `apps/desktop/src/room/voice.rs -> apps/desktop/src/room/voice.rs`
- 2-file cycle: `apps/desktop/src/lend.rs -> apps/desktop/src/shell.rs -> apps/desktop/src/lend.rs`
- 2-file cycle: `apps/desktop/src/net.rs -> apps/desktop/src/shell.rs -> apps/desktop/src/net.rs`
- 2-file cycle: `apps/desktop/src/i18n.rs -> apps/desktop/src/net.rs -> apps/desktop/src/i18n.rs`
- 3-file cycle: `apps/desktop/src/room/bar.rs -> apps/desktop/src/room/cards.rs -> apps/desktop/src/room/mod.rs -> apps/desktop/src/room/bar.rs`
- 3-file cycle: `apps/desktop/src/i18n.rs -> apps/desktop/src/room/voice.rs -> apps/desktop/src/net.rs -> apps/desktop/src/i18n.rs`
- 4-file cycle: `apps/desktop/src/kit.rs -> apps/desktop/src/pics.rs -> apps/desktop/src/net.rs -> apps/desktop/src/shell.rs -> apps/desktop/src/kit.rs`
- 4-file cycle: `apps/desktop/src/engine.rs -> apps/desktop/src/net.rs -> apps/desktop/src/shell.rs -> apps/desktop/src/lend.rs -> apps/desktop/src/engine.rs`
- 4-file cycle: `apps/desktop/src/i18n.rs -> apps/desktop/src/net.rs -> apps/desktop/src/shell.rs -> apps/desktop/src/lend.rs -> apps/desktop/src/i18n.rs`
- 4-file cycle: `apps/desktop/src/i18n.rs -> apps/desktop/src/room/voice.rs -> apps/desktop/src/room/client.rs -> apps/desktop/src/net.rs -> apps/desktop/src/i18n.rs`
- 5-file cycle: `apps/desktop/src/kit.rs -> apps/desktop/src/pics.rs -> apps/desktop/src/net.rs -> apps/desktop/src/shell.rs -> apps/desktop/src/lend.rs -> apps/desktop/src/kit.rs`
- 5-file cycle: `apps/desktop/src/engine.rs -> apps/desktop/src/room/client.rs -> apps/desktop/src/net.rs -> apps/desktop/src/shell.rs -> apps/desktop/src/lend.rs -> apps/desktop/src/engine.rs`
- 5-file cycle: `apps/desktop/src/i18n.rs -> apps/desktop/src/room/voice.rs -> apps/desktop/src/net.rs -> apps/desktop/src/shell.rs -> apps/desktop/src/lend.rs -> apps/desktop/src/i18n.rs`
- 5-file cycle: `apps/desktop/src/i18n.rs -> apps/desktop/src/room/voice.rs -> apps/desktop/src/room/client.rs -> apps/desktop/src/rtc.rs -> apps/desktop/src/net.rs -> apps/desktop/src/i18n.rs`

## Communities (185 total, 40 thin omitted)

### Community 0 - "worker/agent.ts"
Cohesion: 0.08
Nodes (40): ABOUT, BRAVE, browserExited(), BROWSERS, chromish(), chromium(), cpuBusy(), cpuSeen (+32 more)

### Community 1 - "Value"
Cohesion: 0.05
Nodes (23): Draft, first_link(), host(), hue(), jpeg(), Known, label(), large_pictures_are_made_smaller() (+15 more)

### Community 2 - "Plan, rol ve kullanıcı ayrıntıları: tasarım"
Cohesion: 0.14
Nodes (13): before(), 1. Plan kataloğu, 2. Planın kimde olduğu: tek geçmiş tablosu, 3. Kullanım ölçümü ve sınırlar, 4. Site çalışanı rolleri, 5. Oda rolleri, 6. Yönetim panelinde kullanıcı sayfası, 7. Geçiş yolu (+5 more)

### Community 3 - "cards.rs"
Cohesion: 0.03
Nodes (49): badge(), BADGES, bar(), high(), HIGH, OURS, InputEvent, Blur (+41 more)

### Community 4 - "stream.py"
Cohesion: 0.07
Nodes (37): add_peer(), make_offer(), done(), go(), on_state(), clip_get(), clip_set(), emit() (+29 more)

### Community 5 - "hub.ts"
Cohesion: 0.06
Nodes (62): beginStream(), bin(), byId, byPeer, byRoom, closeStream(), COLORS, drivers (+54 more)

### Community 6 - "tf"
Cohesion: 0.08
Nodes (24): hours(), tf(), css(), rise(), arc(), ask_poll(), ask_wheel(), card() (+16 more)

### Community 7 - "c"
Cohesion: 0.06
Nodes (21): tt(), avatar(), wh(), b2(), DEEP, Full, go(), Line (+13 more)

### Community 8 - "turn.ts"
Cohesion: 0.13
Nodes (28): onForget(), alive(), check(), exitMachines(), Field, iceServers(), K, Load (+20 more)

### Community 9 - "schema.ts"
Cohesion: 0.06
Nodes (32): account, adminLog, billingEvents, browserSessions, codec, desktopDevices, expenses, friendships (+24 more)

### Community 10 - "tunnel.rs"
Cohesion: 0.06
Nodes (29): carry(), CHUNK, CLOSE, CREDIT, DATA, dial(), DOWN, frame() (+21 more)

### Community 11 - "compilerOptions"
Cohesion: 0.20
Nodes (9): compilerOptions, module, moduleResolution, noEmit, skipLibCheck, strict, target, types (+1 more)

### Community 12 - "rtc.rs"
Cohesion: 0.06
Nodes (18): a_picture_without_a_number_gets_one(), codec(), connect(), Ev, Ice, Negotiate, State, Stream (+10 more)

### Community 13 - "scripts"
Cohesion: 0.20
Nodes (9): name, private, scripts, dev:server, dev:site, dev:web, smoke, typecheck (+1 more)

### Community 16 - "smoke.ts"
Cohesion: 0.14
Nodes (11): A, B, bad(), BASE, Client, must(), ok(), ORIGIN (+3 more)

### Community 17 - "web/package.json"
Cohesion: 0.05
Nodes (38): ignoreScripts, better-auth, @fontsource-variable/dm-sans, motion, typescript, name, packageManager, private (+30 more)

### Community 18 - "manifest.json"
Cohesion: 0.14
Nodes (13): browser_specific_settings, gecko, chrome_settings_overrides, homepage, chrome_url_overrides, newtab, content_scripts, description (+5 more)

### Community 20 - "desktop.ts"
Cohesion: 0.06
Nodes (47): auth, AuthUser, LOGGED, mail(), social, polarWebhook(), verifySignature(), addDevice() (+39 more)

### Community 21 - "sessions.ts"
Cohesion: 0.10
Nodes (52): startOrJoin(), roomOpened(), endLocked(), endSession(), ensureSession(), feed(), FeedEv, getSession() (+44 more)

### Community 22 - "lib/i18n.ts"
Cohesion: 0.09
Nodes (23): Props, rows, DATA, Props, operator, signIns(), All, Cat (+15 more)

### Community 23 - "scripts/setup.ts"
Cohesion: 0.14
Nodes (37): ALL, Answers, codeWorks(), commandOf(), dbOf(), dbProblem(), domainOf(), importOf() (+29 more)

### Community 24 - "src/billing.ts"
Cohesion: 0.06
Nodes (74): Addr, asCustomer(), billingDetails(), billingEnabled(), BillingError, cancelSub(), canSeeRevenue(), CfgPatch (+66 more)

### Community 25 - "audio.rs"
Cohesion: 0.05
Nodes (22): device(), Inner, named(), open(), quiet(), RATE, run(), soft() (+14 more)

### Community 26 - "Base.astro"
Cohesion: 0.09
Nodes (25): all, burger, closePops(), dropIn(), graph, group, here, mega (+17 more)

### Community 27 - "update.rs"
Cohesion: 0.07
Nodes (41): AFTER, At, Failed, Getting, Idle, Looking, Placing, Ready (+33 more)

### Community 28 - "pricing.astro"
Cohesion: 0.12
Nodes (22): Download, freePlan(), get(), kept, Limits, Plan, plansForSale(), Product (+14 more)

### Community 29 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 30 - "streamer/agent.ts"
Cohesion: 0.13
Nodes (17): Cfg, clampCfg(), ctls, Exit, fetch(), json(), lines(), machine() (+9 more)

### Community 31 - "roles.ts"
Cohesion: 0.06
Nodes (72): apply(), processEvent(), eachLang(), langParts(), pickLang(), cache, forgetPerms(), isPerm() (+64 more)

### Community 33 - "Demo.astro"
Cohesion: 0.06
Nodes (38): Props, chat, crew, Props, [queue, polls, breaks, point], stops, votes, doors (+30 more)

### Community 34 - "Room.tsx"
Cohesion: 0.03
Nodes (137): Icon(), Pop, ScrollArea(), ScrollBar(), pick(), Emoji(), emojify(), graphemes() (+129 more)

### Community 35 - "react"
Cohesion: 0.03
Nodes (137): nextConfig, AdminLayout(), LegalPage(), StoragePage(), AppLayout(), ShellLayout(), Page(), Page() (+129 more)

### Community 36 - "stage.rs"
Cohesion: 0.12
Nodes (8): EDGE, H, Hands, inside(), Lens, LENS, Light, W

### Community 37 - ".render"
Cohesion: 0.09
Nodes (25): logo(), Bad, agree_box(), Auth, entry(), frame(), legal(), light() (+17 more)

### Community 38 - "Subscription.tsx"
Cohesion: 0.06
Nodes (79): OLD, AutoHeight(), EASE, lastPath, Swap(), Locks, useLocks(), locale (+71 more)

### Community 39 - "routes.ts"
Cohesion: 0.04
Nodes (110): addMember(), memberCount(), roomAccess(), hasRole(), like(), listRooms(), listUsers(), logAdmin() (+102 more)

### Community 40 - "Open Party — Mimari"
Cohesion: 0.17
Nodes (9): Akış, Bilinçli sınırlar (dürüst notlar), Durum (Redis), Open Party — Mimari, Panelden güncelleme, Referans repodan alınanlar (voilabs/encriva-search, AGPL-3.0), Servisler, TURN şifresi (+1 more)

### Community 41 - "cn"
Cohesion: 0.03
Nodes (109): AskHost(), Req, waiting, btn(), REASONS, ReportHost(), rowCls(), Avatar() (+101 more)

### Community 42 - "line"
Cohesion: 0.08
Nodes (21): area(), box_of(), btn(), Choice, choices(), col(), field(), line() (+13 more)

### Community 43 - "Stateful<Div>"
Cohesion: 0.24
Nodes (3): Dis, Stateful<Div>, Tips

### Community 44 - "storage.ts"
Cohesion: 0.06
Nodes (55): body, [email, kind = 'active'], end, ev, sig, Access, Member, Room (+47 more)

### Community 45 - "streamer/exit.ts"
Cohesion: 0.14
Nodes (30): asked, bare(), check(), direct(), ExitState, Fail, far(), holdWarp() (+22 more)

### Community 46 - "radix.tsx"
Cohesion: 0.06
Nodes (41): ContextMenu(), ContextMenuCheckboxItem(), ContextMenuContent(), ContextMenuItem(), ContextMenuLabel(), ContextMenuRadioItem(), ContextMenuSeparator(), ContextMenuShortcut() (+33 more)

### Community 47 - "relay.ts"
Cohesion: 0.14
Nodes (13): DOWN, letGo(), PORTS, Relay, socksTarget(), startRelay(), Stream, TAKEN_BACK (+5 more)

### Community 48 - "room/settings.rs"
Cohesion: 0.09
Nodes (12): sorted(), Value, feed(), alive(), asked(), gave(), Invite, invite() (+4 more)

### Community 49 - "mail.ts"
Cohesion: 0.10
Nodes (33): asDesign(), Design, DESIGNS, dial(), Draft, esc(), Field, fill() (+25 more)

### Community 50 - "shell.rs"
Cohesion: 0.21
Nodes (5): Ask, room(), room_id(), spot(), Ui

### Community 51 - "Call"
Cohesion: 0.08
Nodes (21): Call, In, Cam, Do, Key, Mic, Shot, Sound (+13 more)

### Community 52 - "src/push.ts"
Cohesion: 0.10
Nodes (32): mailReady(), verifyRequired(), AHEAD, Answer, ANSWERS, Night, nightOf(), nightsOf() (+24 more)

### Community 53 - "Trackpad"
Cohesion: 0.14
Nodes (11): clamp(), DBL_MS, DBL_PX, HOLD_MS, LONG_MS, Phase, Send, SENS (+3 more)

### Community 54 - "tray.rs"
Cohesion: 0.07
Nodes (17): end_other(), keep_room(), kept(), kept_room(), light_taskbar(), NAME, only_copy(), picture() (+9 more)

### Community 55 - "room/Profile.tsx"
Cohesion: 0.12
Nodes (36): AddFriend(), FriendsButton, FriendsRail(), List(), Drawer(), DrawerContent(), DrawerDescription(), DrawerFooter() (+28 more)

### Community 56 - "rooms.ts"
Cohesion: 0.06
Nodes (43): chat, clock, COLORS, door, drive, film, how, out (+35 more)

### Community 57 - "Voice"
Cohesion: 0.08
Nodes (11): RoomClient, warmRtc(), CAM, Conn, DEFAULTS, Meter, share(), Voice (+3 more)

### Community 58 - "bsd.rs"
Cohesion: 0.14
Nodes (24): extattr_delete_fd(), extattr_delete_link(), extattr_get_fd(), extattr_get_link(), extattr_list_fd(), extattr_list_link(), EXTATTR_NAMESPACE_NAMES, EXTATTR_NAMESPACE_SYSTEM (+16 more)

### Community 59 - "site/package.json"
Cohesion: 0.07
Nodes (29): building, dependencies, astro, astro-icon, @astrojs/node, country-flag-icons, @fontsource/instrument-serif, @fontsource-variable/dm-sans (+21 more)

### Community 60 - "rtp.rs"
Cohesion: 0.12
Nodes (9): a_split_picture_is_joined(), Base, Clock, Frames, Order, packets_come_out_in_order(), Pkt, two_streams_share_a_clock() (+1 more)

### Community 62 - "web/components.json"
Cohesion: 0.09
Nodes (21): aliases, components, hooks, lib, ui, utils, iconLibrary, menuAccent (+13 more)

### Community 63 - "web/README.md"
Cohesion: 0.50
Nodes (3): Deploy on Vercel, Getting Started, Learn More

### Community 65 - "notify.ts"
Cohesion: 0.09
Nodes (27): setListed(), env, isSafeHost(), PRIVATE, resolveInput(), channelsAdmin(), checkTarget(), COLOR (+19 more)

### Community 66 - "lend.rs"
Cohesion: 0.17
Nodes (8): Consent, Lend, row_for(), startup(), status(), toggle(), toggle_line(), why()

### Community 67 - "Astro Starter Kit: Minimal"
Cohesion: 0.40
Nodes (4): Astro Starter Kit: Minimal, 🧞 Commands, 🚀 Project Structure, 👀 Want to learn more?

### Community 68 - "site/tsconfig.json"
Cohesion: 0.40
Nodes (4): exclude, extends, include, astro/tsconfigs/strict

### Community 69 - "tt"
Cohesion: 0.06
Nodes (32): back(), head(), rows(), rows_as(), said(), setting(), setting_as(), Data (+24 more)

### Community 70 - "tt"
Cohesion: 0.04
Nodes (82): LangInput(), toMap(), useLangs(), BASE, dict, fetchDict(), joinLangs(), keep() (+74 more)

### Community 71 - "Shell"
Cohesion: 0.13
Nodes (17): close(), Dialog, door(), inside(), lender(), Pop, quit(), refresh_billing() (+9 more)

### Community 72 - "camera.rs"
Cohesion: 0.04
Nodes (30): a_face_survives_the_trip(), begin(), Camera, cameras(), Drawn, Encoder, Eyes, Drawn (+22 more)

### Community 74 - "client.rs"
Cohesion: 0.06
Nodes (34): Codec, H264, Vp8, now_us(), Count, End, Again, Closed (+26 more)

### Community 75 - "Side"
Cohesion: 0.13
Nodes (24): drawer(), hover_card(), Inside, Items, View, Look, Bare, Menu (+16 more)

### Community 76 - "public/install.sh"
Cohesion: 0.10
Nodes (55): after(), agent(), api_code(), ask(), ask_api(), backup(), can_ask(), can_remote() (+47 more)

### Community 77 - "dependencies"
Cohesion: 0.05
Nodes (38): dependencies, better-auth, class-variance-authority, clsx, cmdk, cn, @emoji-mart/data, @fontsource-variable/dm-sans (+30 more)

### Community 78 - "Eklenebilecekler"
Cohesion: 0.40
Nodes (4): Bilerek yapılmayacaklar, Eklenebilecekler, Sıradakiler, Yapılanlar

### Community 79 - "Decoder"
Cohesion: 0.16
Nodes (3): a_tone_survives_the_trip(), Decoder, Encoder

### Community 80 - "setup.rs"
Cohesion: 0.07
Nodes (7): headless(), main(), APP_ID, KEY, NAME, REMOVED, MINE

### Community 82 - "Birds.astro"
Cohesion: 0.53
Nodes (4): Props, BIRD_LEFT, BIRD_RIGHT, WORDMARK

### Community 83 - "make.tsx"
Cohesion: 0.12
Nodes (8): files(), names, out, phs, src, web, bytes, [newtab, fit]

### Community 84 - "server.mjs"
Cohesion: 0.12
Nodes (23): ALL, composeFor(), file(), keyOf(), nameOf(), namesOf(), near, PARTS (+15 more)

### Community 85 - "took_over"
Cohesion: 0.16
Nodes (20): folder(), home(), install(), installed(), known(), link(), links(), listed() (+12 more)

### Community 86 - "net.rs"
Cohesion: 0.07
Nodes (25): api_url(), bg(), bg_drop(), Body, File, Json, None, enc() (+17 more)

### Community 88 - "workers.ts"
Cohesion: 0.06
Nodes (58): refusal(), Choice, dropNext(), EXIT_PORT, exitAdmin(), ExitError, exitLine(), exitOrder() (+50 more)

### Community 89 - "Input"
Cohesion: 0.14
Nodes (30): Answer, ANSWERS, clock(), dayMonth(), dayName(), daysTo(), local(), midnight() (+22 more)

### Community 90 - "devDependencies"
Cohesion: 0.22
Nodes (9): devDependencies, eslint, eslint-config-next, tailwindcss, @tailwindcss/turbopack, @types/node, @types/react, @types/react-dom (+1 more)

### Community 91 - "Motion.tsx"
Cohesion: 0.36
Nodes (5): Template(), Template(), Template(), navIndex(), PageSlide()

### Community 93 - "scripts"
Cohesion: 0.40
Nodes (5): scripts, build, dev, lint, start

### Community 95 - "api"
Cohesion: 0.03
Nodes (227): LanguagesPage(), MailPage(), NotificationsPage(), SitePage(), confirmAsk(), Table(), TableSkeleton(), Td() (+219 more)

### Community 97 - "Room"
Cohesion: 0.09
Nodes (4): Float, Ping, reason(), Room

### Community 98 - "install.sh"
Cohesion: 0.10
Nodes (55): after(), agent(), api_code(), ask(), ask_api(), backup(), can_ask(), can_remote() (+47 more)

### Community 99 - "friends.rs"
Cohesion: 0.14
Nodes (20): activity(), add(), added(), Adder, adder(), call(), Card, card() (+12 more)

### Community 100 - "engine.rs"
Cohesion: 0.18
Nodes (10): Cmd, Lend, Stop, Event, Lend, Traffic, lend(), Lent (+2 more)

### Community 101 - "time.rs"
Cohesion: 0.05
Nodes (40): choose(), EN, english(), fill(), find(), first(), keep_languages(), keep_words() (+32 more)

### Community 102 - "linux_macos/mod.rs"
Cohesion: 0.13
Nodes (12): get_fd(), get_path(), list_fd(), list_path(), remove_fd(), remove_path(), set_fd(), set_path() (+4 more)

### Community 103 - "scripts/i18n.ts"
Cohesion: 0.17
Nodes (12): CALL, collect(), files(), keyQuote(), loose, NOT_KEYS, P(), quote() (+4 more)

### Community 104 - "Do"
Cohesion: 0.20
Nodes (10): Do, Reconnect, Reload, Start, Ws, Kind, Reconnect, Stop (+2 more)

### Community 105 - "tell.rs"
Cohesion: 0.05
Nodes (34): bgra(), critter(), CRITTERS, decode(), DRAWN, face(), KEEP, limits() (+26 more)

### Community 106 - "Room"
Cohesion: 0.15
Nodes (3): dom(), number(), Room

### Community 107 - "main.js"
Cohesion: 0.12
Nodes (37): address(), again(), agent(), answer(), { app, BaseWindow, WebContentsView, session, ipcMain, protocol, Menu, clipboard }, back(), close(), cover() (+29 more)

### Community 109 - "sounds.rs"
Cohesion: 0.13
Nodes (13): draw(), every_sound_is_heard(), name(), play(), RATE, Sheet, SOUNDS, TAU (+5 more)

### Community 111 - "placed"
Cohesion: 0.14
Nodes (7): Cut, cut(), fonts(), placed(), tabs(), leave(), show()

### Community 112 - "locales.ts"
Cohesion: 0.21
Nodes (12): API(), inLanguage(), ask(), BUILT_IN, Known, Language, locales(), pick() (+4 more)

### Community 113 - "SharedString"
Cohesion: 0.12
Nodes (16): ask(), ask_as(), busy(), call(), confirm(), dialog(), dialog_then(), feature() (+8 more)

### Community 115 - "picker.rs"
Cohesion: 0.07
Nodes (25): emoji(), ALL, by_id(), BY_ID, CATS, Em, head(), is_emoji() (+17 more)

### Community 116 - "Setup"
Cohesion: 0.14
Nodes (10): At, Asking, Done, Failed, Working, launch(), Setup, What (+2 more)

### Community 117 - "lib.rs"
Cohesion: 0.16
Nodes (6): File, FileExt, get(), list(), remove(), set()

### Community 118 - "turncheck.ts"
Cohesion: 0.24
Nodes (8): attr(), checkTurn(), connect(), message(), parse(), TurnState, Wire, RFC-8489

### Community 119 - "c"
Cohesion: 0.04
Nodes (99): ping(), loc(), alarm(), AMBER, Assets, base(), BG, birds() (+91 more)

### Community 120 - "eslint.config.mjs"
Cohesion: 0.50
Nodes (3): eslintConfig, eslint, eslint-config-next

### Community 121 - "devDependencies"
Cohesion: 0.40
Nodes (5): devDependencies, drizzle-kit, @types/bun, @types/nodemailer, typescript

### Community 122 - "with"
Cohesion: 0.25
Nodes (8): gone(), leave_room(), retitle(), sign_out(), to_top(), untoast(), unverified(), with()

### Community 123 - "prefs.rs"
Cohesion: 0.27
Nodes (7): ALL, file(), folder(), get(), num(), on(), set()

### Community 124 - "Open Party — Güven modeli ve gizlilik sınırları"
Cohesion: 0.18
Nodes (11): 1. Trafik nereden geçer, 2. Sunucu işletmecisi neyi görebilir, 3. Ne saklanır, ne saklanmaz, 4. Ağ korumaları, 5. İzolasyon sınırları, 6. İşletmeci kontrol listesi, 7. Güvenlik açığı bildirimi, Geçici (Redis, bellekte) (+3 more)

### Community 126 - "video.rs"
Cohesion: 0.13
Nodes (7): Unit, Ask, Key, Useless, Count, PATIENCE, Video

### Community 127 - "util.rs"
Cohesion: 0.14
Nodes (3): about(), main(), quoted()

### Community 128 - "Tone"
Cohesion: 0.33
Nodes (6): Tone, Bad, Brand, Good, Plain, Warn

### Community 129 - ".render"
Cohesion: 0.25
Nodes (3): Home, LendCard, touch()

### Community 131 - "ui.js"
Cohesion: 0.18
Nodes (14): address(), ask(), draw(), el(), find, menu(), over, shut() (+6 more)

### Community 132 - "Route"
Cohesion: 0.13
Nodes (18): name_of(), after(), go(), in_window(), Room, open_link(), Route, Discover (+10 more)

### Community 133 - "voice.rs"
Cohesion: 0.08
Nodes (10): chance(), Conn, KEY, Line, local(), Phase, Joining, Off (+2 more)

### Community 134 - "app_icon.ts"
Cohesion: 0.33
Nodes (5): head, paths, png(), sizes, svg()

### Community 136 - "macos.rs"
Cohesion: 0.38
Nodes (9): fgetxattr(), flistxattr(), fremovexattr(), fsetxattr(), lgetxattr(), llistxattr(), lremovexattr(), lsetxattr() (+1 more)

### Community 137 - "mouse.rs"
Cohesion: 0.26
Nodes (3): CAN, Lock, put()

### Community 139 - "linux.rs"
Cohesion: 0.46
Nodes (8): fgetxattr(), flistxattr(), fremovexattr(), fsetxattr(), lgetxattr(), llistxattr(), lremovexattr(), lsetxattr()

### Community 140 - "unsupported.rs"
Cohesion: 0.21
Nodes (6): get_fd(), list_fd(), list_path(), remove_fd(), set_fd(), XAttrs

### Community 142 - "LangMenu.astro"
Cohesion: 0.29
Nodes (6): all, here, now, Props, flagOf(), country-flag-icons

### Community 145 - "server/package.json"
Cohesion: 0.14
Nodes (12): better-auth, typescript, name, private, type, drizzle-kit, elysia, ioredis (+4 more)

### Community 146 - "dependencies"
Cohesion: 0.22
Nodes (9): dependencies, better-auth, drizzle-orm, elysia, ioredis, nodemailer, postgres, @vercel/blob (+1 more)

### Community 150 - "Do"
Cohesion: 0.22
Nodes (9): Do, Cam, Close, Join, Leave, Mic, Msg, Prefs (+1 more)

### Community 151 - "Tray"
Cohesion: 0.20
Nodes (6): Ask, Quit, Show, Stop, hear_quit(), Tray

### Community 152 - "warp/agent.ts"
Cohesion: 0.33
Nodes (8): cli(), client(), env, fetch(), keep(), run(), State, wait()

### Community 153 - "Open Party"
Cohesion: 0.20
Nodes (10): full(), Desktop app, Development, How it fits together, License, Looking after it, Open Party, Run it yourself (+2 more)

### Community 156 - "OpScreen"
Cohesion: 0.23
Nodes (10): create(), drain(), encode(), judge(), now_us(), op_screen_init(), open_encoder(), read_cpu() (+2 more)

### Community 157 - ".render"
Cohesion: 0.32
Nodes (3): Screen, picture(), Small

### Community 158 - "gboolean"
Cohesion: 0.22
Nodes (9): get_caps(), negotiate(), on_event(), plugin_init(), start(), stop(), unlock(), unlock_stop() (+1 more)

### Community 159 - "kit.ts"
Cohesion: 0.29
Nodes (6): block, main, pill, press, tile, white

### Community 160 - "chromium/manifest.json"
Cohesion: 0.18
Nodes (10): background, service_worker, chrome_url_overrides, newtab, content_scripts, description, manifest_version, name (+2 more)

### Community 162 - "launch"
Cohesion: 0.36
Nodes (8): close(), launch(), message(), restart(), send(), sumFb(), toPy(), turnNow()

### Community 163 - "app/layout.tsx"
Cohesion: 0.18
Nodes (11): metadata, RootLayout(), viewport, RootShell, env, publicConfig, trim(), getSession (+3 more)

### Community 166 - "chromium/setup.ts"
Cohesion: 0.53
Nodes (5): field(), pack(), [src, root, out], u32(), varint()

### Community 167 - "no-dialogs.c"
Cohesion: 0.22
Nodes (7): cancel(), dialog(), dlsym(), gtk(), gtk_native_dialog_show(), INSTEAD(), real()

### Community 168 - "src/billing.rs"
Cohesion: 0.42
Nodes (10): could_be_better(), fps(), limitless(), mine(), NOLIMIT, opts(), quality(), seats() (+2 more)

### Community 169 - "profile.sh"
Cohesion: 0.40
Nodes (3): DISPLAY, HOME, profile.sh script

### Community 177 - "scripts"
Cohesion: 0.40
Nodes (5): scripts, db:generate, dev, start, typecheck

### Community 180 - "set_prop"
Cohesion: 0.43
Nodes (3): finalize(), get_prop(), set_prop()

### Community 181 - "area_add"
Cohesion: 0.47
Nodes (4): area_add(), follow_pointer(), join(), size_of()

### Community 183 - "grab"
Cohesion: 0.50
Nodes (4): draw_pointer(), grab(), row_uv(), row_y()

### Community 184 - "browser/package.json"
Cohesion: 0.40
Nodes (4): main, name, private, version

## Knowledge Gaps
- **177 isolated node(s):** `openparty-desktop`, `Lend`, `Stop`, `Lend`, `Traffic` (+172 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1658 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **40 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Value` connect `room/settings.rs` to `Value`, `.render`, `cards.rs`, `voice.rs`, `tf`, `c`, `rtc.rs`, `Do`, `update.rs`, `.render`, `src/billing.rs`, `Discover`, `shell.rs`, `Call`, `tt`, `Shell`, `client.rs`, `net.rs`, `Room`, `friends.rs`, `time.rs`, `tell.rs`, `SharedString`, `picker.rs`, `c`, `prefs.rs`, `video.rs`?**
  _High betweenness centrality (0.038) - this node is a cross-community bridge._
- **Are the 202 inferred relationships involving `tt()` (e.g. with `name_of()` and `fps()`) actually correct?**
  _`tt()` has 202 INFERRED edges - model-reasoned connections that need verification._
- **What connects `openparty-desktop`, `Lend`, `Stop` to the rest of the system?**
  _177 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `worker/agent.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.08456659619450317 - nodes in this community are weakly interconnected._
- **Why does `tt()` connect `tt` to `Room.tsx`, `react`, `Subscription.tsx`, `cn`, `room/Profile.tsx`, `Input`, `Voice`, `api`?**
  _High betweenness centrality (0.021) - this node is a cross-community bridge._
- **Should `Value` be split into smaller, more focused modules?**
  _Cohesion score 0.05192465192465193 - nodes in this community are weakly interconnected._
- **Why does `tt()` connect `c` to `Value`, `.render`, `cards.rs`, `Route`, `tf`, `update.rs`, `stage.rs`, `.render`, `src/billing.rs`, `line`, `room/settings.rs`, `Discover`, `lend.rs`, `tt`, `Shell`, `net.rs`, `Room`, `friends.rs`, `time.rs`, `tell.rs`, `Room`, `sounds.rs`, `placed`, `picker.rs`, `c`?**
  _High betweenness centrality (0.020) - this node is a cross-community bridge._