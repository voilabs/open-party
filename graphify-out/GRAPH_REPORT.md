# Graph Report - open-watch  (2026-12-28)

## Corpus Check
- 419 files · ~489,151 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 56 file(s) not represented in the graph (top: (none) 19, .ico 10, .ttf 7)

## Summary
- 5288 nodes · 16903 edges · 158 communities (129 shown, 29 thin omitted)
- Extraction: 93% EXTRACTED · 7% INFERRED · 0% AMBIGUOUS · INFERRED: 1143 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `95d82ce7`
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
- src/push.ts
- schema.ts
- tunnel.rs
- compilerOptions
- rtc.rs
- scripts
- smoke.ts
- web/package.json
- manifest.json
- newtab.js
- tt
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
- admin.ts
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
- lit
- storage.ts
- Billing
- radix.tsx
- relay.ts
- room/settings.rs
- i18n/index.ts
- shell.rs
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
- main.rs
- openparty-desktop
- Birds.astro
- make.tsx
- server.mjs
- .render
- go
- build.sh
- src/index.ts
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
- stage.rs
- shell.rs
- sounds.rs
- .message
- mic.rs
- locales.ts
- SharedString
- .render
- picker.rs
- CallSet
- lib.rs
- notify.ts
- Net
- eslint.config.mjs
- .render
- Languages.tsx
- prefs.rs
- Open Party — Güven modeli ve gizlilik sınırları
- T
- .render
- util.rs
- .composer
- check-pages.ts
- Do
- net.rs
- Route
- voice.rs
- app_icon.ts
- macos.rs
- server/package.json
- Frames
- linux.rs
- unsupported.rs
- proxy.ts
- LangMenu.astro
- session.ts
- src/billing.rs
- error.rs
- mouse.rs
- pack.sh
- sys/mod.rs
- xattr
- Tab
- server.mjs
- SharedString
- Open Party
- kit.ts
- .render

## God Nodes (most connected - your core abstractions)
1. `tt()` - 291 edges
2. `cn()` - 253 edges
3. `tt()` - 200 edges
4. `routes` - 170 edges
5. `Value` - 167 edges
6. `Icon()` - 151 edges
7. `api()` - 134 edges
8. `c()` - 133 edges
9. `Button` - 116 edges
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

## Communities (158 total, 29 thin omitted)

### Community 0 - "worker/agent.ts"
Cohesion: 0.12
Nodes (23): browserExited(), crashed, crashedAt, drain(), ent(), fetch(), freeDisplay(), json() (+15 more)

### Community 1 - "Side"
Cohesion: 0.12
Nodes (4): host(), Known, Pending, Side

### Community 2 - "Plan, rol ve kullanıcı ayrıntıları: tasarım"
Cohesion: 0.14
Nodes (13): before(), 1. Plan kataloğu, 2. Planın kimde olduğu: tek geçmiş tablosu, 3. Kullanım ölçümü ve sınırlar, 4. Site çalışanı rolleri, 5. Oda rolleri, 6. Yönetim panelinde kullanıcı sayfası, 7. Geçiş yolu (+5 more)

### Community 3 - "cards.rs"
Cohesion: 0.03
Nodes (47): badge(), BADGES, bar(), high(), HIGH, OURS, turkish(), InputEvent (+39 more)

### Community 4 - "stream.py"
Cohesion: 0.07
Nodes (37): add_peer(), make_offer(), done(), go(), on_state(), clip_get(), clip_set(), emit() (+29 more)

### Community 5 - "hub.ts"
Cohesion: 0.06
Nodes (59): WHERE_TTL, beginStream(), bin(), byId, byPeer, byRoom, closeStream(), COLORS (+51 more)

### Community 6 - "tf"
Cohesion: 0.07
Nodes (31): hours(), ping(), tf(), css(), line(), wh(), arc(), ask_poll() (+23 more)

### Community 7 - "c"
Cohesion: 0.04
Nodes (100): loc(), alarm(), AMBER, Assets, base(), BG, birds(), BRAND (+92 more)

### Community 8 - "src/push.ts"
Cohesion: 0.06
Nodes (48): body, [email, kind = 'active'], end, ev, sig, mailCfg, sql, Stored (+40 more)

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

### Community 20 - "tt"
Cohesion: 0.06
Nodes (52): tt(), Saved, source(), E, Log(), what(), Access, ALL (+44 more)

### Community 21 - "sessions.ts"
Cohesion: 0.09
Nodes (59): openReview(), startOrJoin(), ownerLimits(), settingsOf(), snapQ(), roomOpened(), effective(), endLocked() (+51 more)

### Community 22 - "video.rs"
Cohesion: 0.09
Nodes (11): Decoder, pack(), paint(), Picture, Unit, Ask, Key, Useless (+3 more)

### Community 23 - "scripts/setup.ts"
Cohesion: 0.14
Nodes (37): ALL, Answers, codeWorks(), commandOf(), dbOf(), dbProblem(), domainOf(), importOf() (+29 more)

### Community 24 - "src/billing.ts"
Cohesion: 0.06
Nodes (74): addCardUrl(), Addr, adminBilling(), asCustomer(), billingDetails(), billingEnabled(), BillingError, billingOf() (+66 more)

### Community 25 - "src/push.ts"
Cohesion: 0.08
Nodes (41): esc(), Field, fill(), Format, frame(), K, mailAdmin(), MailError (+33 more)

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
Cohesion: 0.16
Nodes (20): Cfg, clampCfg(), close(), ctls, fetch(), json(), launch(), machine() (+12 more)

### Community 31 - "admin.ts"
Cohesion: 0.06
Nodes (44): Access, Member, memberCount(), Room, hasRole(), like(), listRooms(), listUsers() (+36 more)

### Community 32 - "opscreen.c"
Cohesion: 0.06
Nodes (32): area_add(), create(), drain(), draw_pointer(), encode(), finalize(), follow_pointer(), get_caps() (+24 more)

### Community 33 - "Demo.astro"
Cohesion: 0.06
Nodes (38): Props, chat, crew, Props, [queue, polls, breaks, point], stops, votes, doors (+30 more)

### Community 34 - "Room.tsx"
Cohesion: 0.03
Nodes (134): Avatar(), Button, Checkbox(), Input, useMedia(), percent(), Emoji(), emojify() (+126 more)

### Community 35 - "Night.tsx"
Cohesion: 0.10
Nodes (37): ask(), AskHost(), Req, waiting, Answer, ANSWERS, clock(), dayMonth() (+29 more)

### Community 36 - "roles.ts"
Cohesion: 0.05
Nodes (77): apply(), processEvent(), Reply, searchRoom(), withReplies(), eachLang(), langParts(), pickLang() (+69 more)

### Community 37 - ".render"
Cohesion: 0.10
Nodes (27): tt(), Bad, net(), feed(), word(), agree_box(), Auth, entry() (+19 more)

### Community 38 - "Subscription.tsx"
Cohesion: 0.05
Nodes (83): CreateRoom(), AutoHeight(), EASE, lastPath, Swap(), Locks, useLocks(), PremiumBadge() (+75 more)

### Community 39 - "desktop.ts"
Cohesion: 0.12
Nodes (27): roomAccess(), addDevice(), approveLink(), collectToken(), desktopRooms(), Device, deviceOf(), devicesOf() (+19 more)

### Community 40 - "Open Party — Mimari"
Cohesion: 0.18
Nodes (8): Akış, Bilinçli sınırlar (dürüst notlar), Durum (Redis), Open Party — Mimari, Panelden güncelleme, Referans repodan alınanlar (voilabs/encriva-search, AGPL-3.0), Servisler, Ölçek

### Community 41 - "cn"
Cohesion: 0.04
Nodes (120): AddFriend(), FriendsButton, FriendsRail(), List(), Avatar(), AvatarBadge(), AvatarFallback(), AvatarGroup() (+112 more)

### Community 42 - "Legal.astro"
Cohesion: 0.09
Nodes (23): Props, rows, DATA, Props, operator, signIns(), All, Cat (+15 more)

### Community 43 - "lit"
Cohesion: 0.08
Nodes (14): area(), box_of(), choices(), Cut, cut(), field(), fonts(), lit() (+6 more)

### Community 44 - "storage.ts"
Cohesion: 0.09
Nodes (32): startAvatarGc(), CHAT_MEDIA, cleanMedia(), dropMedia(), Gif, giphy(), Media, sniff() (+24 more)

### Community 45 - "Billing"
Cohesion: 0.13
Nodes (10): At, Home, Pay, Plans, Billing, Form, Out, Card (+2 more)

### Community 46 - "radix.tsx"
Cohesion: 0.06
Nodes (39): ContextMenu(), ContextMenuCheckboxItem(), ContextMenuContent(), ContextMenuItem(), ContextMenuLabel(), ContextMenuRadioItem(), ContextMenuSeparator(), ContextMenuShortcut() (+31 more)

### Community 47 - "relay.ts"
Cohesion: 0.13
Nodes (12): DOWN, letGo(), PORTS, Relay, socksTarget(), startRelay(), Stream, TAKEN_BACK (+4 more)

### Community 48 - "room/settings.rs"
Cohesion: 0.11
Nodes (9): alive(), asked(), gave(), Invite, invite(), left(), Page, url() (+1 more)

### Community 49 - "i18n/index.ts"
Cohesion: 0.09
Nodes (35): LangInput(), toMap(), useLangs(), BASE, dict, fetchDict(), full(), joinLangs() (+27 more)

### Community 50 - "shell.rs"
Cohesion: 0.13
Nodes (34): after(), ask(), ask_as(), busy(), call(), close(), confirm(), dialog() (+26 more)

### Community 51 - "Call"
Cohesion: 0.08
Nodes (21): Call, In, Cam, Do, Key, Mic, Shot, Sound (+13 more)

### Community 52 - "routes.ts"
Cohesion: 0.07
Nodes (62): addMember(), logAdmin(), reviewable(), roomReview(), getUser(), canSeeRevenue(), metrics(), stopHome() (+54 more)

### Community 53 - "Trackpad"
Cohesion: 0.14
Nodes (11): clamp(), DBL_MS, DBL_PX, HOLD_MS, LONG_MS, Phase, Send, SENS (+3 more)

### Community 54 - "tray.rs"
Cohesion: 0.06
Nodes (21): Ask, Quit, Show, Stop, bring_up(), keep_room(), kept(), kept_room() (+13 more)

### Community 55 - "chat.rs"
Cohesion: 0.10
Nodes (8): Draft, hue(), jpeg(), large_pictures_are_made_smaller(), marked(), prepare(), Saved, Sug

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
Cohesion: 0.16
Nodes (7): Base, Clock, Order, packets_come_out_in_order(), Pkt, two_streams_share_a_clock(), Unwrap

### Community 62 - "web/components.json"
Cohesion: 0.09
Nodes (21): aliases, components, hooks, lib, ui, utils, iconLibrary, menuAccent (+13 more)

### Community 63 - "web/README.md"
Cohesion: 0.50
Nodes (3): Deploy on Vercel, Getting Started, Learn More

### Community 65 - "audio.rs"
Cohesion: 0.09
Nodes (10): Inner, named(), open(), quiet(), RATE, run(), soft(), Source (+2 more)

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
Cohesion: 0.05
Nodes (37): back(), nav(), rows(), rows_as(), said(), setting(), setting_as(), Tone (+29 more)

### Community 70 - "engine.rs"
Cohesion: 0.16
Nodes (10): Cmd, Lend, Stop, Event, Lend, Traffic, lend(), Lent (+2 more)

### Community 71 - "Shell"
Cohesion: 0.26
Nodes (6): in_window(), lender(), Shell, t_open(), t_quit(), t_stop()

### Community 72 - "camera.rs"
Cohesion: 0.05
Nodes (26): a_face_survives_the_trip(), begin(), Camera, cameras(), Drawn, Encoder, Eyes, Drawn (+18 more)

### Community 73 - "Input"
Cohesion: 0.05
Nodes (5): Input, joins(), keys(), Lines, shape()

### Community 74 - "client.rs"
Cohesion: 0.06
Nodes (34): Codec, H264, Vp8, now_us(), Count, End, Again, Closed (+26 more)

### Community 75 - "Side"
Cohesion: 0.12
Nodes (26): Dialog, hover_card(), Inside, Items, View, Look, Bare, Menu (+18 more)

### Community 76 - "public/install.sh"
Cohesion: 0.13
Nodes (47): after(), agent(), ask(), backup(), can_ask(), can_remote(), dc(), die() (+39 more)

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
Cohesion: 0.21
Nodes (12): ALL, composeFor(), file(), namesOf(), near, PARTS, templateFor(), templateOf() (+4 more)

### Community 86 - "go"
Cohesion: 0.17
Nodes (17): api_url(), app_url(), bg(), bg_drop(), Body, File, Json, None (+9 more)

### Community 88 - "src/index.ts"
Cohesion: 0.08
Nodes (38): polarWebhook(), verifySignature(), tunnelHandlers, websocket, app, fetch(), ORIGINS, withCors() (+30 more)

### Community 89 - "Auth.tsx"
Cohesion: 0.03
Nodes (126): nextConfig, AdminLayout(), LegalPage(), SitePage(), StoragePage(), AppLayout(), ShellLayout(), OLD (+118 more)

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
Nodes (194): MailPage(), NotificationsPage(), confirmAsk(), PolarLogo(), Table(), TableSkeleton(), Td(), Tr() (+186 more)

### Community 98 - "install.sh"
Cohesion: 0.13
Nodes (47): after(), agent(), ask(), backup(), can_ask(), can_remote(), dc(), die() (+39 more)

### Community 99 - "friends.rs"
Cohesion: 0.14
Nodes (21): activity(), add(), added(), Adder, adder(), call(), Card, card() (+13 more)

### Community 100 - "Do"
Cohesion: 0.22
Nodes (9): Do, Cam, Close, Join, Leave, Mic, Msg, Prefs (+1 more)

### Community 101 - "time.rs"
Cohesion: 0.05
Nodes (38): choose(), EN, english(), fill(), find(), first(), keep_languages(), keep_words() (+30 more)

### Community 102 - "linux_macos/mod.rs"
Cohesion: 0.13
Nodes (12): get_fd(), get_path(), list_fd(), list_path(), remove_fd(), remove_path(), set_fd(), set_path() (+4 more)

### Community 103 - "scripts/i18n.ts"
Cohesion: 0.17
Nodes (12): CALL, collect(), files(), keyQuote(), loose, NOT_KEYS, P(), quote() (+4 more)

### Community 104 - "Room"
Cohesion: 0.15
Nodes (3): dom(), number(), Room

### Community 105 - "tell.rs"
Cohesion: 0.05
Nodes (32): bgra(), critter(), CRITTERS, decode(), DRAWN, KEEP, limits(), makes_pictures_smaller_and_turns_colours() (+24 more)

### Community 106 - "stage.rs"
Cohesion: 0.11
Nodes (8): EDGE, H, Hands, inside(), Lens, LENS, Light, W

### Community 107 - "shell.rs"
Cohesion: 0.20
Nodes (3): Ask, Data, Ui

### Community 109 - "sounds.rs"
Cohesion: 0.13
Nodes (13): draw(), every_sound_is_heard(), name(), play(), RATE, Sheet, SOUNDS, TAU (+5 more)

### Community 110 - ".message"
Cohesion: 0.13
Nodes (7): Value, first_link(), label(), Line, links(), links_end_where_they_should(), stamp()

### Community 111 - "mic.rs"
Cohesion: 0.10
Nodes (12): device(), any_rate_becomes_48k(), Bit, Far, Gone, Near, echo_goes(), Mic (+4 more)

### Community 112 - "locales.ts"
Cohesion: 0.21
Nodes (12): API(), inLanguage(), ask(), BUILT_IN, Known, Language, locales(), pick() (+4 more)

### Community 113 - "SharedString"
Cohesion: 0.19
Nodes (5): Item, Toast, toast(), toast_as(), toast_two()

### Community 114 - ".render"
Cohesion: 0.19
Nodes (6): Plan, plan(), quick(), save_file(), save_file_as(), Ticket

### Community 115 - "picker.rs"
Cohesion: 0.08
Nodes (23): ALL, by_id(), BY_ID, CATS, Em, head(), is_emoji(), Line (+15 more)

### Community 116 - "CallSet"
Cohesion: 0.15
Nodes (4): percent(), CallSet, Room, spring()

### Community 117 - "lib.rs"
Cohesion: 0.16
Nodes (6): File, FileExt, get(), list(), remove(), set()

### Community 118 - "notify.ts"
Cohesion: 0.14
Nodes (21): isSafeHost(), PRIVATE, resolveInput(), channelsAdmin(), checkTarget(), COLOR, deliver(), dropChannel() (+13 more)

### Community 119 - "Net"
Cohesion: 0.15
Nodes (6): entry(), Keys, load(), Net, save(), tunnel_token()

### Community 120 - "eslint.config.mjs"
Cohesion: 0.50
Nodes (3): eslintConfig, eslint, eslint-config-next

### Community 121 - ".render"
Cohesion: 0.25
Nodes (3): Home, LendCard, touch()

### Community 122 - "Languages.tsx"
Cohesion: 0.27
Nodes (13): LanguagesPage(), oil(), Pager(), apply(), L, Languages(), Plan, read() (+5 more)

### Community 123 - "prefs.rs"
Cohesion: 0.27
Nodes (7): ALL, file(), folder(), get(), num(), on(), set()

### Community 124 - "Open Party — Güven modeli ve gizlilik sınırları"
Cohesion: 0.18
Nodes (11): 1. Trafik nereden geçer, 2. Sunucu işletmecisi neyi görebilir, 3. Ne saklanır, ne saklanmaz, 4. Ağ korumaları, 5. İzolasyon sınırları, 6. İşletmeci kontrol listesi, 7. Güvenlik açığı bildirimi, Geçici (Redis, bellekte) (+3 more)

### Community 126 - ".render"
Cohesion: 0.07
Nodes (14): b2(), DEEP, Full, go(), Line, mark(), More, Reactions (+6 more)

### Community 127 - "util.rs"
Cohesion: 0.14
Nodes (3): about(), main(), quoted()

### Community 130 - "Do"
Cohesion: 0.40
Nodes (5): Do, Reconnect, Reload, Start, Ws

### Community 132 - "Route"
Cohesion: 0.17
Nodes (12): name_of(), Route, Discover, Home, Invite, Login, Offline, Opening (+4 more)

### Community 133 - "voice.rs"
Cohesion: 0.08
Nodes (10): chance(), Conn, KEY, Line, local(), Phase, Joining, Off (+2 more)

### Community 134 - "app_icon.ts"
Cohesion: 0.33
Nodes (5): head, paths, png(), sizes, svg()

### Community 136 - "macos.rs"
Cohesion: 0.38
Nodes (9): fgetxattr(), flistxattr(), fremovexattr(), fsetxattr(), lgetxattr(), llistxattr(), lremovexattr(), lsetxattr() (+1 more)

### Community 137 - "server/package.json"
Cohesion: 0.06
Nodes (30): dependencies, better-auth, drizzle-orm, elysia, ioredis, nodemailer, postgres, @vercel/blob (+22 more)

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

### Community 144 - "src/billing.rs"
Cohesion: 0.42
Nodes (11): could_be_better(), fps(), limitless(), mine(), NOLIMIT, opts(), quality(), seats() (+3 more)

### Community 146 - "mouse.rs"
Cohesion: 0.26
Nodes (4): at(), CAN, Lock, put()

### Community 150 - "Tab"
Cohesion: 0.40
Nodes (4): Tab, Chat, People, Queue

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
- **167 isolated node(s):** `openparty-desktop`, `Lend`, `Stop`, `Lend`, `Traffic` (+162 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1514 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **29 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Value` connect `.message` to `.composer`, `Side`, `net.rs`, `cards.rs`, `voice.rs`, `tf`, `c`, `rtc.rs`, `src/billing.rs`, `video.rs`, `update.rs`, `.render`, `lit`, `Billing`, `room/settings.rs`, `shell.rs`, `Call`, `chat.rs`, `tt`, `Shell`, `client.rs`, `.render`, `go`, `Room`, `friends.rs`, `Do`, `time.rs`, `tell.rs`, `shell.rs`, `.render`, `picker.rs`, `CallSet`, `.render`, `prefs.rs`, `.render`?**
  _High betweenness centrality (0.057) - this node is a cross-community bridge._
- **Are the 197 inferred relationships involving `tt()` (e.g. with `name_of()` and `fps()`) actually correct?**
  _`tt()` has 197 INFERRED edges - model-reasoned connections that need verification._
- **What connects `openparty-desktop`, `Lend`, `Stop` to the rest of the system?**
  _167 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `worker/agent.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.12433862433862433 - nodes in this community are weakly interconnected._
- **Why does `tf()` connect `tf` to `Side`, `net.rs`, `cards.rs`, `c`, `src/billing.rs`, `update.rs`, `.render`, `lit`, `room/settings.rs`, `chat.rs`, `lend.rs`, `tt`, `go`, `Room`, `friends.rs`, `time.rs`, `tell.rs`, `.message`, `.render`, `picker.rs`, `CallSet`, `.render`, `.render`?**
  _High betweenness centrality (0.017) - this node is a cross-community bridge._
- **Should `Side` be split into smaller, more focused modules?**
  _Cohesion score 0.12210915818686402 - nodes in this community are weakly interconnected._
- **Why does `tt()` connect `.render` to `.composer`, `Side`, `cards.rs`, `Route`, `tf`, `c`, `src/billing.rs`, `update.rs`, `lit`, `Billing`, `room/settings.rs`, `chat.rs`, `lend.rs`, `tt`, `Shell`, `.render`, `go`, `Room`, `friends.rs`, `time.rs`, `Room`, `tell.rs`, `stage.rs`, `sounds.rs`, `.message`, `.render`, `picker.rs`, `CallSet`, `.render`, `.render`?**
  _High betweenness centrality (0.015) - this node is a cross-community bridge._