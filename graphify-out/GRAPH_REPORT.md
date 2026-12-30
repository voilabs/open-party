# Graph Report - open-watch  (2026-12-30)

## Corpus Check
- 441 files · ~518,303 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 56 file(s) not represented in the graph (top: (none) 19, .ico 10, .ttf 7)

## Summary
- 5610 nodes · 17809 edges · 173 communities (138 shown, 35 thin omitted)
- Extraction: 93% EXTRACTED · 7% INFERRED · 0% AMBIGUOUS · INFERRED: 1173 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `9bb549c8`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- worker/agent.ts
- Value
- Plan, rol ve kullanıcı ayrıntıları: tasarım
- cards.rs
- stream.py
- hub.ts
- Room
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
- Night.tsx
- sessions.ts
- desktop.ts
- scripts/setup.ts
- src/billing.ts
- LineChart
- Base.astro
- update.rs
- pricing.astro
- compilerOptions
- streamer/agent.ts
- roles.ts
- opscreen.c
- Demo.astro
- Room.tsx
- plans.ts
- stage.rs
- .render
- Subscription.tsx
- routes.ts
- Open Party — Mimari
- cn
- Legal.astro
- i18n/index.ts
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
- Billing
- rooms.ts
- Voice
- bsd.rs
- site/package.json
- rtp.rs
- web/components.json
- web/README.md
- AGENTS.md
- mic.rs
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
- pics.rs
- net.rs
- build.sh
- workers.ts
- react
- devDependencies
- Motion.tsx
- scripts
- Log
- api
- host-tune.sh
- Room
- install.sh
- friends.rs
- Lost
- time.rs
- linux_macos/mod.rs
- scripts/i18n.ts
- room/mod.rs
- tell.rs
- Room
- video.rs
- sounds.rs
- input.rs
- kit.rs
- locales.ts
- SharedString
- Context
- picker.rs
- Setup
- lib.rs
- turncheck.ts
- src/billing.rs
- eslint.config.mjs
- .card
- .face
- prefs.rs
- Open Party — Güven modeli ve gizlilik sınırları
- T
- room/bar.rs
- util.rs
- Tone
- Tray
- .paint
- .render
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
- session.ts
- start.sh
- main.rs
- dependencies
- pack.sh
- sys/mod.rs
- xattr
- Do
- server.mjs
- Win
- Open Party
- devDependencies
- scripts
- .render
- check-pages.ts
- kit.ts
- chromium/manifest.json
- Lines
- launch
- XAttrs
- chromium/setup.ts
- .render
- profile.sh
- fetch.sh
- one-window.js

## God Nodes (most connected - your core abstractions)
1. `tt()` - 309 edges
2. `cn()` - 262 edges
3. `tt()` - 204 edges
4. `routes` - 180 edges
5. `Value` - 169 edges
6. `Icon()` - 159 edges
7. `api()` - 139 edges
8. `c()` - 135 edges
9. `Button` - 121 edges
10. `react` - 103 edges

## Surprising Connections (you probably didn't know these)
- `Looking after it` --references--> `restart()`  [INFERRED]
  README.md → apps/streamer/agent.ts
- `2. Planın kimde olduğu: tek geçmiş tablosu` --references--> `polar()`  [INFERRED]
  docs/design/plan-rol-sistemi.md → apps/server/src/billing.ts
- `Run it yourself` --references--> `full()`  [INFERRED]
  README.md → apps/web/src/i18n/index.ts
- `2. Planın kimde olduğu: tek geçmiş tablosu` --references--> `source()`  [INFERRED]
  docs/design/plan-rol-sistemi.md → apps/web/src/views/admin/Billing.tsx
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

## Communities (173 total, 35 thin omitted)

### Community 0 - "worker/agent.ts"
Cohesion: 0.09
Nodes (34): ABOUT, browserExited(), BROWSERS, chromium(), cpuBusy(), cpuSeen, crashed, crashedAt (+26 more)

### Community 1 - "Value"
Cohesion: 0.06
Nodes (24): tt(), Draft, first_link(), host(), hue(), jpeg(), Known, label() (+16 more)

### Community 2 - "Plan, rol ve kullanıcı ayrıntıları: tasarım"
Cohesion: 0.14
Nodes (13): before(), 1. Plan kataloğu, 2. Planın kimde olduğu: tek geçmiş tablosu, 3. Kullanım ölçümü ve sınırlar, 4. Site çalışanı rolleri, 5. Oda rolleri, 6. Yönetim panelinde kullanıcı sayfası, 7. Geçiş yolu (+5 more)

### Community 3 - "cards.rs"
Cohesion: 0.03
Nodes (50): badge(), BADGES, high(), HIGH, name_of(), OURS, InputEvent, Blur (+42 more)

### Community 4 - "stream.py"
Cohesion: 0.07
Nodes (37): add_peer(), make_offer(), done(), go(), on_state(), clip_get(), clip_set(), emit() (+29 more)

### Community 5 - "hub.ts"
Cohesion: 0.06
Nodes (60): WHERE_TTL, beginStream(), bin(), byId, byPeer, byRoom, closeStream(), COLORS (+52 more)

### Community 6 - "Room"
Cohesion: 0.18
Nodes (5): ask_poll(), ask_wheel(), Make, make(), Room

### Community 7 - "c"
Cohesion: 0.05
Nodes (69): bar(), ping(), alarm(), avatar(), base(), birds(), btn(), btn_ic() (+61 more)

### Community 8 - "turn.ts"
Cohesion: 0.05
Nodes (69): body, [email, kind = 'active'], end, ev, sig, Choice, dropNext(), EXIT_PORT (+61 more)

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
Cohesion: 0.05
Nodes (19): a_picture_without_a_number_gets_one(), codec(), connect(), Ev, Ice, Negotiate, State, Stream (+11 more)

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

### Community 20 - "Night.tsx"
Cohesion: 0.14
Nodes (30): Answer, ANSWERS, clock(), dayMonth(), dayName(), daysTo(), local(), midnight() (+22 more)

### Community 21 - "sessions.ts"
Cohesion: 0.08
Nodes (64): withReplies(), desktopRooms(), openReview(), startOrJoin(), ownerLimits(), settingsOf(), snapQ(), effective() (+56 more)

### Community 22 - "desktop.ts"
Cohesion: 0.06
Nodes (54): roomAccess(), auth, AuthUser, LOGGED, mail(), social, polarWebhook(), verifySignature() (+46 more)

### Community 23 - "scripts/setup.ts"
Cohesion: 0.14
Nodes (37): ALL, Answers, codeWorks(), commandOf(), dbOf(), dbProblem(), domainOf(), importOf() (+29 more)

### Community 24 - "src/billing.ts"
Cohesion: 0.06
Nodes (75): addCardUrl(), Addr, adminBilling(), asCustomer(), billingDetails(), billingEnabled(), BillingError, billingOf() (+67 more)

### Community 25 - "LineChart"
Cohesion: 0.26
Nodes (13): BarChart(), compact(), dayName(), Days(), Grid(), LineChart(), monotone(), niceTicks() (+5 more)

### Community 26 - "Base.astro"
Cohesion: 0.09
Nodes (25): all, burger, closePops(), dropIn(), graph, group, here, mega (+17 more)

### Community 27 - "update.rs"
Cohesion: 0.07
Nodes (42): AFTER, At, Failed, Getting, Idle, Looking, Placing, Ready (+34 more)

### Community 28 - "pricing.astro"
Cohesion: 0.12
Nodes (22): Download, freePlan(), get(), kept, Limits, Plan, plansForSale(), Product (+14 more)

### Community 29 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 30 - "streamer/agent.ts"
Cohesion: 0.14
Nodes (17): Cfg, clampCfg(), ctls, Exit, fetch(), json(), lines(), machine() (+9 more)

### Community 31 - "roles.ts"
Cohesion: 0.11
Nodes (43): apply(), check(), processEvent(), retryEvent(), eachLang(), langParts(), msg(), pickLang() (+35 more)

### Community 32 - "opscreen.c"
Cohesion: 0.06
Nodes (32): area_add(), create(), drain(), draw_pointer(), encode(), finalize(), follow_pointer(), get_caps() (+24 more)

### Community 33 - "Demo.astro"
Cohesion: 0.06
Nodes (38): Props, chat, crew, Props, [queue, polls, breaks, point], stops, votes, doors (+30 more)

### Community 34 - "Room.tsx"
Cohesion: 0.03
Nodes (162): Here(), Avatar(), Icon(), useMedia(), useNarrow(), ScrollArea(), ScrollBar(), percent() (+154 more)

### Community 35 - "plans.ts"
Cohesion: 0.07
Nodes (37): Access, Member, memberCount(), Room, Reply, searchRoom(), db, cache (+29 more)

### Community 36 - "stage.rs"
Cohesion: 0.11
Nodes (8): EDGE, H, Hands, inside(), Lens, LENS, Light, W

### Community 37 - ".render"
Cohesion: 0.09
Nodes (26): Bad, net(), data(), agree_box(), Auth, entry(), frame(), legal() (+18 more)

### Community 38 - "Subscription.tsx"
Cohesion: 0.05
Nodes (87): ask(), AutoHeight(), EASE, Fade(), lastPath, Swap(), Locks, useLocks() (+79 more)

### Community 39 - "routes.ts"
Cohesion: 0.06
Nodes (79): addMember(), hasRole(), like(), listRooms(), listUsers(), logAdmin(), overview(), readLog() (+71 more)

### Community 40 - "Open Party — Mimari"
Cohesion: 0.17
Nodes (9): Akış, Bilinçli sınırlar (dürüst notlar), Durum (Redis), Open Party — Mimari, Panelden güncelleme, Referans repodan alınanlar (voilabs/encriva-search, AGPL-3.0), Servisler, TURN şifresi (+1 more)

### Community 41 - "cn"
Cohesion: 0.04
Nodes (110): AddFriend(), FriendsButton, FriendsRail(), List(), btn(), rowCls(), Avatar(), AvatarBadge() (+102 more)

### Community 42 - "Legal.astro"
Cohesion: 0.09
Nodes (23): Props, rows, DATA, Props, operator, signIns(), All, Cat (+15 more)

### Community 43 - "i18n/index.ts"
Cohesion: 0.07
Nodes (35): MailPage(), AskHost(), Req, waiting, ReportHost(), LangInput(), toMap(), useLangs() (+27 more)

### Community 44 - "storage.ts"
Cohesion: 0.08
Nodes (38): avatarChanged(), AVATARS, DEFAULT_AVATARS, defaultAvatar(), dropAvatar(), localAvatar(), startAvatarGc(), CHAT_MEDIA (+30 more)

### Community 45 - "streamer/exit.ts"
Cohesion: 0.15
Nodes (23): check(), direct(), ExitState, Fail, far(), isIp4(), isPublic(), join() (+15 more)

### Community 46 - "radix.tsx"
Cohesion: 0.07
Nodes (37): ContextMenu(), ContextMenuContent(), ContextMenuItem(), ContextMenuLabel(), ContextMenuRadioItem(), ContextMenuSeparator(), ContextMenuShortcut(), ContextMenuSubContent() (+29 more)

### Community 47 - "relay.ts"
Cohesion: 0.14
Nodes (13): DOWN, letGo(), PORTS, Relay, socksTarget(), startRelay(), Stream, TAKEN_BACK (+5 more)

### Community 48 - "room/settings.rs"
Cohesion: 0.09
Nodes (13): sorted(), Value, stamp(), alive(), asked(), gave(), Invite, invite() (+5 more)

### Community 49 - "mail.ts"
Cohesion: 0.05
Nodes (53): better-auth, typescript, name, private, type, asDesign(), Design, DESIGNS (+45 more)

### Community 50 - "shell.rs"
Cohesion: 0.10
Nodes (34): after(), Ask, busy(), call(), close(), door(), drawer(), feature() (+26 more)

### Community 51 - "Call"
Cohesion: 0.08
Nodes (21): Call, In, Cam, Do, Key, Mic, Shot, Sound (+13 more)

### Community 52 - "src/push.ts"
Cohesion: 0.09
Nodes (33): AHEAD, Answer, ANSWERS, Night, OVER, remind(), setNight(), startNights() (+25 more)

### Community 53 - "Trackpad"
Cohesion: 0.14
Nodes (11): clamp(), DBL_MS, DBL_PX, HOLD_MS, LONG_MS, Phase, Send, SENS (+3 more)

### Community 54 - "tray.rs"
Cohesion: 0.06
Nodes (17): end_other(), keep_room(), kept(), kept_room(), light_taskbar(), NAME, picture(), quit_name() (+9 more)

### Community 55 - "Billing"
Cohesion: 0.08
Nodes (28): hours(), percent(), turkish(), meter(), At, Home, Pay, Plans (+20 more)

### Community 56 - "rooms.ts"
Cohesion: 0.06
Nodes (43): chat, clock, COLORS, door, drive, film, how, out (+35 more)

### Community 57 - "Voice"
Cohesion: 0.08
Nodes (12): RoomClient, warmRtc(), CAM, Conn, DEFAULTS, Meter, share(), Voice (+4 more)

### Community 58 - "bsd.rs"
Cohesion: 0.18
Nodes (22): extattr_delete_fd(), extattr_delete_link(), extattr_get_fd(), extattr_get_link(), extattr_list_fd(), extattr_list_link(), EXTATTR_NAMESPACE_NAMES, EXTATTR_NAMESPACE_SYSTEM (+14 more)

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

### Community 65 - "mic.rs"
Cohesion: 0.04
Nodes (28): device(), Inner, named(), open(), quiet(), RATE, run(), soft() (+20 more)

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
Nodes (32): back(), group(), head(), mark(), rows(), rows_as(), said(), setting() (+24 more)

### Community 70 - "tt"
Cohesion: 0.04
Nodes (65): AdminLayout(), LegalPage(), SitePage(), StoragePage(), quiet, useRail(), T, Admin() (+57 more)

### Community 71 - "Shell"
Cohesion: 0.26
Nodes (6): lender(), Settings, Shell, t_open(), t_quit(), t_stop()

### Community 72 - "camera.rs"
Cohesion: 0.04
Nodes (31): a_face_survives_the_trip(), begin(), Camera, cameras(), Drawn, Encoder, Eyes, Drawn (+23 more)

### Community 74 - "client.rs"
Cohesion: 0.06
Nodes (34): Codec, H264, Vp8, now_us(), Count, End, Again, Closed (+26 more)

### Community 75 - "Side"
Cohesion: 0.15
Nodes (20): Dialog, hover_card(), Inside, Items, View, menu_as(), menu_at(), Pop (+12 more)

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
Cohesion: 0.08
Nodes (21): APP_ID, folder(), home(), install(), installed(), KEY, known(), link() (+13 more)

### Community 82 - "Birds.astro"
Cohesion: 0.53
Nodes (4): Props, BIRD_LEFT, BIRD_RIGHT, WORDMARK

### Community 83 - "make.tsx"
Cohesion: 0.15
Nodes (6): files(), names, out, phs, src, web

### Community 84 - "server.mjs"
Cohesion: 0.21
Nodes (12): ALL, composeFor(), file(), namesOf(), near, PARTS, templateFor(), templateOf() (+4 more)

### Community 85 - "pics.rs"
Cohesion: 0.10
Nodes (19): hex(), bgra(), critter(), CRITTERS, decode(), DRAWN, face(), KEEP (+11 more)

### Community 86 - "net.rs"
Cohesion: 0.07
Nodes (25): api_url(), app_url(), bg(), bg_drop(), Body, File, Json, None (+17 more)

### Community 88 - "workers.ts"
Cohesion: 0.05
Nodes (56): env, exitOrder(), isSafeHost(), PRIVATE, resolveInput(), channelsAdmin(), checkTarget(), COLOR (+48 more)

### Community 89 - "react"
Cohesion: 0.03
Nodes (112): nextConfig, AppLayout(), ShellLayout(), OLD, Page(), Page(), Page(), AppShell (+104 more)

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
Cohesion: 0.04
Nodes (226): LanguagesPage(), NotificationsPage(), confirmAsk(), PolarLogo(), Table(), TableSkeleton(), Td(), Tr() (+218 more)

### Community 98 - "install.sh"
Cohesion: 0.10
Nodes (55): after(), agent(), api_code(), ask(), ask_api(), backup(), can_ask(), can_remote() (+47 more)

### Community 99 - "friends.rs"
Cohesion: 0.10
Nodes (24): activity(), add(), added(), Adder, adder(), call(), Card, card() (+16 more)

### Community 100 - "Lost"
Cohesion: 0.67
Nodes (3): Lost, Busy, Other

### Community 101 - "time.rs"
Cohesion: 0.05
Nodes (39): choose(), EN, english(), fill(), find(), first(), keep_languages(), keep_words() (+31 more)

### Community 102 - "linux_macos/mod.rs"
Cohesion: 0.13
Nodes (12): get_fd(), get_path(), list_fd(), list_path(), remove_fd(), remove_path(), set_fd(), set_path() (+4 more)

### Community 103 - "scripts/i18n.ts"
Cohesion: 0.17
Nodes (12): CALL, collect(), files(), keyQuote(), loose, NOT_KEYS, P(), quote() (+4 more)

### Community 104 - "room/mod.rs"
Cohesion: 0.09
Nodes (12): Do, Reconnect, Reload, Start, Ws, Float, Kind, Reconnect (+4 more)

### Community 105 - "tell.rs"
Cohesion: 0.11
Nodes (17): me_id(), allowed(), first(), forget(), hears_what_changed(), HOUR, ID, key() (+9 more)

### Community 106 - "Room"
Cohesion: 0.16
Nodes (3): dom(), number(), Room

### Community 107 - "video.rs"
Cohesion: 0.18
Nodes (10): Cmd, Lend, Stop, Event, Lend, Traffic, lend(), Lent (+2 more)

### Community 109 - "sounds.rs"
Cohesion: 0.13
Nodes (13): draw(), every_sound_is_heard(), name(), play(), RATE, Sheet, SOUNDS, TAU (+5 more)

### Community 111 - "kit.rs"
Cohesion: 0.04
Nodes (44): AMBER, area(), Assets, BG, box_of(), BRAND, BRIGHT, Choice (+36 more)

### Community 112 - "locales.ts"
Cohesion: 0.21
Nodes (12): API(), inLanguage(), ask(), BUILT_IN, Known, Language, locales(), pick() (+4 more)

### Community 113 - "SharedString"
Cohesion: 0.15
Nodes (9): ask(), ask_as(), confirm(), dialog(), dialog_then(), Item, Toast, toast_as() (+1 more)

### Community 115 - "picker.rs"
Cohesion: 0.08
Nodes (22): ALL, by_id(), BY_ID, CATS, Em, head(), is_emoji(), Line (+14 more)

### Community 116 - "Setup"
Cohesion: 0.13
Nodes (12): At, Asking, Done, Failed, Working, launch(), leave(), Setup (+4 more)

### Community 117 - "lib.rs"
Cohesion: 0.17
Nodes (6): File, FileExt, get(), list(), remove(), set()

### Community 118 - "turncheck.ts"
Cohesion: 0.24
Nodes (8): attr(), checkTurn(), connect(), message(), parse(), TurnState, Wire, RFC-8489

### Community 119 - "src/billing.rs"
Cohesion: 0.42
Nodes (10): could_be_better(), fps(), limitless(), mine(), NOLIMIT, opts(), quality(), seats() (+2 more)

### Community 120 - "eslint.config.mjs"
Cohesion: 0.50
Nodes (3): eslintConfig, eslint, eslint-config-next

### Community 121 - ".card"
Cohesion: 0.22
Nodes (5): balanced(), columns(), Home, LendCard, touch()

### Community 122 - ".face"
Cohesion: 0.21
Nodes (3): CallSet, Room, spring()

### Community 123 - "prefs.rs"
Cohesion: 0.27
Nodes (7): ALL, file(), folder(), get(), num(), on(), set()

### Community 124 - "Open Party — Güven modeli ve gizlilik sınırları"
Cohesion: 0.18
Nodes (11): 1. Trafik nereden geçer, 2. Sunucu işletmecisi neyi görebilir, 3. Ne saklanır, ne saklanmaz, 4. Ağ korumaları, 5. İzolasyon sınırları, 6. İşletmeci kontrol listesi, 7. Güvenlik açığı bildirimi, Geçici (Redis, bellekte) (+3 more)

### Community 126 - "room/bar.rs"
Cohesion: 0.11
Nodes (10): b2(), Full, go(), Line, More, Reactions, Resize, Room (+2 more)

### Community 127 - "util.rs"
Cohesion: 0.14
Nodes (3): about(), main(), quoted()

### Community 128 - "Tone"
Cohesion: 0.33
Nodes (6): Tone, Bad, Brand, Good, Plain, Warn

### Community 129 - "Tray"
Cohesion: 0.38
Nodes (5): Ask, Quit, Show, Stop, hear_quit()

### Community 131 - ".render"
Cohesion: 0.21
Nodes (3): Create, Regions, tone()

### Community 132 - "Route"
Cohesion: 0.12
Nodes (17): Look, Bare, Menu, Room, Select, open_link(), Route, Discover (+9 more)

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
Nodes (4): at(), CAN, Lock, put()

### Community 139 - "linux.rs"
Cohesion: 0.46
Nodes (8): fgetxattr(), flistxattr(), fremovexattr(), fsetxattr(), lgetxattr(), llistxattr(), lremovexattr(), lsetxattr()

### Community 140 - "unsupported.rs"
Cohesion: 0.19
Nodes (6): get_fd(), list_fd(), list_path(), remove_fd(), set_fd(), XAttrs

### Community 142 - "LangMenu.astro"
Cohesion: 0.29
Nodes (6): all, here, now, Props, flagOf(), country-flag-icons

### Community 143 - "session.ts"
Cohesion: 0.19
Nodes (10): metadata, RootLayout(), viewport, env, publicConfig, trim(), getSession, Session (+2 more)

### Community 146 - "dependencies"
Cohesion: 0.22
Nodes (9): dependencies, better-auth, drizzle-orm, elysia, ioredis, nodemailer, postgres, @vercel/blob (+1 more)

### Community 150 - "Do"
Cohesion: 0.22
Nodes (9): Do, Cam, Close, Join, Leave, Mic, Msg, Prefs (+1 more)

### Community 151 - "server.mjs"
Cohesion: 0.21
Nodes (11): keyOf(), nameOf(), partsOf(), dir, dokployAt(), files, MOVED, ORIGIN (+3 more)

### Community 152 - "Win"
Cohesion: 0.25
Nodes (3): bring_up(), only_copy(), Win

### Community 153 - "Open Party"
Cohesion: 0.22
Nodes (9): Desktop app, Development, How it fits together, License, Looking after it, Open Party, Run it yourself, Settings (+1 more)

### Community 155 - "devDependencies"
Cohesion: 0.40
Nodes (5): devDependencies, drizzle-kit, @types/bun, @types/nodemailer, typescript

### Community 156 - "scripts"
Cohesion: 0.40
Nodes (5): scripts, db:generate, dev, start, typecheck

### Community 157 - ".render"
Cohesion: 0.32
Nodes (3): Screen, picture(), Small

### Community 159 - "kit.ts"
Cohesion: 0.29
Nodes (6): block, main, pill, press, tile, white

### Community 160 - "chromium/manifest.json"
Cohesion: 0.18
Nodes (10): background, service_worker, chrome_url_overrides, newtab, content_scripts, description, manifest_version, name (+2 more)

### Community 162 - "launch"
Cohesion: 0.36
Nodes (8): close(), launch(), message(), restart(), send(), sumFb(), toPy(), turnNow()

### Community 166 - "chromium/setup.ts"
Cohesion: 0.53
Nodes (5): field(), pack(), [src, root, out], u32(), varint()

### Community 167 - ".render"
Cohesion: 0.24
Nodes (4): Plan, plan(), quick(), Ticket

### Community 169 - "profile.sh"
Cohesion: 0.50
Nodes (3): DISPLAY, HOME, profile.sh script

## Knowledge Gaps
- **177 isolated node(s):** `openparty-desktop`, `Lend`, `Stop`, `Lend`, `Traffic` (+172 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1612 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **35 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Value` connect `room/settings.rs` to `Value`, `cards.rs`, `.render`, `voice.rs`, `c`, `rtc.rs`, `Do`, `update.rs`, `.render`, `.render`, `shell.rs`, `Call`, `Billing`, `mic.rs`, `tt`, `Shell`, `client.rs`, `net.rs`, `Room`, `friends.rs`, `time.rs`, `room/mod.rs`, `tell.rs`, `picker.rs`, `src/billing.rs`, `.card`, `.face`, `prefs.rs`, `room/bar.rs`?**
  _High betweenness centrality (0.038) - this node is a cross-community bridge._
- **Are the 201 inferred relationships involving `tt()` (e.g. with `name_of()` and `fps()`) actually correct?**
  _`tt()` has 201 INFERRED edges - model-reasoned connections that need verification._
- **What connects `openparty-desktop`, `Lend`, `Stop` to the rest of the system?**
  _177 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `worker/agent.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.08961593172119488 - nodes in this community are weakly interconnected._
- **Why does `tt()` connect `Value` to `cards.rs`, `.render`, `Room`, `c`, `update.rs`, `stage.rs`, `.render`, `.render`, `room/settings.rs`, `Billing`, `lend.rs`, `tt`, `Shell`, `net.rs`, `Room`, `friends.rs`, `time.rs`, `tell.rs`, `Room`, `sounds.rs`, `picker.rs`, `Setup`, `src/billing.rs`, `.card`, `.face`, `room/bar.rs`?**
  _High betweenness centrality (0.020) - this node is a cross-community bridge._
- **Should `Value` be split into smaller, more focused modules?**
  _Cohesion score 0.056890012642225034 - nodes in this community are weakly interconnected._
- **Why does `tf()` connect `friends.rs` to `Value`, `cards.rs`, `.render`, `Room`, `c`, `update.rs`, `.render`, `.render`, `room/settings.rs`, `Billing`, `lend.rs`, `tt`, `setup.rs`, `net.rs`, `Room`, `time.rs`, `room/mod.rs`, `tell.rs`, `picker.rs`, `src/billing.rs`, `.card`, `.face`, `room/bar.rs`?**
  _High betweenness centrality (0.018) - this node is a cross-community bridge._