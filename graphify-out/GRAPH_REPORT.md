# Graph Report - open-watch  (2026-12-27)

## Corpus Check
- 411 files · ~474,131 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 55 file(s) not represented in the graph (top: (none) 19, .ico 10, .ttf 7)

## Summary
- 5135 nodes · 16437 edges · 148 communities (124 shown, 24 thin omitted)
- Extraction: 93% EXTRACTED · 7% INFERRED · 0% AMBIGUOUS · INFERRED: 1143 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `f39a457b`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- worker/agent.ts
- Side
- Plan, rol ve kullanıcı ayrıntıları: tasarım
- cards.rs
- stream.py
- hub.ts
- c
- c
- mail.ts
- schema.ts
- tunnel.rs
- compilerOptions
- rtc.rs
- scripts
- smoke.ts
- web/package.json
- manifest.json
- newtab.js
- Roles.tsx
- sessions.ts
- video.rs
- scripts/setup.ts
- src/billing.ts
- src/push.ts
- Base.astro
- update.rs
- pricing.astro
- compilerOptions
- streamer/agent.ts
- Roles.tsx
- .more_items
- Demo.astro
- Room.tsx
- Input
- roles.ts
- .render
- Subscription.tsx
- db/index.ts
- Open Party — Mimari
- room/Profile.tsx
- Legal.astro
- tt
- storage.ts
- c
- radix.tsx
- relay.ts
- room/settings.rs
- tf
- .render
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
- cn
- lib/push.ts
- camera.rs
- Input
- client.rs
- instant
- public/install.sh
- dependencies
- Eklenebilecekler
- Decoder
- main.rs
- openparty-desktop
- Birds.astro
- make.tsx
- server.mjs
- .render
- net.rs
- build.sh
- Tray
- Auth.tsx
- devDependencies
- Motion.tsx
- scripts
- i18n/index.ts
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
- .lens_view
- shell.rs
- sounds.rs
- Full
- pics.rs
- locales.ts
- Win
- .render
- picker.rs
- .face
- lib.rs
- V
- error.rs
- wide
- Value
- Ask
- prefs.rs
- Open Party — Güven modeli ve gizlilik sınırları
- T
- .render
- build.rs
- Tone
- check-pages.ts
- room/bar.rs
- Hands
- voice.rs
- app_icon.ts
- macos.rs
- dependencies
- linux.rs
- unsupported.rs
- proxy.ts
- LangMenu.astro
- session.ts
- eslint.config.mjs
- pack.sh
- sys/mod.rs
- xattr
- devDependencies
- scripts

## God Nodes (most connected - your core abstractions)
1. `tt()` - 280 edges
2. `cn()` - 247 edges
3. `tt()` - 200 edges
4. `Value` - 167 edges
5. `routes` - 162 edges
6. `Icon()` - 143 edges
7. `c()` - 133 edges
8. `api()` - 129 edges
9. `Button` - 109 edges
10. `Div` - 102 edges

## Surprising Connections (you probably didn't know these)
- `Looking after it` --references--> `restart()`  [INFERRED]
  README.md → apps/streamer/agent.ts
- `2. Planın kimde olduğu: tek geçmiş tablosu` --references--> `polar()`  [INFERRED]
  docs/design/plan-rol-sistemi.md → apps/server/src/billing.ts
- `2. Planın kimde olduğu: tek geçmiş tablosu` --references--> `source()`  [INFERRED]
  docs/design/plan-rol-sistemi.md → apps/web/src/views/admin/Billing.tsx
- `4. Site çalışanı rolleri` --references--> `before()`  [INFERRED]
  docs/design/plan-rol-sistemi.md → apps/site/src/scripts/setup.ts
- `Run it yourself` --references--> `full()`  [INFERRED]
  README.md → apps/web/src/i18n/index.ts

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

## Communities (148 total, 24 thin omitted)

### Community 0 - "worker/agent.ts"
Cohesion: 0.12
Nodes (23): browserExited(), crashed, crashedAt, drain(), ent(), fetch(), freeDisplay(), json() (+15 more)

### Community 1 - "Side"
Cohesion: 0.07
Nodes (13): host(), Known, label(), Line, marked(), Pending, Saved, Side (+5 more)

### Community 2 - "Plan, rol ve kullanıcı ayrıntıları: tasarım"
Cohesion: 0.14
Nodes (13): before(), 1. Plan kataloğu, 2. Planın kimde olduğu: tek geçmiş tablosu, 3. Kullanım ölçümü ve sınırlar, 4. Site çalışanı rolleri, 5. Oda rolleri, 6. Yönetim panelinde kullanıcı sayfası, 7. Geçiş yolu (+5 more)

### Community 3 - "cards.rs"
Cohesion: 0.04
Nodes (36): high(), HIGH, OURS, InputEvent, Blur, Change, Escape, Submit (+28 more)

### Community 4 - "stream.py"
Cohesion: 0.06
Nodes (35): add_peer(), make_offer(), done(), go(), on_state(), clip_get(), clip_set(), emit() (+27 more)

### Community 5 - "hub.ts"
Cohesion: 0.06
Nodes (60): beginStream(), bin(), byId, byPeer, byRoom, closeStream(), COLORS, drivers (+52 more)

### Community 6 - "c"
Cohesion: 0.07
Nodes (58): badge(), BADGES, bar(), alarm(), avatar(), base(), birds(), btn() (+50 more)

### Community 7 - "c"
Cohesion: 0.04
Nodes (39): AMBER, area(), Assets, BG, box_of(), BRAND, BRIGHT, Cut (+31 more)

### Community 8 - "mail.ts"
Cohesion: 0.04
Nodes (67): better-auth, typescript, name, private, type, mail(), eachLang(), langParts() (+59 more)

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
Cohesion: 0.15
Nodes (12): browser_specific_settings, gecko, chrome_settings_overrides, homepage, chrome_url_overrides, newtab, description, id (+4 more)

### Community 20 - "Roles.tsx"
Cohesion: 0.05
Nodes (66): AdminLayout(), LegalPage(), SitePage(), StoragePage(), quiet, useRail(), T, tt() (+58 more)

### Community 21 - "sessions.ts"
Cohesion: 0.07
Nodes (70): startOrJoin(), ownerLimits(), snapQ(), roomOpened(), effective(), endLocked(), endSession(), ensureSession() (+62 more)

### Community 22 - "video.rs"
Cohesion: 0.14
Nodes (7): Unit, Ask, Key, Useless, Count, PATIENCE, Video

### Community 23 - "scripts/setup.ts"
Cohesion: 0.14
Nodes (37): ALL, Answers, codeWorks(), commandOf(), dbOf(), dbProblem(), domainOf(), importOf() (+29 more)

### Community 24 - "src/billing.ts"
Cohesion: 0.06
Nodes (75): userDetail(), addCardUrl(), Addr, asCustomer(), billingDetails(), billingEnabled(), BillingError, billingOf() (+67 more)

### Community 25 - "src/push.ts"
Cohesion: 0.08
Nodes (40): mailAdmin(), mailReady(), verifyRequired(), AHEAD, Answer, answerNight(), ANSWERS, dropNight() (+32 more)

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
Cohesion: 0.18
Nodes (16): Cfg, clampCfg(), close(), ctls, fetch(), json(), launch(), message() (+8 more)

### Community 31 - "Roles.tsx"
Cohesion: 0.10
Nodes (52): Fade(), Tip(), Command(), CommandEmpty(), CommandGroup(), CommandInput(), CommandItem(), CommandList() (+44 more)

### Community 32 - ".more_items"
Cohesion: 0.17
Nodes (7): go(), Line, More, Reactions, Resize, Pick, Emoji

### Community 33 - "Demo.astro"
Cohesion: 0.06
Nodes (38): Props, chat, crew, Props, [queue, polls, breaks, point], stops, votes, doors (+30 more)

### Community 34 - "Room.tsx"
Cohesion: 0.04
Nodes (127): Avatar(), Icon(), ScrollArea(), ScrollBar(), pick(), Emoji(), emojify(), graphemes() (+119 more)

### Community 35 - "Input"
Cohesion: 0.09
Nodes (40): ask(), Req, waiting, Birds(), Answer, ANSWERS, clock(), dayMonth() (+32 more)

### Community 36 - "roles.ts"
Cohesion: 0.06
Nodes (72): hasRole(), like(), listRooms(), listUsers(), overview(), readLog(), started, auth (+64 more)

### Community 37 - ".render"
Cohesion: 0.10
Nodes (21): agree_box(), Auth, entry(), frame(), legal(), light(), link(), Mode (+13 more)

### Community 38 - "Subscription.tsx"
Cohesion: 0.06
Nodes (90): CreateRoom(), AutoHeight(), EASE, lastPath, Swap(), Locks, useLocks(), Button (+82 more)

### Community 39 - "db/index.ts"
Cohesion: 0.06
Nodes (42): body, [email, kind = 'active'], end, ev, sig, Access, Member, memberCount() (+34 more)

### Community 40 - "Open Party — Mimari"
Cohesion: 0.10
Nodes (17): full(), Akış, Bilinçli sınırlar (dürüst notlar), Durum (Redis), Open Party — Mimari, Referans repodan alınanlar (voilabs/encriva-search, AGPL-3.0), Servisler, Ölçek (+9 more)

### Community 41 - "room/Profile.tsx"
Cohesion: 0.12
Nodes (35): AddFriend(), FriendsButton, FriendsRail(), List(), Drawer(), DrawerContent(), DrawerDescription(), DrawerFooter() (+27 more)

### Community 42 - "Legal.astro"
Cohesion: 0.09
Nodes (23): Props, rows, DATA, Props, operator, signIns(), All, Cat (+15 more)

### Community 43 - "tt"
Cohesion: 0.24
Nodes (7): tt(), rows_as(), word(), per(), code_list(), device(), mono()

### Community 44 - "storage.ts"
Cohesion: 0.04
Nodes (65): AuthUser, LOGGED, social, AVATARS, DEFAULT_AVATARS, defaultAvatar(), dropAvatar(), localAvatar() (+57 more)

### Community 45 - "c"
Cohesion: 0.10
Nodes (22): loc(), group(), skel(), At, Home, Pay, Plans, Billing (+14 more)

### Community 46 - "radix.tsx"
Cohesion: 0.06
Nodes (43): block, main, pill, press, tile, white, ContextMenu(), ContextMenuContent() (+35 more)

### Community 47 - "relay.ts"
Cohesion: 0.13
Nodes (12): DOWN, letGo(), PORTS, Relay, socksTarget(), startRelay(), Stream, TAKEN_BACK (+4 more)

### Community 48 - "room/settings.rs"
Cohesion: 0.12
Nodes (6): choices(), gave(), Invite, invite(), Page, url()

### Community 49 - "tf"
Cohesion: 0.10
Nodes (18): ping(), css(), emoji(), line(), rise(), wh(), arc(), ask_poll() (+10 more)

### Community 50 - ".render"
Cohesion: 0.21
Nodes (3): Create, Regions, tone()

### Community 51 - "Call"
Cohesion: 0.09
Nodes (19): Call, In, Cam, Do, Key, Mic, Shot, Sound (+11 more)

### Community 52 - "routes.ts"
Cohesion: 0.06
Nodes (76): addMember(), roomAccess(), logAdmin(), reviewable(), roomReview(), getUser(), addDevice(), approveLink() (+68 more)

### Community 53 - "Trackpad"
Cohesion: 0.14
Nodes (11): clamp(), DBL_MS, DBL_PX, HOLD_MS, LONG_MS, Phase, Send, SENS (+3 more)

### Community 54 - "tray.rs"
Cohesion: 0.09
Nodes (6): keep_room(), kept(), kept_room(), NAME, RUN, TITLE

### Community 55 - "chat.rs"
Cohesion: 0.07
Nodes (19): Draft, first_link(), hue(), jpeg(), large_pictures_are_made_smaller(), links(), links_end_where_they_should(), prepare() (+11 more)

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

### Community 65 - "audio.rs"
Cohesion: 0.05
Nodes (22): device(), Inner, named(), open(), quiet(), RATE, run(), soft() (+14 more)

### Community 66 - "lend.rs"
Cohesion: 0.10
Nodes (17): Cmd, Lend, Stop, Event, Lend, Traffic, lend(), run() (+9 more)

### Community 67 - "Astro Starter Kit: Minimal"
Cohesion: 0.40
Nodes (4): Astro Starter Kit: Minimal, 🧞 Commands, 🚀 Project Structure, 👀 Want to learn more?

### Community 68 - "site/tsconfig.json"
Cohesion: 0.40
Nodes (4): exclude, extends, include, astro/tsconfigs/strict

### Community 69 - "tt"
Cohesion: 0.08
Nodes (20): Bad, AT, Codes, here(), Kept, page(), picture(), Preferences (+12 more)

### Community 70 - "cn"
Cohesion: 0.05
Nodes (80): AskHost(), ReportHost(), Avatar(), AvatarBadge(), AvatarFallback(), AvatarGroup(), AvatarGroupCount(), AvatarImage() (+72 more)

### Community 71 - "lib/push.ts"
Cohesion: 0.33
Nodes (13): Can, canPush(), existing(), lang(), pushOff(), pushOn(), pushState(), pushWants() (+5 more)

### Community 72 - "camera.rs"
Cohesion: 0.04
Nodes (30): a_face_survives_the_trip(), begin(), Camera, cameras(), Drawn, Encoder, Eyes, Drawn (+22 more)

### Community 73 - "Input"
Cohesion: 0.05
Nodes (6): Input, Picture, joins(), keys(), Lines, shape()

### Community 74 - "client.rs"
Cohesion: 0.06
Nodes (34): Codec, H264, Vp8, now_us(), Count, End, Again, Closed (+26 more)

### Community 76 - "public/install.sh"
Cohesion: 0.16
Nodes (36): after(), ask(), backup(), can_ask(), dc(), die(), dl(), fetch() (+28 more)

### Community 77 - "dependencies"
Cohesion: 0.05
Nodes (38): dependencies, better-auth, class-variance-authority, clsx, cmdk, cn, @emoji-mart/data, @fontsource-variable/dm-sans (+30 more)

### Community 78 - "Eklenebilecekler"
Cohesion: 0.40
Nodes (4): Bilerek yapılmayacaklar, Eklenebilecekler, Sıradakiler, Yapılanlar

### Community 79 - "Decoder"
Cohesion: 0.16
Nodes (3): a_tone_survives_the_trip(), Decoder, Encoder

### Community 82 - "Birds.astro"
Cohesion: 0.53
Nodes (4): Props, BIRD_LEFT, BIRD_RIGHT, WORDMARK

### Community 83 - "make.tsx"
Cohesion: 0.15
Nodes (6): files(), names, out, phs, src, web

### Community 84 - "server.mjs"
Cohesion: 0.12
Nodes (23): ALL, composeFor(), file(), keyOf(), nameOf(), namesOf(), near, PARTS (+15 more)

### Community 86 - "net.rs"
Cohesion: 0.07
Nodes (24): api_url(), bg(), bg_drop(), Body, File, Json, None, enc() (+16 more)

### Community 88 - "Tray"
Cohesion: 0.22
Nodes (3): picture(), the_icon_draws(), Tray

### Community 89 - "Auth.tsx"
Cohesion: 0.04
Nodes (84): nextConfig, AppLayout(), ShellLayout(), OLD, Page(), Page(), Page(), AppShell (+76 more)

### Community 90 - "devDependencies"
Cohesion: 0.22
Nodes (9): devDependencies, eslint, eslint-config-next, tailwindcss, @tailwindcss/turbopack, @types/node, @types/react, @types/react-dom (+1 more)

### Community 91 - "Motion.tsx"
Cohesion: 0.36
Nodes (5): Template(), Template(), Template(), navIndex(), PageSlide()

### Community 93 - "scripts"
Cohesion: 0.40
Nodes (5): scripts, build, dev, lint, start

### Community 94 - "i18n/index.ts"
Cohesion: 0.12
Nodes (23): MailPage(), LangInput(), toMap(), useLangs(), BASE, dict, fetchDict(), joinLangs() (+15 more)

### Community 95 - "api"
Cohesion: 0.04
Nodes (165): LanguagesPage(), NotificationsPage(), confirmAsk(), PolarLogo(), Table(), TableSkeleton(), Td(), Tr() (+157 more)

### Community 97 - "Room"
Cohesion: 0.08
Nodes (3): Float, Ping, Room

### Community 98 - "install.sh"
Cohesion: 0.16
Nodes (36): after(), ask(), backup(), can_ask(), dc(), die(), dl(), fetch() (+28 more)

### Community 99 - "friends.rs"
Cohesion: 0.15
Nodes (19): activity(), add(), added(), Adder, adder(), call(), Card, card() (+11 more)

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
Cohesion: 0.12
Nodes (5): dom(), number(), picture(), Room, Small

### Community 105 - "tell.rs"
Cohesion: 0.07
Nodes (29): name_of(), me_id(), Route, Discover, Home, Invite, Login, Offline (+21 more)

### Community 106 - ".lens_view"
Cohesion: 0.28
Nodes (3): inside(), Lens, Light

### Community 107 - "shell.rs"
Cohesion: 0.05
Nodes (73): net(), after(), Ask, ask(), ask_as(), busy(), call(), close() (+65 more)

### Community 109 - "sounds.rs"
Cohesion: 0.14
Nodes (13): draw(), every_sound_is_heard(), name(), play(), RATE, Sheet, SOUNDS, TAU (+5 more)

### Community 111 - "pics.rs"
Cohesion: 0.11
Nodes (15): bgra(), critter(), CRITTERS, decode(), DRAWN, KEEP, limits(), makes_pictures_smaller_and_turns_colours() (+7 more)

### Community 112 - "locales.ts"
Cohesion: 0.21
Nodes (12): API(), inLanguage(), ask(), BUILT_IN, Known, Language, locales(), pick() (+4 more)

### Community 114 - ".render"
Cohesion: 0.18
Nodes (6): Plan, plan(), quick(), save_file(), save_file_as(), Ticket

### Community 115 - "picker.rs"
Cohesion: 0.09
Nodes (15): at(), CAN, Lock, put(), Line, Cells, Head, Media (+7 more)

### Community 116 - ".face"
Cohesion: 0.21
Nodes (3): CallSet, Room, spring()

### Community 117 - "lib.rs"
Cohesion: 0.16
Nodes (6): File, FileExt, get(), list(), remove(), set()

### Community 118 - "V"
Cohesion: 0.29
Nodes (7): V, Brand, Danger, Ghost, Outline, Primary, Soft

### Community 120 - "wide"
Cohesion: 0.40
Nodes (6): light_taskbar(), only_copy(), runs(), start_with_computer(), starts_with_computer(), wide()

### Community 121 - "Value"
Cohesion: 0.07
Nodes (29): could_be_better(), fps(), hours(), limitless(), mine(), NOLIMIT, opts(), quality() (+21 more)

### Community 122 - "Ask"
Cohesion: 0.50
Nodes (4): Ask, Quit, Show, Stop

### Community 123 - "prefs.rs"
Cohesion: 0.27
Nodes (7): ALL, file(), folder(), get(), num(), on(), set()

### Community 124 - "Open Party — Güven modeli ve gizlilik sınırları"
Cohesion: 0.18
Nodes (11): 1. Trafik nereden geçer, 2. Sunucu işletmecisi neyi görebilir, 3. Ne saklanır, ne saklanmaz, 4. Ağ korumaları, 5. İzolasyon sınırları, 6. İşletmeci kontrol listesi, 7. Güvenlik açığı bildirimi, Geçici (Redis, bellekte) (+3 more)

### Community 126 - ".render"
Cohesion: 0.12
Nodes (6): b2(), mark(), Room, spot(), vol_icon(), reason()

### Community 127 - "build.rs"
Cohesion: 0.32
Nodes (3): about(), main(), quoted()

### Community 128 - "Tone"
Cohesion: 0.33
Nodes (6): Tone, Bad, Brand, Good, Plain, Warn

### Community 130 - "room/bar.rs"
Cohesion: 0.04
Nodes (32): DEEP, slider(), GREEN3, GREEN4, GREEN5, ROSE3, ROSE5, disc() (+24 more)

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

### Community 146 - "eslint.config.mjs"
Cohesion: 0.50
Nodes (3): eslintConfig, eslint, eslint-config-next

### Community 150 - "devDependencies"
Cohesion: 0.40
Nodes (5): devDependencies, drizzle-kit, @types/bun, @types/nodemailer, typescript

### Community 151 - "scripts"
Cohesion: 0.40
Nodes (5): scripts, db:generate, dev, start, typecheck

## Knowledge Gaps
- **167 isolated node(s):** `openparty-desktop`, `Lend`, `Stop`, `Lend`, `Traffic` (+162 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1473 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **24 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Value` connect `Value` to `Side`, `room/bar.rs`, `cards.rs`, `voice.rs`, `c`, `rtc.rs`, `video.rs`, `update.rs`, `.more_items`, `.render`, `c`, `room/settings.rs`, `.render`, `Call`, `chat.rs`, `tt`, `client.rs`, `.render`, `net.rs`, `Room`, `friends.rs`, `Do`, `time.rs`, `tell.rs`, `shell.rs`, `Full`, `.render`, `picker.rs`, `.face`, `prefs.rs`, `.render`?**
  _High betweenness centrality (0.063) - this node is a cross-community bridge._
- **Are the 197 inferred relationships involving `tt()` (e.g. with `name_of()` and `fps()`) actually correct?**
  _`tt()` has 197 INFERRED edges - model-reasoned connections that need verification._
- **What connects `openparty-desktop`, `Lend`, `Stop` to the rest of the system?**
  _167 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `worker/agent.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.12433862433862433 - nodes in this community are weakly interconnected._
- **Why does `tf()` connect `Value` to `Side`, `room/bar.rs`, `cards.rs`, `c`, `update.rs`, `.more_items`, `.render`, `tt`, `c`, `room/settings.rs`, `tf`, `.render`, `chat.rs`, `lend.rs`, `tt`, `net.rs`, `Room`, `friends.rs`, `time.rs`, `tell.rs`, `.render`, `.face`, `.render`?**
  _High betweenness centrality (0.023) - this node is a cross-community bridge._
- **Should `Side` be split into smaller, more focused modules?**
  _Cohesion score 0.06813186813186813 - nodes in this community are weakly interconnected._
- **Why does `dependencies` connect `dependencies` to `web/package.json`?**
  _High betweenness centrality (0.017) - this node is a cross-community bridge._