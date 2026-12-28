# Graph Report - open-watch  (2026-12-28)

## Corpus Check
- 423 files · ~497,468 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 56 file(s) not represented in the graph (top: (none) 19, .ico 10, .ttf 7)

## Summary
- 5412 nodes · 17235 edges · 156 communities (130 shown, 26 thin omitted)
- Extraction: 93% EXTRACTED · 7% INFERRED · 0% AMBIGUOUS · INFERRED: 1162 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `c4737625`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- worker/agent.ts
- Side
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
- api
- sessions.ts
- src/push.ts
- scripts/setup.ts
- src/billing.ts
- mail.ts
- Base.astro
- update.rs
- pricing.astro
- compilerOptions
- streamer/agent.ts
- routes
- opscreen.c
- Demo.astro
- Room.tsx
- Night.tsx
- roles.ts
- .render
- Subscription.tsx
- desktop.ts
- Open Party — Mimari
- cn
- Legal.astro
- .render
- storage.ts
- tt
- radix.tsx
- relay.ts
- room/settings.rs
- i18n/index.ts
- App
- Call
- routes.ts
- Trackpad
- tray.rs
- chat.rs
- rooms.ts
- Voice
- bsd.rs
- site/package.json
- rtp.rs
- web/components.json
- web/README.md
- AGENTS.md
- audio.rs
- lend.rs
- Astro Starter Kit: Minimal
- site/tsconfig.json
- tt
- engine.rs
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
- LineChart
- Auth.tsx
- devDependencies
- Motion.tsx
- scripts
- Log
- api
- host-tune.sh
- Room
- install.sh
- friends.rs
- Do
- time.rs
- linux_macos/mod.rs
- scripts/i18n.ts
- Room
- tell.rs
- cards.rs
- shell.rs
- sounds.rs
- Light
- mic.rs
- locales.ts
- SharedString
- .render
- picker.rs
- CallSet
- lib.rs
- Storage.tsx
- turncheck.ts
- eslint.config.mjs
- .render
- back
- Value
- Open Party — Güven modeli ve gizlilik sınırları
- T
- .render
- path
- Tone
- check-pages.ts
- devDependencies
- scripts
- Route
- voice.rs
- app_icon.ts
- macos.rs
- dependencies
- packaging/install.sh
- linux.rs
- unsupported.rs
- proxy.ts
- LangMenu.astro
- session.ts
- start.sh
- error.rs
- mouse.rs
- pack.sh
- sys/mod.rs
- xattr
- server.mjs
- Open Party
- kit.ts
- .render

## God Nodes (most connected - your core abstractions)
1. `tt()` - 292 edges
2. `cn()` - 253 edges
3. `tt()` - 202 edges
4. `routes` - 172 edges
5. `Value` - 167 edges
6. `Icon()` - 152 edges
7. `c()` - 134 edges
8. `api()` - 134 edges
9. `Button` - 117 edges
10. `Div` - 102 edges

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

## Communities (156 total, 26 thin omitted)

### Community 0 - "worker/agent.ts"
Cohesion: 0.13
Nodes (23): browserExited(), crashed, crashedAt, drain(), ent(), fetch(), freeDisplay(), json() (+15 more)

### Community 1 - "Side"
Cohesion: 0.07
Nodes (13): host(), Known, label(), Line, marked(), Pending, Saved, Side (+5 more)

### Community 2 - "Plan, rol ve kullanıcı ayrıntıları: tasarım"
Cohesion: 0.14
Nodes (13): before(), 1. Plan kataloğu, 2. Planın kimde olduğu: tek geçmiş tablosu, 3. Kullanım ölçümü ve sınırlar, 4. Site çalışanı rolleri, 5. Oda rolleri, 6. Yönetim panelinde kullanıcı sayfası, 7. Geçiş yolu (+5 more)

### Community 3 - "cards.rs"
Cohesion: 0.03
Nodes (43): high(), HIGH, OURS, InputEvent, Blur, Change, Escape, Submit (+35 more)

### Community 4 - "stream.py"
Cohesion: 0.07
Nodes (37): add_peer(), make_offer(), done(), go(), on_state(), clip_get(), clip_set(), emit() (+29 more)

### Community 5 - "hub.ts"
Cohesion: 0.06
Nodes (64): logAdmin(), getUser(), WHERE_TTL, beginStream(), bin(), byId, byPeer, byRoom (+56 more)

### Community 6 - "tf"
Cohesion: 0.07
Nodes (33): bar(), activity(), add(), call(), dot(), drop_(), ping(), tf() (+25 more)

### Community 7 - "c"
Cohesion: 0.03
Nodes (74): badge(), BADGES, alarm(), AMBER, area(), Assets, base(), BG (+66 more)

### Community 8 - "turn.ts"
Cohesion: 0.11
Nodes (32): mailCfg, sql, Stored, k(), MARK, open(), seal(), onForget() (+24 more)

### Community 9 - "schema.ts"
Cohesion: 0.06
Nodes (32): account, adminLog, billingEvents, browserSessions, codec, desktopDevices, expenses, friendships (+24 more)

### Community 10 - "tunnel.rs"
Cohesion: 0.05
Nodes (30): Lent, carry(), CHUNK, CLOSE, CREDIT, DATA, dial(), DOWN (+22 more)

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

### Community 20 - "api"
Cohesion: 0.08
Nodes (39): PolarLogo(), AutoHeight(), reportRoom(), api(), Card, B, can(), Ev (+31 more)

### Community 21 - "sessions.ts"
Cohesion: 0.07
Nodes (75): openReview(), startOrJoin(), ownerLimits(), settingsOf(), snapQ(), roomOpened(), effective(), endLocked() (+67 more)

### Community 22 - "src/push.ts"
Cohesion: 0.08
Nodes (40): mailAdmin(), mailReady(), verifyRequired(), AHEAD, Answer, answerNight(), ANSWERS, dropNight() (+32 more)

### Community 23 - "scripts/setup.ts"
Cohesion: 0.14
Nodes (37): ALL, Answers, codeWorks(), commandOf(), dbOf(), dbProblem(), domainOf(), importOf() (+29 more)

### Community 24 - "src/billing.ts"
Cohesion: 0.06
Nodes (73): addCardUrl(), Addr, adminBilling(), asCustomer(), billingDetails(), billingEnabled(), BillingError, billingOf() (+65 more)

### Community 25 - "mail.ts"
Cohesion: 0.05
Nodes (52): env, eachLang(), langParts(), msg(), pickLang(), esc(), Field, fill() (+44 more)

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
Cohesion: 0.15
Nodes (20): Cfg, clampCfg(), close(), ctls, fetch(), json(), launch(), machine() (+12 more)

### Community 31 - "routes"
Cohesion: 0.08
Nodes (62): addMember(), hasRole(), like(), listRooms(), listUsers(), overview(), readLog(), reviewable() (+54 more)

### Community 32 - "opscreen.c"
Cohesion: 0.06
Nodes (32): area_add(), create(), drain(), draw_pointer(), encode(), finalize(), follow_pointer(), get_caps() (+24 more)

### Community 33 - "Demo.astro"
Cohesion: 0.06
Nodes (38): Props, chat, crew, Props, [queue, polls, breaks, point], stops, votes, doors (+30 more)

### Community 34 - "Room.tsx"
Cohesion: 0.03
Nodes (184): AskHost(), AddFriend(), FriendsButton, FriendsRail(), List(), ReportHost(), Drawer(), DrawerContent() (+176 more)

### Community 35 - "Night.tsx"
Cohesion: 0.15
Nodes (29): Answer, ANSWERS, clock(), dayMonth(), dayName(), daysTo(), local(), midnight() (+21 more)

### Community 36 - "roles.ts"
Cohesion: 0.05
Nodes (49): body, [email, kind = 'active'], end, ev, sig, Access, Member, memberCount() (+41 more)

### Community 37 - ".render"
Cohesion: 0.08
Nodes (26): col(), logo(), Bad, agree_box(), Auth, entry(), frame(), legal() (+18 more)

### Community 38 - "Subscription.tsx"
Cohesion: 0.06
Nodes (82): ask(), CreateRoom(), EASE, Fade(), lastPath, Swap(), useLocks(), Select() (+74 more)

### Community 39 - "desktop.ts"
Cohesion: 0.12
Nodes (29): roomAccess(), addDevice(), approveLink(), collectToken(), desktopRooms(), Device, deviceOf(), devicesOf() (+21 more)

### Community 40 - "Open Party — Mimari"
Cohesion: 0.17
Nodes (9): Akış, Bilinçli sınırlar (dürüst notlar), Durum (Redis), Open Party — Mimari, Panelden güncelleme, Referans repodan alınanlar (voilabs/encriva-search, AGPL-3.0), Servisler, TURN şifresi (+1 more)

### Community 41 - "cn"
Cohesion: 0.05
Nodes (77): btn(), Locks, Avatar(), AvatarBadge(), AvatarFallback(), AvatarGroup(), AvatarGroupCount(), AvatarImage() (+69 more)

### Community 42 - "Legal.astro"
Cohesion: 0.09
Nodes (23): Props, rows, DATA, Props, operator, signIns(), All, Cat (+15 more)

### Community 43 - ".render"
Cohesion: 0.16
Nodes (6): premium(), Create, foot(), open(), Regions, tone()

### Community 44 - "storage.ts"
Cohesion: 0.03
Nodes (80): better-auth, typescript, name, private, type, auth, AuthUser, LOGGED (+72 more)

### Community 45 - "tt"
Cohesion: 0.08
Nodes (43): loc(), tt(), dim(), Div, group(), head(), mark(), meter() (+35 more)

### Community 46 - "radix.tsx"
Cohesion: 0.07
Nodes (37): ContextMenu(), ContextMenuContent(), ContextMenuItem(), ContextMenuLabel(), ContextMenuRadioItem(), ContextMenuSeparator(), ContextMenuShortcut(), ContextMenuSubContent() (+29 more)

### Community 47 - "relay.ts"
Cohesion: 0.14
Nodes (12): DOWN, letGo(), PORTS, Relay, socksTarget(), startRelay(), Stream, TAKEN_BACK (+4 more)

### Community 48 - "room/settings.rs"
Cohesion: 0.09
Nodes (19): could_be_better(), fps(), hours(), limitless(), mine(), NOLIMIT, opts(), quality() (+11 more)

### Community 49 - "i18n/index.ts"
Cohesion: 0.13
Nodes (18): LangInput(), toMap(), useLangs(), BASE, dict, fetchDict(), joinLangs(), keep() (+10 more)

### Community 50 - "App"
Cohesion: 0.15
Nodes (18): busy(), close(), feature(), go(), in_window(), invited(), open_link(), quit() (+10 more)

### Community 51 - "Call"
Cohesion: 0.09
Nodes (19): Call, In, Cam, Do, Key, Mic, Shot, Sound (+11 more)

### Community 52 - "routes.ts"
Cohesion: 0.07
Nodes (49): canSeeRevenue(), metrics(), addExpense(), CATEGORIES, clean(), costIn(), deleteExpense(), EVERY (+41 more)

### Community 53 - "Trackpad"
Cohesion: 0.14
Nodes (11): clamp(), DBL_MS, DBL_PX, HOLD_MS, LONG_MS, Phase, Send, SENS (+3 more)

### Community 54 - "tray.rs"
Cohesion: 0.05
Nodes (25): Ask, Quit, Show, Stop, bring_up(), end_other(), hear_quit(), keep_room() (+17 more)

### Community 55 - "chat.rs"
Cohesion: 0.11
Nodes (11): Draft, feed(), first_link(), hue(), jpeg(), large_pictures_are_made_smaller(), links(), links_end_where_they_should() (+3 more)

### Community 56 - "rooms.ts"
Cohesion: 0.06
Nodes (43): chat, clock, COLORS, door, drive, film, how, out (+35 more)

### Community 57 - "Voice"
Cohesion: 0.08
Nodes (12): RoomClient, warmRtc(), CAM, Conn, DEFAULTS, Meter, share(), Voice (+4 more)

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

### Community 65 - "audio.rs"
Cohesion: 0.06
Nodes (15): device(), Inner, named(), open(), quiet(), RATE, run(), soft() (+7 more)

### Community 66 - "lend.rs"
Cohesion: 0.18
Nodes (7): Consent, Lend, row_for(), startup(), toggle(), toggle_line(), why()

### Community 67 - "Astro Starter Kit: Minimal"
Cohesion: 0.40
Nodes (4): Astro Starter Kit: Minimal, 🧞 Commands, 🚀 Project Structure, 👀 Want to learn more?

### Community 68 - "site/tsconfig.json"
Cohesion: 0.40
Nodes (4): exclude, extends, include, astro/tsconfigs/strict

### Community 69 - "tt"
Cohesion: 0.09
Nodes (22): data(), ago(), code_list(), Codes, device(), here(), Kept, mono() (+14 more)

### Community 70 - "engine.rs"
Cohesion: 0.19
Nodes (10): Cmd, Lend, Stop, Event, Lend, Traffic, lend(), run() (+2 more)

### Community 71 - "Shell"
Cohesion: 0.18
Nodes (13): Dialog, gone(), inside(), leave_room(), lender(), Pop, refresh_billing(), Shell (+5 more)

### Community 72 - "camera.rs"
Cohesion: 0.04
Nodes (31): a_face_survives_the_trip(), begin(), Camera, cameras(), Drawn, Encoder, Eyes, Drawn (+23 more)

### Community 73 - "Input"
Cohesion: 0.05
Nodes (6): Input, Picture, joins(), keys(), Lines, shape()

### Community 74 - "client.rs"
Cohesion: 0.06
Nodes (34): Codec, H264, Vp8, now_us(), Count, End, Again, Closed (+26 more)

### Community 75 - "Side"
Cohesion: 0.11
Nodes (26): drawer(), hover_card(), Inside, Items, View, Look, Bare, Menu (+18 more)

### Community 76 - "public/install.sh"
Cohesion: 0.11
Nodes (54): after(), agent(), api_code(), ask(), ask_api(), backup(), can_ask(), can_remote() (+46 more)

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
Cohesion: 0.05
Nodes (37): headless(), main(), APP_ID, At, Asking, Done, Failed, Working (+29 more)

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
Cohesion: 0.11
Nodes (15): bgra(), critter(), CRITTERS, decode(), DRAWN, KEEP, limits(), makes_pictures_smaller_and_turns_colours() (+7 more)

### Community 86 - "net.rs"
Cohesion: 0.07
Nodes (24): api_url(), bg(), bg_drop(), Body, File, Json, None, enc() (+16 more)

### Community 88 - "LineChart"
Cohesion: 0.20
Nodes (16): BarChart(), change(), compact(), dayName(), Days(), Delta(), Grid(), LineChart() (+8 more)

### Community 89 - "Auth.tsx"
Cohesion: 0.03
Nodes (117): nextConfig, AdminLayout(), AppLayout(), ShellLayout(), OLD, Page(), Page(), Page() (+109 more)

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
Nodes (227): LanguagesPage(), MailPage(), NotificationsPage(), SitePage(), confirmAsk(), Req, waiting, Table() (+219 more)

### Community 97 - "Room"
Cohesion: 0.08
Nodes (3): Float, Ping, Room

### Community 98 - "install.sh"
Cohesion: 0.11
Nodes (54): after(), agent(), api_code(), ask(), ask_api(), backup(), can_ask(), can_remote() (+46 more)

### Community 99 - "friends.rs"
Cohesion: 0.21
Nodes (13): added(), Adder, adder(), Card, card(), card_hover(), card_in(), Drawer (+5 more)

### Community 100 - "Do"
Cohesion: 0.22
Nodes (9): Do, Cam, Close, Join, Leave, Mic, Msg, Prefs (+1 more)

### Community 101 - "time.rs"
Cohesion: 0.05
Nodes (41): choose(), EN, english(), fill(), find(), first(), keep_languages(), keep_words() (+33 more)

### Community 102 - "linux_macos/mod.rs"
Cohesion: 0.09
Nodes (12): get_fd(), get_path(), list_fd(), list_path(), remove_fd(), remove_path(), set_fd(), set_path() (+4 more)

### Community 103 - "scripts/i18n.ts"
Cohesion: 0.17
Nodes (12): CALL, collect(), files(), keyQuote(), loose, NOT_KEYS, P(), quote() (+4 more)

### Community 104 - "Room"
Cohesion: 0.14
Nodes (3): dom(), number(), Room

### Community 105 - "tell.rs"
Cohesion: 0.11
Nodes (17): me_id(), allowed(), first(), forget(), hears_what_changed(), HOUR, ID, key() (+9 more)

### Community 106 - "cards.rs"
Cohesion: 0.05
Nodes (27): Count, PATIENCE, disc(), DISC, draw_disc(), ease(), last_angle(), Spin (+19 more)

### Community 107 - "shell.rs"
Cohesion: 0.18
Nodes (8): Ask, call(), Data, oops(), room(), room_id(), toast(), Ui

### Community 109 - "sounds.rs"
Cohesion: 0.14
Nodes (13): draw(), every_sound_is_heard(), name(), play(), RATE, Sheet, SOUNDS, TAU (+5 more)

### Community 110 - "Light"
Cohesion: 0.23
Nodes (3): inside(), Lens, Light

### Community 111 - "mic.rs"
Cohesion: 0.11
Nodes (11): any_rate_becomes_48k(), Bit, Far, Gone, Near, echo_goes(), Mic, run() (+3 more)

### Community 112 - "locales.ts"
Cohesion: 0.21
Nodes (12): API(), inLanguage(), ask(), BUILT_IN, Known, Language, locales(), pick() (+4 more)

### Community 113 - "SharedString"
Cohesion: 0.16
Nodes (9): ask(), ask_as(), confirm(), dialog(), dialog_then(), Item, Toast, toast_as() (+1 more)

### Community 114 - ".render"
Cohesion: 0.14
Nodes (9): Invite, INKY, PAPER, Plan, plan(), quick(), save_file(), save_file_as() (+1 more)

### Community 115 - "picker.rs"
Cohesion: 0.08
Nodes (21): ALL, by_id(), BY_ID, CATS, Em, head(), is_emoji(), Line (+13 more)

### Community 117 - "lib.rs"
Cohesion: 0.16
Nodes (6): File, FileExt, get(), list(), remove(), set()

### Community 118 - "Storage.tsx"
Cohesion: 0.17
Nodes (10): LegalPage(), StoragePage(), SiteSettings(), Legal, Driver, DRIVERS, PRESETS, S (+2 more)

### Community 119 - "turncheck.ts"
Cohesion: 0.24
Nodes (8): attr(), checkTurn(), connect(), message(), parse(), TurnState, Wire, RFC-8489

### Community 120 - "eslint.config.mjs"
Cohesion: 0.50
Nodes (3): eslintConfig, eslint, eslint-config-next

### Community 121 - ".render"
Cohesion: 0.22
Nodes (4): balanced(), columns(), Home, LendCard

### Community 123 - "Value"
Cohesion: 0.10
Nodes (12): enter_label(), sorted(), Value, ALL, file(), folder(), get(), num() (+4 more)

### Community 124 - "Open Party — Güven modeli ve gizlilik sınırları"
Cohesion: 0.18
Nodes (11): 1. Trafik nereden geçer, 2. Sunucu işletmecisi neyi görebilir, 3. Ne saklanır, ne saklanmaz, 4. Ağ korumaları, 5. İzolasyon sınırları, 6. İşletmeci kontrol listesi, 7. Güvenlik açığı bildirimi, Geçici (Redis, bellekte) (+3 more)

### Community 126 - ".render"
Cohesion: 0.07
Nodes (14): b2(), Full, go(), Line, mark(), More, Reactions, Resize (+6 more)

### Community 127 - "path"
Cohesion: 0.32
Nodes (3): about(), main(), quoted()

### Community 128 - "Tone"
Cohesion: 0.33
Nodes (6): Tone, Bad, Brand, Good, Plain, Warn

### Community 130 - "devDependencies"
Cohesion: 0.40
Nodes (5): devDependencies, drizzle-kit, @types/bun, @types/nodemailer, typescript

### Community 131 - "scripts"
Cohesion: 0.40
Nodes (5): scripts, db:generate, dev, start, typecheck

### Community 132 - "Route"
Cohesion: 0.17
Nodes (12): name_of(), after(), Route, Discover, Home, Login, Offline, Opening (+4 more)

### Community 133 - "voice.rs"
Cohesion: 0.07
Nodes (11): chance(), Conn, KEY, Line, local(), Phase, Joining, Off (+3 more)

### Community 134 - "app_icon.ts"
Cohesion: 0.33
Nodes (5): head, paths, png(), sizes, svg()

### Community 136 - "macos.rs"
Cohesion: 0.38
Nodes (9): fgetxattr(), flistxattr(), fremovexattr(), fsetxattr(), lgetxattr(), llistxattr(), lremovexattr(), lsetxattr() (+1 more)

### Community 137 - "dependencies"
Cohesion: 0.22
Nodes (9): dependencies, better-auth, drizzle-orm, elysia, ioredis, nodemailer, postgres, @vercel/blob (+1 more)

### Community 139 - "linux.rs"
Cohesion: 0.46
Nodes (8): fgetxattr(), flistxattr(), fremovexattr(), fsetxattr(), lgetxattr(), llistxattr(), lremovexattr(), lsetxattr()

### Community 140 - "unsupported.rs"
Cohesion: 0.21
Nodes (6): get_fd(), list_fd(), list_path(), remove_fd(), set_fd(), XAttrs

### Community 142 - "LangMenu.astro"
Cohesion: 0.29
Nodes (6): all, here, now, Props, flagOf(), country-flag-icons

### Community 143 - "session.ts"
Cohesion: 0.19
Nodes (10): metadata, RootLayout(), viewport, env, publicConfig, trim(), getSession, Session (+2 more)

### Community 146 - "mouse.rs"
Cohesion: 0.21
Nodes (5): at(), CAN, Lock, put(), Hands

### Community 151 - "server.mjs"
Cohesion: 0.21
Nodes (11): keyOf(), nameOf(), partsOf(), dir, dokployAt(), files, MOVED, ORIGIN (+3 more)

### Community 156 - "Open Party"
Cohesion: 0.22
Nodes (9): Desktop app, Development, How it fits together, License, Looking after it, Open Party, Run it yourself, Settings (+1 more)

### Community 159 - "kit.ts"
Cohesion: 0.29
Nodes (6): block, main, pill, press, tile, white

## Knowledge Gaps
- **173 isolated node(s):** `openparty-desktop`, `Lend`, `Stop`, `Lend`, `Traffic` (+168 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1547 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **26 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Value` connect `Value` to `Side`, `cards.rs`, `voice.rs`, `tf`, `rtc.rs`, `update.rs`, `.render`, `.render`, `tt`, `room/settings.rs`, `Call`, `chat.rs`, `audio.rs`, `tt`, `Shell`, `client.rs`, `net.rs`, `Room`, `friends.rs`, `Do`, `time.rs`, `tell.rs`, `cards.rs`, `shell.rs`, `.render`, `picker.rs`, `CallSet`, `.render`, `.render`?**
  _High betweenness centrality (0.044) - this node is a cross-community bridge._
- **Are the 199 inferred relationships involving `tt()` (e.g. with `name_of()` and `fps()`) actually correct?**
  _`tt()` has 199 INFERRED edges - model-reasoned connections that need verification._
- **What connects `openparty-desktop`, `Lend`, `Stop` to the rest of the system?**
  _173 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `worker/agent.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.13105413105413105 - nodes in this community are weakly interconnected._
- **Why does `tf()` connect `tf` to `Side`, `cards.rs`, `c`, `update.rs`, `.render`, `.render`, `tt`, `room/settings.rs`, `chat.rs`, `lend.rs`, `tt`, `setup.rs`, `net.rs`, `Room`, `friends.rs`, `time.rs`, `tell.rs`, `cards.rs`, `.render`, `picker.rs`, `CallSet`, `.render`, `.render`?**
  _High betweenness centrality (0.019) - this node is a cross-community bridge._
- **Should `Side` be split into smaller, more focused modules?**
  _Cohesion score 0.06941323345817728 - nodes in this community are weakly interconnected._
- **Why does `tt()` connect `tt` to `Side`, `cards.rs`, `Route`, `tf`, `c`, `update.rs`, `.render`, `.render`, `room/settings.rs`, `chat.rs`, `lend.rs`, `tt`, `Shell`, `net.rs`, `Room`, `friends.rs`, `time.rs`, `Room`, `tell.rs`, `sounds.rs`, `.render`, `picker.rs`, `CallSet`, `.render`, `back`, `Value`, `.render`?**
  _High betweenness centrality (0.014) - this node is a cross-community bridge._