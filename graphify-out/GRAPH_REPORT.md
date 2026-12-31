# Graph Report - open-watch  (2026-12-31)

## Corpus Check
- 452 files · ~530,229 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 63 file(s) not represented in the graph (top: (none) 20, .ico 10, .ttf 7)

## Summary
- 5754 nodes · 18168 edges · 186 communities (146 shown, 40 thin omitted)
- Extraction: 93% EXTRACTED · 7% INFERRED · 0% AMBIGUOUS · INFERRED: 1195 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `76b1cf1b`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- worker/agent.ts
- Value
- Plan, rol ve kullanıcı ayrıntıları: tasarım
- cards.rs
- stream.py
- hub.ts
- mic.rs
- c
- workers.ts
- schema.ts
- tunnel.rs
- compilerOptions
- rtc.rs
- scripts
- smoke.ts
- web/package.json
- manifest.json
- newtab.js
- db/index.ts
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
- views/billing.rs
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
- pics.rs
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
- turn.ts
- Night.tsx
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
- room/mod.rs
- tell.rs
- Room
- main.js
- sounds.rs
- input.rs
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
- shell.rs
- prefs.rs
- Open Party — Güven modeli ve gizlilik sınırları
- T
- video.rs
- util.rs
- Tone
- desktop.ts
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
- admin/kit.tsx
- start.sh
- i18n/index.ts
- dependencies
- pack.sh
- sys/mod.rs
- xattr
- .render
- Tray
- warp/agent.ts
- Open Party
- Win
- OpScreen
- .render
- gboolean
- kit.ts
- chromium/manifest.json
- Lines
- launch
- app/layout.tsx
- chromium/setup.ts
- no-dialogs.c
- src/billing.rs
- profile.sh
- fetch.sh
- one-window.js
- brave.ts
- CallSet
- Discover
- scripts
- app/layout.tsx
- set_prop
- area_add
- page.js
- grab
- browser/package.json
- on_refused
- error.js

## God Nodes (most connected - your core abstractions)
1. `tt()` - 312 edges
2. `cn()` - 264 edges
3. `tt()` - 205 edges
4. `routes` - 185 edges
5. `Value` - 169 edges
6. `Icon()` - 163 edges
7. `api()` - 142 edges
8. `c()` - 135 edges
9. `Button` - 124 edges
10. `react` - 104 edges

## Surprising Connections (you probably didn't know these)
- `Looking after it` --references--> `restart()`  [INFERRED]
  README.md → apps/streamer/agent.ts
- `2. Planın kimde olduğu: tek geçmiş tablosu` --references--> `polar()`  [INFERRED]
  docs/design/plan-rol-sistemi.md → apps/server/src/billing.ts
- `Run it yourself` --references--> `full()`  [INFERRED]
  README.md → apps/web/src/i18n/index.ts
- `2. Planın kimde olduğu: tek geçmiş tablosu` --references--> `source()`  [INFERRED]
  docs/design/plan-rol-sistemi.md → apps/web/src/views/admin/Billing.tsx
- `Run it yourself` --references--> `web()`  [INFERRED]
  README.md → apps/worker/browser/main.js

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

## Communities (186 total, 40 thin omitted)

### Community 0 - "worker/agent.ts"
Cohesion: 0.08
Nodes (40): ABOUT, BRAVE, browserExited(), BROWSERS, chromish(), chromium(), cpuBusy(), cpuSeen (+32 more)

### Community 1 - "Value"
Cohesion: 0.05
Nodes (31): tt(), Value, Draft, feed(), first_link(), host(), hue(), jpeg() (+23 more)

### Community 2 - "Plan, rol ve kullanıcı ayrıntıları: tasarım"
Cohesion: 0.14
Nodes (13): before(), 1. Plan kataloğu, 2. Planın kimde olduğu: tek geçmiş tablosu, 3. Kullanım ölçümü ve sınırlar, 4. Site çalışanı rolleri, 5. Oda rolleri, 6. Yönetim panelinde kullanıcı sayfası, 7. Geçiş yolu (+5 more)

### Community 3 - "cards.rs"
Cohesion: 0.03
Nodes (44): badge(), BADGES, high(), HIGH, name_of(), OURS, InputEvent, Blur (+36 more)

### Community 4 - "stream.py"
Cohesion: 0.07
Nodes (37): add_peer(), make_offer(), done(), go(), on_state(), clip_get(), clip_set(), emit() (+29 more)

### Community 5 - "hub.ts"
Cohesion: 0.06
Nodes (65): logAdmin(), getUser(), beginStream(), bin(), byId, byPeer, byRoom, closeStream() (+57 more)

### Community 6 - "mic.rs"
Cohesion: 0.10
Nodes (12): device(), any_rate_becomes_48k(), Bit, Far, Gone, Near, echo_goes(), Mic (+4 more)

### Community 7 - "c"
Cohesion: 0.04
Nodes (40): avatar(), css(), emoji(), wh(), b2(), DEEP, Full, go() (+32 more)

### Community 8 - "workers.ts"
Cohesion: 0.07
Nodes (45): hasRole(), like(), listRooms(), listUsers(), overview(), readLog(), reviewable(), roomReview() (+37 more)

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
Nodes (19): a_picture_without_a_number_gets_one(), codec(), connect(), Ev, Ice, Negotiate, State, Stream (+11 more)

### Community 13 - "scripts"
Cohesion: 0.20
Nodes (9): name, private, scripts, dev:server, dev:site, dev:web, smoke, typecheck (+1 more)

### Community 16 - "smoke.ts"
Cohesion: 0.14
Nodes (11): A, B, bad(), BASE, Client, must(), ok(), ORIGIN (+3 more)

### Community 17 - "web/package.json"
Cohesion: 0.05
Nodes (37): ignoreScripts, better-auth, @fontsource-variable/dm-sans, motion, typescript, name, packageManager, private (+29 more)

### Community 18 - "manifest.json"
Cohesion: 0.14
Nodes (13): browser_specific_settings, gecko, chrome_settings_overrides, homepage, chrome_url_overrides, newtab, content_scripts, description (+5 more)

### Community 20 - "db/index.ts"
Cohesion: 0.04
Nodes (64): better-auth, typescript, name, private, type, body, [email, kind = 'active'], end (+56 more)

### Community 21 - "sessions.ts"
Cohesion: 0.09
Nodes (64): openReview(), startOrJoin(), limitsFor(), ownerLimits(), settingsOf(), snapQ(), effective(), endLocked() (+56 more)

### Community 22 - "lib/i18n.ts"
Cohesion: 0.09
Nodes (23): Props, rows, DATA, Props, operator, signIns(), All, Cat (+15 more)

### Community 23 - "scripts/setup.ts"
Cohesion: 0.14
Nodes (37): ALL, Answers, codeWorks(), commandOf(), dbOf(), dbProblem(), domainOf(), importOf() (+29 more)

### Community 24 - "src/billing.ts"
Cohesion: 0.07
Nodes (79): userDetail(), addCardUrl(), Addr, adminBilling(), asCustomer(), billingDetails(), billingEnabled(), BillingError (+71 more)

### Community 25 - "audio.rs"
Cohesion: 0.09
Nodes (10): Inner, named(), open(), quiet(), RATE, run(), soft(), Source (+2 more)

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
Nodes (65): apply(), exitMode(), eachLang(), langParts(), pickLang(), isPerm(), allRoles(), BADGES (+57 more)

### Community 33 - "Demo.astro"
Cohesion: 0.06
Nodes (38): Props, chat, crew, Props, [queue, polls, breaks, point], stops, votes, doors (+30 more)

### Community 34 - "Room.tsx"
Cohesion: 0.03
Nodes (142): Avatar(), Checkbox(), Icon(), ScrollArea(), ScrollBar(), Emoji(), emojify(), graphemes() (+134 more)

### Community 35 - "react"
Cohesion: 0.03
Nodes (115): nextConfig, AdminLayout(), LegalPage(), SitePage(), StoragePage(), ShellLayout(), OLD, Page() (+107 more)

### Community 36 - "stage.rs"
Cohesion: 0.12
Nodes (8): EDGE, H, Hands, inside(), Lens, LENS, Light, W

### Community 37 - ".render"
Cohesion: 0.11
Nodes (23): net(), agree_box(), Auth, entry(), frame(), legal(), light(), link() (+15 more)

### Community 38 - "Subscription.tsx"
Cohesion: 0.06
Nodes (85): EASE, lastPath, Swap(), Locks, useLocks(), locale, authClient, Billing (+77 more)

### Community 39 - "routes.ts"
Cohesion: 0.07
Nodes (50): events(), addExpense(), CATEGORIES, clean(), costIn(), deleteExpense(), EVERY, finance() (+42 more)

### Community 40 - "Open Party — Mimari"
Cohesion: 0.17
Nodes (9): Akış, Bilinçli sınırlar (dürüst notlar), Durum (Redis), Open Party — Mimari, Panelden güncelleme, Referans repodan alınanlar (voilabs/encriva-search, AGPL-3.0), Servisler, TURN şifresi (+1 more)

### Community 41 - "cn"
Cohesion: 0.04
Nodes (127): AddFriend(), FriendsButton, FriendsRail(), List(), Avatar(), AvatarBadge(), AvatarFallback(), AvatarGroup() (+119 more)

### Community 42 - "views/billing.rs"
Cohesion: 0.08
Nodes (21): percent(), turkish(), At, Home, Pay, Plans, Billing, feature() (+13 more)

### Community 43 - "Stateful<Div>"
Cohesion: 0.24
Nodes (3): Dis, Stateful<Div>, Tips

### Community 44 - "storage.ts"
Cohesion: 0.08
Nodes (39): avatarChanged(), AVATARS, DEFAULT_AVATARS, defaultAvatar(), dropAvatar(), localAvatar(), startAvatarGc(), CHAT_MEDIA (+31 more)

### Community 45 - "streamer/exit.ts"
Cohesion: 0.14
Nodes (30): asked, bare(), check(), direct(), ExitState, Fail, far(), holdWarp() (+22 more)

### Community 46 - "radix.tsx"
Cohesion: 0.07
Nodes (37): ContextMenu(), ContextMenuContent(), ContextMenuItem(), ContextMenuLabel(), ContextMenuRadioItem(), ContextMenuSeparator(), ContextMenuShortcut(), ContextMenuSubContent() (+29 more)

### Community 47 - "relay.ts"
Cohesion: 0.14
Nodes (13): DOWN, letGo(), PORTS, Relay, socksTarget(), startRelay(), Stream, TAKEN_BACK (+5 more)

### Community 48 - "room/settings.rs"
Cohesion: 0.11
Nodes (7): alive(), asked(), gave(), Invite, invite(), Page, url()

### Community 49 - "mail.ts"
Cohesion: 0.08
Nodes (40): asDesign(), Design, DESIGNS, dial(), Draft, esc(), Field, fill() (+32 more)

### Community 50 - "shell.rs"
Cohesion: 0.18
Nodes (3): Ask, Data, Ui

### Community 51 - "Call"
Cohesion: 0.10
Nodes (13): Call, Note, Error, Muted, NoCam, NoMic, Now, Out (+5 more)

### Community 52 - "src/push.ts"
Cohesion: 0.08
Nodes (38): AHEAD, Answer, answerNight(), ANSWERS, dropNight(), Night, nightOf(), nightsOf() (+30 more)

### Community 53 - "Trackpad"
Cohesion: 0.14
Nodes (11): clamp(), DBL_MS, DBL_PX, HOLD_MS, LONG_MS, Phase, Send, SENS (+3 more)

### Community 54 - "tray.rs"
Cohesion: 0.07
Nodes (17): end_other(), keep_room(), kept(), kept_room(), light_taskbar(), NAME, only_copy(), picture() (+9 more)

### Community 55 - "pics.rs"
Cohesion: 0.10
Nodes (19): hex(), bgra(), critter(), CRITTERS, decode(), DRAWN, face(), KEEP (+11 more)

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
Cohesion: 0.11
Nodes (22): env, isSafeHost(), PRIVATE, resolveInput(), channelsAdmin(), checkTarget(), COLOR, deliver() (+14 more)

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
Cohesion: 0.07
Nodes (22): data(), SENT, AT, device(), here(), Kept, page(), picture() (+14 more)

### Community 70 - "tt"
Cohesion: 0.06
Nodes (66): LangInput(), loc(), tt(), Badge(), BADGE_COLORS, BADGE_KEYS, badgeOf(), Badges (+58 more)

### Community 71 - "Shell"
Cohesion: 0.26
Nodes (6): in_window(), lender(), Shell, t_open(), t_quit(), t_stop()

### Community 72 - "camera.rs"
Cohesion: 0.04
Nodes (30): a_face_survives_the_trip(), begin(), Camera, cameras(), Drawn, Encoder, Eyes, Drawn (+22 more)

### Community 74 - "client.rs"
Cohesion: 0.05
Nodes (34): Codec, H264, Vp8, now_us(), Count, End, Again, Closed (+26 more)

### Community 75 - "Side"
Cohesion: 0.15
Nodes (20): Dialog, hover_card(), Inside, Items, View, menu_as(), menu_at(), Pop (+12 more)

### Community 76 - "public/install.sh"
Cohesion: 0.10
Nodes (56): after(), agent(), api_code(), ask(), ask_api(), backup(), can_ask(), can_remote() (+48 more)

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
Cohesion: 0.10
Nodes (25): ALL, composeFor(), file(), keyOf(), nameOf(), namesOf(), near, PARTS (+17 more)

### Community 85 - "took_over"
Cohesion: 0.16
Nodes (20): folder(), home(), install(), installed(), known(), link(), links(), listed() (+12 more)

### Community 86 - "net.rs"
Cohesion: 0.06
Nodes (26): api_url(), Bad, bg(), bg_drop(), Body, File, Json, None (+18 more)

### Community 88 - "turn.ts"
Cohesion: 0.05
Nodes (76): Choice, dropNext(), EXIT_PORT, exitAdmin(), ExitError, exitLine(), exitOrder(), ExitPatch (+68 more)

### Community 89 - "Night.tsx"
Cohesion: 0.07
Nodes (49): ask(), AskHost(), Req, waiting, Birds(), Answer, ANSWERS, clock() (+41 more)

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
Nodes (223): LanguagesPage(), MailPage(), NotificationsPage(), confirmAsk(), PolarLogo(), Table(), TableSkeleton(), Td() (+215 more)

### Community 98 - "install.sh"
Cohesion: 0.10
Nodes (56): after(), agent(), api_code(), ask(), ask_api(), backup(), can_ask(), can_remote() (+48 more)

### Community 99 - "friends.rs"
Cohesion: 0.12
Nodes (25): hours(), activity(), add(), added(), Adder, adder(), call(), Card (+17 more)

### Community 100 - "engine.rs"
Cohesion: 0.16
Nodes (10): Cmd, Lend, Stop, Event, Lend, Traffic, lend(), Lent (+2 more)

### Community 101 - "time.rs"
Cohesion: 0.05
Nodes (38): choose(), EN, english(), fill(), find(), first(), keep_languages(), keep_words() (+30 more)

### Community 102 - "linux_macos/mod.rs"
Cohesion: 0.13
Nodes (12): get_fd(), get_path(), list_fd(), list_path(), remove_fd(), remove_path(), set_fd(), set_path() (+4 more)

### Community 103 - "scripts/i18n.ts"
Cohesion: 0.17
Nodes (12): CALL, collect(), files(), keyQuote(), loose, NOT_KEYS, P(), quote() (+4 more)

### Community 104 - "room/mod.rs"
Cohesion: 0.10
Nodes (13): Do, Reconnect, Reload, Start, Ws, Float, Kind, Reconnect (+5 more)

### Community 105 - "tell.rs"
Cohesion: 0.11
Nodes (17): me_id(), allowed(), first(), forget(), hears_what_changed(), HOUR, ID, key() (+9 more)

### Community 106 - "Room"
Cohesion: 0.16
Nodes (3): dom(), number(), Room

### Community 107 - "main.js"
Cohesion: 0.12
Nodes (37): address(), again(), agent(), answer(), { app, BaseWindow, WebContentsView, session, ipcMain, protocol, Menu, clipboard }, back(), close(), cover() (+29 more)

### Community 109 - "sounds.rs"
Cohesion: 0.13
Nodes (13): draw(), every_sound_is_heard(), name(), play(), RATE, Sheet, SOUNDS, TAU (+5 more)

### Community 111 - "placed"
Cohesion: 0.15
Nodes (7): Cut, cut(), fonts(), placed(), tabs(), leave(), show()

### Community 112 - "locales.ts"
Cohesion: 0.21
Nodes (12): API(), inLanguage(), ask(), BUILT_IN, Known, Language, locales(), pick() (+4 more)

### Community 113 - "SharedString"
Cohesion: 0.18
Nodes (6): ask(), ask_as(), confirm(), dialog(), dialog_then(), Item

### Community 115 - "picker.rs"
Cohesion: 0.08
Nodes (22): ALL, by_id(), BY_ID, CATS, Em, head(), is_emoji(), Line (+14 more)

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
Nodes (113): bar(), loc(), alarm(), AMBER, area(), Assets, base(), BG (+105 more)

### Community 120 - "eslint.config.mjs"
Cohesion: 0.50
Nodes (3): eslintConfig, eslint, eslint-config-next

### Community 121 - "devDependencies"
Cohesion: 0.40
Nodes (5): devDependencies, drizzle-kit, @types/bun, @types/nodemailer, typescript

### Community 122 - "shell.rs"
Cohesion: 0.12
Nodes (35): after(), busy(), call(), close(), door(), drawer(), feature(), go() (+27 more)

### Community 123 - "prefs.rs"
Cohesion: 0.27
Nodes (7): ALL, file(), folder(), get(), num(), on(), set()

### Community 124 - "Open Party — Güven modeli ve gizlilik sınırları"
Cohesion: 0.18
Nodes (11): 1. Trafik nereden geçer, 2. Sunucu işletmecisi neyi görebilir, 3. Ne saklanır, ne saklanmaz, 4. Ağ korumaları, 5. İzolasyon sınırları, 6. İşletmeci kontrol listesi, 7. Güvenlik açığı bildirimi, Geçici (Redis, bellekte) (+3 more)

### Community 126 - "video.rs"
Cohesion: 0.16
Nodes (7): Unit, Ask, Key, Useless, Count, PATIENCE, Video

### Community 127 - "util.rs"
Cohesion: 0.14
Nodes (3): about(), main(), quoted()

### Community 128 - "Tone"
Cohesion: 0.33
Nodes (6): Tone, Bad, Brand, Good, Plain, Warn

### Community 129 - "desktop.ts"
Cohesion: 0.12
Nodes (28): roomAccess(), addDevice(), approveLink(), collectToken(), desktopRooms(), Device, deviceOf(), devicesOf() (+20 more)

### Community 131 - "ui.js"
Cohesion: 0.18
Nodes (14): address(), ask(), draw(), el(), find, menu(), over, shut() (+6 more)

### Community 132 - "Route"
Cohesion: 0.11
Nodes (18): Look, Bare, Menu, Room, Select, open_link(), Route, Discover (+10 more)

### Community 133 - "voice.rs"
Cohesion: 0.05
Nodes (27): chance(), Conn, Do, Cam, Close, Join, Leave, Mic (+19 more)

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

### Community 143 - "admin/kit.tsx"
Cohesion: 0.20
Nodes (21): percent(), BarChart(), box, change(), compact(), dayName(), Days(), Delta() (+13 more)

### Community 145 - "i18n/index.ts"
Cohesion: 0.14
Nodes (15): toMap(), useLangs(), BASE, dict, fetchDict(), full(), keep(), LANGS (+7 more)

### Community 146 - "dependencies"
Cohesion: 0.22
Nodes (9): dependencies, better-auth, drizzle-orm, elysia, ioredis, nodemailer, postgres, @vercel/blob (+1 more)

### Community 150 - ".render"
Cohesion: 0.20
Nodes (3): Create, open(), Regions

### Community 151 - "Tray"
Cohesion: 0.20
Nodes (6): Ask, Quit, Show, Stop, hear_quit(), Tray

### Community 152 - "warp/agent.ts"
Cohesion: 0.33
Nodes (8): cli(), client(), env, fetch(), keep(), run(), State, wait()

### Community 153 - "Open Party"
Cohesion: 0.22
Nodes (9): Desktop app, Development, How it fits together, License, Looking after it, Open Party, Run it yourself, Settings (+1 more)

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
Cohesion: 0.32
Nodes (6): env, trim(), getSession, Session, User, server-only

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

### Community 178 - "app/layout.tsx"
Cohesion: 0.27
Nodes (8): AppLayout(), metadata, RootLayout(), viewport, AppShell, RootShell, Splash(), publicConfig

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
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1662 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **40 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Value` connect `Value` to `cards.rs`, `voice.rs`, `c`, `rtc.rs`, `.render`, `audio.rs`, `update.rs`, `.render`, `src/billing.rs`, `views/billing.rs`, `room/settings.rs`, `Discover`, `shell.rs`, `Call`, `tt`, `Shell`, `client.rs`, `net.rs`, `Room`, `friends.rs`, `time.rs`, `room/mod.rs`, `tell.rs`, `picker.rs`, `c`, `shell.rs`, `prefs.rs`?**
  _High betweenness centrality (0.039) - this node is a cross-community bridge._
- **Are the 202 inferred relationships involving `tt()` (e.g. with `name_of()` and `fps()`) actually correct?**
  _`tt()` has 202 INFERRED edges - model-reasoned connections that need verification._
- **What connects `openparty-desktop`, `Lend`, `Stop` to the rest of the system?**
  _177 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `worker/agent.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.08456659619450317 - nodes in this community are weakly interconnected._
- **Why does `tt()` connect `tt` to `Room.tsx`, `react`, `Subscription.tsx`, `cn`, `admin/kit.tsx`, `i18n/index.ts`, `Night.tsx`, `Voice`, `api`?**
  _High betweenness centrality (0.021) - this node is a cross-community bridge._
- **Should `Value` be split into smaller, more focused modules?**
  _Cohesion score 0.05049368828896388 - nodes in this community are weakly interconnected._
- **Why does `tt()` connect `Value` to `cards.rs`, `c`, `.render`, `update.rs`, `stage.rs`, `.render`, `src/billing.rs`, `views/billing.rs`, `CallSet`, `room/settings.rs`, `Discover`, `lend.rs`, `tt`, `Shell`, `net.rs`, `Room`, `friends.rs`, `time.rs`, `tell.rs`, `Room`, `sounds.rs`, `placed`, `SharedString`, `picker.rs`, `c`?**
  _High betweenness centrality (0.019) - this node is a cross-community bridge._