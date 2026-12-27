# Graph Report - open-watch  (2026-12-27)

## Corpus Check
- 401 files · ~460,382 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 55 file(s) not represented in the graph (top: (none) 19, .ico 10, .ttf 7)

## Summary
- 4990 nodes · 16044 edges · 153 communities (133 shown, 20 thin omitted)
- Extraction: 93% EXTRACTED · 7% INFERRED · 0% AMBIGUOUS · INFERRED: 1143 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `732eb247`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- worker/agent.ts
- tt
- Plan, rol ve kullanıcı ayrıntıları: tasarım
- room/settings.rs
- stream.py
- hub.ts
- .render
- kit.rs
- notify.ts
- schema.ts
- tunnel.rs
- compilerOptions
- rtc.rs
- scripts
- smoke.ts
- web/package.json
- manifest.json
- newtab.js
- Settings.tsx
- sessions.ts
- db/index.ts
- demos.ts
- src/billing.ts
- src/push.ts
- Base.astro
- Input
- pricing.astro
- compilerOptions
- streamer/agent.ts
- radix.tsx
- desktop.ts
- Demo.astro
- Room.tsx
- Night.tsx
- roles.ts
- .render
- Subscription.tsx
- mail.ts
- Auth.tsx
- col
- Legal.astro
- engine.rs
- storage.ts
- c
- .render
- relay.ts
- room/settings.rs
- dependencies
- Out
- Call
- routes.ts
- Trackpad
- tray.rs
- server.mjs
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
- friends.rs
- camera.rs
- Do
- Run
- Log
- public/install.sh
- dependencies
- Eklenebilecekler
- Decoder
- cards.rs
- openparty-desktop
- Birds.astro
- make.tsx
- chat.rs
- app/layout.tsx
- net.rs
- build.sh
- Shell
- react
- devDependencies
- Motion.tsx
- scripts
- i18n/index.ts
- api
- host-tune.sh
- Room
- install.sh
- mic.rs
- proxy.ts
- time.rs
- linux_macos/mod.rs
- scripts/i18n.ts
- Room
- tell.rs
- Discover
- shell.rs
- sounds.rs
- .dock
- pics.rs
- api
- Side
- views/settings.rs
- picker.rs
- night.rs
- lib.rs
- src/bar.rs
- kit.ts
- Languages.tsx
- .render
- mouse.rs
- prefs.rs
- developers.astro
- T
- wh
- build.rs
- Tone
- .render
- room/bar.rs
- Ask
- Step
- Phase
- app_icon.ts
- macos.rs
- .lens_view
- finance.ts
- linux.rs
- unsupported.rs
- session.ts
- Tray
- Win
- eslint.config.mjs
- pack.sh
- sys/mod.rs
- xattr
- dependencies
- Ask
- wide
- Invite
- devDependencies

## God Nodes (most connected - your core abstractions)
1. `tt()` - 280 edges
2. `cn()` - 247 edges
3. `tt()` - 182 edges
4. `Value` - 164 edges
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
- `Run it yourself` --references--> `full()`  [INFERRED]
  README.md → apps/web/src/i18n/index.ts
- `2. Planın kimde olduğu: tek geçmiş tablosu` --references--> `source()`  [INFERRED]
  docs/design/plan-rol-sistemi.md → apps/web/src/views/admin/Billing.tsx
- `Run it yourself` --references--> `app()`  [INFERRED]
  README.md → apps/web/src/views/Auth.tsx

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
- 4-file cycle: `apps/desktop/src/i18n.rs -> apps/desktop/src/room/voice.rs -> apps/desktop/src/room/client.rs -> apps/desktop/src/net.rs -> apps/desktop/src/i18n.rs`
- 5-file cycle: `apps/desktop/src/kit.rs -> apps/desktop/src/pics.rs -> apps/desktop/src/net.rs -> apps/desktop/src/shell.rs -> apps/desktop/src/lend.rs -> apps/desktop/src/kit.rs`
- 5-file cycle: `apps/desktop/src/engine.rs -> apps/desktop/src/room/client.rs -> apps/desktop/src/net.rs -> apps/desktop/src/shell.rs -> apps/desktop/src/lend.rs -> apps/desktop/src/engine.rs`
- 5-file cycle: `apps/desktop/src/i18n.rs -> apps/desktop/src/room/voice.rs -> apps/desktop/src/room/client.rs -> apps/desktop/src/rtc.rs -> apps/desktop/src/net.rs -> apps/desktop/src/i18n.rs`

## Communities (153 total, 20 thin omitted)

### Community 0 - "worker/agent.ts"
Cohesion: 0.13
Nodes (23): browserExited(), crashed, crashedAt, drain(), ent(), fetch(), freeDisplay(), json() (+15 more)

### Community 1 - "tt"
Cohesion: 0.08
Nodes (11): find(), tt(), host(), Known, label(), marked(), Pending, Saved (+3 more)

### Community 2 - "Plan, rol ve kullanıcı ayrıntıları: tasarım"
Cohesion: 0.15
Nodes (12): 1. Plan kataloğu, 2. Planın kimde olduğu: tek geçmiş tablosu, 3. Kullanım ölçümü ve sınırlar, 4. Site çalışanı rolleri, 5. Oda rolleri, 6. Yönetim panelinde kullanıcı sayfası, 7. Geçiş yolu, 8. Şimdilik yapılmayacaklar (+4 more)

### Community 3 - "room/settings.rs"
Cohesion: 0.06
Nodes (17): InputEvent, Blur, Change, Escape, Submit, Up, app_url(), J (+9 more)

### Community 4 - "stream.py"
Cohesion: 0.06
Nodes (35): add_peer(), make_offer(), done(), go(), on_state(), clip_get(), clip_set(), emit() (+27 more)

### Community 5 - "hub.ts"
Cohesion: 0.06
Nodes (59): beginStream(), bin(), byId, byPeer, byRoom, closeStream(), COLORS, drivers (+51 more)

### Community 6 - ".render"
Cohesion: 0.20
Nodes (4): Create, open(), Regions, tone()

### Community 7 - "kit.rs"
Cohesion: 0.04
Nodes (64): bar(), AMBER, area(), Assets, base(), BG, box_of(), BRAND (+56 more)

### Community 8 - "notify.ts"
Cohesion: 0.07
Nodes (34): polarWebhook(), verifySignature(), tunnelHandlers, env, websocket, app, fetch(), ORIGINS (+26 more)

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
Nodes (37): ignoreScripts, better-auth, @fontsource-variable/dm-sans, motion, typescript, name, packageManager, private (+29 more)

### Community 18 - "manifest.json"
Cohesion: 0.15
Nodes (12): browser_specific_settings, gecko, chrome_settings_overrides, homepage, chrome_url_overrides, newtab, description, id (+4 more)

### Community 20 - "Settings.tsx"
Cohesion: 0.06
Nodes (44): LegalPage(), SitePage(), StoragePage(), tt(), SiteSettings(), E, Log(), what() (+36 more)

### Community 21 - "sessions.ts"
Cohesion: 0.08
Nodes (65): startOrJoin(), ownerLimits(), roomOpened(), endLocked(), endSession(), ensureSession(), feed(), FeedEv (+57 more)

### Community 22 - "db/index.ts"
Cohesion: 0.10
Nodes (22): body, [email, kind = 'active'], end, ev, sig, Access, Member, memberCount() (+14 more)

### Community 23 - "demos.ts"
Cohesion: 0.11
Nodes (16): chat, clock, COLORS, door, drive, film, how, out (+8 more)

### Community 24 - "src/billing.ts"
Cohesion: 0.07
Nodes (62): addCardUrl(), Addr, asCustomer(), billingDetails(), billingEnabled(), BillingError, cancelSub(), CfgPatch (+54 more)

### Community 25 - "src/push.ts"
Cohesion: 0.08
Nodes (40): mailAdmin(), mailReady(), verifyRequired(), AHEAD, Answer, answerNight(), ANSWERS, dropNight() (+32 more)

### Community 26 - "Base.astro"
Cohesion: 0.11
Nodes (17): burger, closePops(), dropIn(), graph, group, mega, nav, pill (+9 more)

### Community 27 - "Input"
Cohesion: 0.05
Nodes (6): Input, Picture, joins(), keys(), Lines, shape()

### Community 28 - "pricing.astro"
Cohesion: 0.08
Nodes (32): BASE(), Download, freePlan(), get(), kept, Limits, Plan, plansForSale() (+24 more)

### Community 29 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 30 - "streamer/agent.ts"
Cohesion: 0.17
Nodes (16): Cfg, clampCfg(), close(), ctls, fetch(), json(), launch(), message() (+8 more)

### Community 31 - "radix.tsx"
Cohesion: 0.07
Nodes (37): ContextMenu(), ContextMenuContent(), ContextMenuItem(), ContextMenuLabel(), ContextMenuRadioItem(), ContextMenuSeparator(), ContextMenuShortcut(), ContextMenuSubContent() (+29 more)

### Community 32 - "desktop.ts"
Cohesion: 0.11
Nodes (28): roomAccess(), addDevice(), approveLink(), collectToken(), desktopRooms(), Device, deviceOf(), devicesOf() (+20 more)

### Community 33 - "Demo.astro"
Cohesion: 0.11
Nodes (24): Props, chat, crew, Props, [queue, polls, breaks, point], stops, votes, doors (+16 more)

### Community 34 - "Room.tsx"
Cohesion: 0.03
Nodes (131): Avatar(), Checkbox(), Icon(), useMedia(), ScrollArea(), ScrollBar(), full(), pick() (+123 more)

### Community 35 - "Night.tsx"
Cohesion: 0.15
Nodes (29): Answer, ANSWERS, clock(), dayMonth(), dayName(), daysTo(), local(), midnight() (+21 more)

### Community 36 - "roles.ts"
Cohesion: 0.06
Nodes (78): adminBilling(), apply(), billingOf(), check(), freePlan(), metrics(), plansForSale(), processEvent() (+70 more)

### Community 37 - ".render"
Cohesion: 0.11
Nodes (16): Bad, agree_box(), Auth, entry(), frame(), legal(), light(), Mode (+8 more)

### Community 38 - "Subscription.tsx"
Cohesion: 0.05
Nodes (103): ask(), AskHost(), Req, waiting, CreateRoom(), EASE, lastPath, Swap() (+95 more)

### Community 39 - "mail.ts"
Cohesion: 0.08
Nodes (33): auth, AuthUser, LOGGED, mail(), social, dropDevice(), CODE, DEFAULT (+25 more)

### Community 40 - "Auth.tsx"
Cohesion: 0.05
Nodes (51): Page(), Page(), Page(), LEGAL, siteUrl(), app(), AuthPage(), submit() (+43 more)

### Community 41 - "col"
Cohesion: 0.11
Nodes (7): activity(), dot(), enter_label(), avatar(), col(), CallSet, Room

### Community 42 - "Legal.astro"
Cohesion: 0.10
Nodes (19): Props, rows, DATA, Props, operator, signIns(), Cat, Dict (+11 more)

### Community 43 - "engine.rs"
Cohesion: 0.15
Nodes (10): Cmd, Lend, Stop, Event, Lend, Traffic, lend(), Lent (+2 more)

### Community 44 - "storage.ts"
Cohesion: 0.06
Nodes (55): better-auth, typescript, name, private, type, AVATARS, dropAvatar(), localAvatar() (+47 more)

### Community 45 - "c"
Cohesion: 0.06
Nodes (65): badge(), BADGES, loc(), alarm(), birds(), c(), ca(), check() (+57 more)

### Community 46 - ".render"
Cohesion: 0.08
Nodes (13): b2(), Full, go(), Line, mark(), More, Reactions, Resize (+5 more)

### Community 47 - "relay.ts"
Cohesion: 0.14
Nodes (11): DOWN, PORTS, Relay, socksTarget(), startRelay(), Stream, TAKEN_BACK, Tunnel (+3 more)

### Community 48 - "room/settings.rs"
Cohesion: 0.07
Nodes (31): could_be_better(), fps(), hours(), limitless(), mine(), NOLIMIT, opts(), quality() (+23 more)

### Community 49 - "dependencies"
Cohesion: 0.18
Nodes (11): dependencies, astro, astro-icon, @astrojs/node, country-flag-icons, @fontsource/instrument-serif, @fontsource-variable/dm-sans, @fontsource-variable/gabarito (+3 more)

### Community 50 - "Out"
Cohesion: 0.09
Nodes (21): End, Again, Closed, Dropped, Over, In, Again, Close (+13 more)

### Community 51 - "Call"
Cohesion: 0.08
Nodes (20): Call, In, Cam, Do, Key, Mic, Shot, Sound (+12 more)

### Community 52 - "routes.ts"
Cohesion: 0.06
Nodes (75): addMember(), hasRole(), like(), listRooms(), listUsers(), logAdmin(), overview(), readLog() (+67 more)

### Community 53 - "Trackpad"
Cohesion: 0.14
Nodes (11): clamp(), DBL_MS, DBL_PX, HOLD_MS, LONG_MS, Phase, Send, SENS (+3 more)

### Community 54 - "tray.rs"
Cohesion: 0.10
Nodes (6): keep_room(), kept(), kept_room(), NAME, RUN, TITLE

### Community 55 - "server.mjs"
Cohesion: 0.10
Nodes (27): ALL, composeFor(), file(), keyOf(), nameOf(), near, PARTS, partsOf() (+19 more)

### Community 56 - "rooms.ts"
Cohesion: 0.10
Nodes (32): [a, b], copies(), host(), hostOf(), lines, link(), picked(), show() (+24 more)

### Community 57 - "Voice"
Cohesion: 0.08
Nodes (11): RoomClient, warmRtc(), CAM, Conn, DEFAULTS, Meter, share(), Voice (+3 more)

### Community 58 - "bsd.rs"
Cohesion: 0.14
Nodes (24): extattr_delete_fd(), extattr_delete_link(), extattr_get_fd(), extattr_get_link(), extattr_list_fd(), extattr_list_link(), EXTATTR_NAMESPACE_NAMES, EXTATTR_NAMESPACE_SYSTEM (+16 more)

### Community 59 - "site/package.json"
Cohesion: 0.10
Nodes (19): building, engines, node, @fontsource-variable/dm-sans, motion, name, scripts, astro (+11 more)

### Community 60 - "rtp.rs"
Cohesion: 0.11
Nodes (9): a_split_picture_is_joined(), Base, Clock, Frames, Order, packets_come_out_in_order(), Pkt, two_streams_share_a_clock() (+1 more)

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
Cohesion: 0.15
Nodes (13): t(), Consent, Lend, row_for(), startup(), status(), toggle(), toggle_line() (+5 more)

### Community 67 - "Astro Starter Kit: Minimal"
Cohesion: 0.40
Nodes (4): Astro Starter Kit: Minimal, 🧞 Commands, 🚀 Project Structure, 👀 Want to learn more?

### Community 68 - "site/tsconfig.json"
Cohesion: 0.40
Nodes (4): exclude, extends, include, astro/tsconfigs/strict

### Community 69 - "tt"
Cohesion: 0.09
Nodes (17): back(), nav(), rows(), rows_as(), setting(), setting_as(), data(), code_list() (+9 more)

### Community 70 - "cn"
Cohesion: 0.04
Nodes (97): FriendsButton, Avatar(), AvatarBadge(), AvatarFallback(), AvatarGroup(), AvatarGroupCount(), AvatarImage(), Badge() (+89 more)

### Community 71 - "friends.rs"
Cohesion: 0.16
Nodes (17): add(), added(), Adder, adder(), call(), Card, card(), card_hover() (+9 more)

### Community 72 - "camera.rs"
Cohesion: 0.04
Nodes (31): a_face_survives_the_trip(), begin(), Camera, cameras(), Drawn, Encoder, Eyes, Drawn (+23 more)

### Community 73 - "Do"
Cohesion: 0.22
Nodes (9): Do, Cam, Close, Join, Leave, Mic, Msg, Prefs (+1 more)

### Community 74 - "Run"
Cohesion: 0.05
Nodes (20): Codec, H264, Vp8, now_us(), Video, Count, HOUR, Links (+12 more)

### Community 76 - "public/install.sh"
Cohesion: 0.16
Nodes (35): after(), ask(), backup(), can_ask(), dc(), die(), dl(), fetch() (+27 more)

### Community 77 - "dependencies"
Cohesion: 0.05
Nodes (38): dependencies, better-auth, class-variance-authority, clsx, cmdk, cn, @emoji-mart/data, @fontsource-variable/dm-sans (+30 more)

### Community 78 - "Eklenebilecekler"
Cohesion: 0.40
Nodes (4): Bilerek yapılmayacaklar, Eklenebilecekler, Sıradakiler, Yapılanlar

### Community 79 - "Decoder"
Cohesion: 0.16
Nodes (3): a_tone_survives_the_trip(), Decoder, Encoder

### Community 80 - "cards.rs"
Cohesion: 0.10
Nodes (11): headless(), main(), disc(), DISC, draw_disc(), ease(), last_angle(), Spin (+3 more)

### Community 82 - "Birds.astro"
Cohesion: 0.53
Nodes (4): Props, BIRD_LEFT, BIRD_RIGHT, WORDMARK

### Community 83 - "make.tsx"
Cohesion: 0.12
Nodes (9): files(), names, out, phs, src, web, bad, dist (+1 more)

### Community 84 - "chat.rs"
Cohesion: 0.09
Nodes (15): Draft, first_link(), hue(), jpeg(), large_pictures_are_made_smaller(), Line, links(), links_end_where_they_should() (+7 more)

### Community 85 - "app/layout.tsx"
Cohesion: 0.27
Nodes (8): AppLayout(), metadata, RootLayout(), viewport, AppShell, RootShell, Splash(), publicConfig

### Community 86 - "net.rs"
Cohesion: 0.08
Nodes (24): api_url(), bg(), bg_drop(), Body, File, Json, None, enc() (+16 more)

### Community 88 - "Shell"
Cohesion: 0.28
Nodes (4): in_window(), lender(), Shell, sign_out()

### Community 89 - "react"
Cohesion: 0.04
Nodes (86): nextConfig, AdminLayout(), ShellLayout(), OLD, BIRD_LEFT, BIRD_RIGHT, Birds(), OpenParty() (+78 more)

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
Cohesion: 0.10
Nodes (26): PremiumBadge(), LangInput(), toMap(), useLangs(), DM, BASE, dict, fetchDict() (+18 more)

### Community 95 - "api"
Cohesion: 0.04
Nodes (195): MailPage(), NotificationsPage(), confirmAsk(), PolarLogo(), Table(), TableSkeleton(), Td(), Tr() (+187 more)

### Community 97 - "Room"
Cohesion: 0.08
Nodes (4): Float, Ping, reason(), Room

### Community 98 - "install.sh"
Cohesion: 0.16
Nodes (35): after(), ask(), backup(), can_ask(), dc(), die(), dl(), fetch() (+27 more)

### Community 99 - "mic.rs"
Cohesion: 0.10
Nodes (12): device(), any_rate_becomes_48k(), Bit, Far, Gone, Near, echo_goes(), Mic (+4 more)

### Community 101 - "time.rs"
Cohesion: 0.06
Nodes (30): EN, keep_words(), langs(), load(), locale(), Now, NOW, now() (+22 more)

### Community 102 - "linux_macos/mod.rs"
Cohesion: 0.09
Nodes (12): get_fd(), get_path(), list_fd(), list_path(), remove_fd(), remove_path(), set_fd(), set_path() (+4 more)

### Community 103 - "scripts/i18n.ts"
Cohesion: 0.17
Nodes (12): CALL, collect(), files(), keyQuote(), loose, NOT_KEYS, P(), quote() (+4 more)

### Community 104 - "Room"
Cohesion: 0.16
Nodes (3): dom(), number(), Room

### Community 105 - "tell.rs"
Cohesion: 0.11
Nodes (17): me_id(), allowed(), first(), forget(), hears_what_changed(), HOUR, ID, key() (+9 more)

### Community 107 - "shell.rs"
Cohesion: 0.10
Nodes (30): after(), Ask, busy(), call(), close(), Data, drawer(), feature() (+22 more)

### Community 109 - "sounds.rs"
Cohesion: 0.14
Nodes (13): draw(), every_sound_is_heard(), name(), play(), RATE, Sheet, SOUNDS, TAU (+5 more)

### Community 110 - ".dock"
Cohesion: 0.16
Nodes (9): ask(), ask_as(), confirm(), dialog(), dialog_then(), Item, Toast, toast_as() (+1 more)

### Community 111 - "pics.rs"
Cohesion: 0.11
Nodes (15): bgra(), critter(), CRITTERS, decode(), DRAWN, KEEP, limits(), makes_pictures_smaller_and_turns_colours() (+7 more)

### Community 112 - "api"
Cohesion: 0.19
Nodes (26): AddFriend(), FriendsRail(), List(), Pop, Activity, activityText(), addByName(), addFriend() (+18 more)

### Community 113 - "Side"
Cohesion: 0.13
Nodes (25): Dialog, hover_card(), Inside, Items, View, Look, Bare, Menu (+17 more)

### Community 114 - "views/settings.rs"
Cohesion: 0.11
Nodes (11): AT, page(), picture(), Settings, Tab, Billing, Data, Preferences (+3 more)

### Community 115 - "picker.rs"
Cohesion: 0.08
Nodes (20): ALL, by_id(), BY_ID, CATS, Em, is_emoji(), Line, Cells (+12 more)

### Community 116 - "night.rs"
Cohesion: 0.20
Nodes (8): INKY, PAPER, Plan, plan(), quick(), save_file(), save_file_as(), Ticket

### Community 117 - "lib.rs"
Cohesion: 0.16
Nodes (6): File, FileExt, get(), list(), remove(), set()

### Community 118 - "src/bar.rs"
Cohesion: 0.08
Nodes (15): high(), HIGH, name_of(), OURS, Route, Discover, Home, Invite (+7 more)

### Community 119 - "kit.ts"
Cohesion: 0.29
Nodes (6): block, main, pill, press, tile, white

### Community 120 - "Languages.tsx"
Cohesion: 0.29
Nodes (12): LanguagesPage(), oil(), apply(), L, Languages(), Plan, read(), save() (+4 more)

### Community 121 - ".render"
Cohesion: 0.18
Nodes (6): balanced(), columns(), Home, LendCard, matches(), touch()

### Community 122 - "mouse.rs"
Cohesion: 0.21
Nodes (4): CAN, Lock, put(), Hands

### Community 123 - "prefs.rs"
Cohesion: 0.27
Nodes (7): ALL, file(), folder(), get(), num(), on(), set()

### Community 124 - "developers.astro"
Cohesion: 0.22
Nodes (7): care, crew, dokParts, modes, notes, parts, @fontsource-variable/jetbrains-mono

### Community 126 - "wh"
Cohesion: 0.09
Nodes (19): ping(), css(), emoji(), line(), rise(), wh(), arc(), ask_poll() (+11 more)

### Community 127 - "build.rs"
Cohesion: 0.32
Nodes (3): about(), main(), quoted()

### Community 128 - "Tone"
Cohesion: 0.33
Nodes (6): Tone, Bad, Brand, Good, Plain, Warn

### Community 130 - "room/bar.rs"
Cohesion: 0.04
Nodes (27): Count, PATIENCE, DEEP, slider(), vol_icon(), GREEN3, GREEN4, GREEN5 (+19 more)

### Community 131 - "Ask"
Cohesion: 0.40
Nodes (3): Ask, Key, Useless

### Community 132 - "Step"
Cohesion: 0.40
Nodes (5): Step, Browser, Code, Form, Mail

### Community 133 - "Phase"
Cohesion: 0.50
Nodes (4): Phase, Joining, Off, On

### Community 134 - "app_icon.ts"
Cohesion: 0.33
Nodes (5): head, paths, png(), sizes, svg()

### Community 136 - "macos.rs"
Cohesion: 0.38
Nodes (9): fgetxattr(), flistxattr(), fremovexattr(), fsetxattr(), lgetxattr(), llistxattr(), lremovexattr(), lsetxattr() (+1 more)

### Community 137 - ".lens_view"
Cohesion: 0.21
Nodes (3): inside(), Lens, Light

### Community 138 - "finance.ts"
Cohesion: 0.23
Nodes (13): canSeeRevenue(), addExpense(), CATEGORIES, clean(), costIn(), deleteExpense(), EVERY, finance() (+5 more)

### Community 139 - "linux.rs"
Cohesion: 0.46
Nodes (8): fgetxattr(), flistxattr(), fremovexattr(), fsetxattr(), lgetxattr(), llistxattr(), lremovexattr(), lsetxattr()

### Community 140 - "unsupported.rs"
Cohesion: 0.21
Nodes (6): get_fd(), list_fd(), list_path(), remove_fd(), set_fd(), XAttrs

### Community 143 - "session.ts"
Cohesion: 0.32
Nodes (6): env, trim(), getSession, Session, User, server-only

### Community 144 - "Tray"
Cohesion: 0.22
Nodes (3): picture(), the_icon_draws(), Tray

### Community 145 - "Win"
Cohesion: 0.25
Nodes (3): bring_up(), only_copy(), Win

### Community 146 - "eslint.config.mjs"
Cohesion: 0.50
Nodes (3): eslintConfig, eslint, eslint-config-next

### Community 150 - "dependencies"
Cohesion: 0.22
Nodes (9): dependencies, better-auth, drizzle-orm, elysia, ioredis, nodemailer, postgres, @vercel/blob (+1 more)

### Community 153 - "Ask"
Cohesion: 0.50
Nodes (4): Ask, Quit, Show, Stop

### Community 154 - "wide"
Cohesion: 0.50
Nodes (4): light_taskbar(), start_with_computer(), starts_with_computer(), wide()

### Community 158 - "devDependencies"
Cohesion: 0.18
Nodes (10): devDependencies, drizzle-kit, @types/bun, @types/nodemailer, typescript, scripts, db:generate, dev (+2 more)

## Knowledge Gaps
- **161 isolated node(s):** `openparty-desktop`, `Lend`, `Stop`, `Lend`, `Traffic` (+156 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1450 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **20 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Value` connect `room/settings.rs` to `tt`, `room/bar.rs`, `room/settings.rs`, `.render`, `rtc.rs`, `Invite`, `.render`, `col`, `c`, `.render`, `Out`, `Call`, `tt`, `friends.rs`, `Do`, `Run`, `cards.rs`, `chat.rs`, `net.rs`, `Shell`, `Room`, `time.rs`, `tell.rs`, `Discover`, `shell.rs`, `views/settings.rs`, `picker.rs`, `night.rs`, `.render`, `prefs.rs`?**
  _High betweenness centrality (0.067) - this node is a cross-community bridge._
- **Are the 179 inferred relationships involving `tt()` (e.g. with `name_of()` and `fps()`) actually correct?**
  _`tt()` has 179 INFERRED edges - model-reasoned connections that need verification._
- **What connects `openparty-desktop`, `Lend`, `Stop` to the rest of the system?**
  _161 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `worker/agent.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.13105413105413105 - nodes in this community are weakly interconnected._
- **Why does `tt()` connect `tt` to `room/settings.rs`, `.render`, `kit.rs`, `.lens_view`, `.render`, `col`, `c`, `.render`, `room/settings.rs`, `tt`, `friends.rs`, `net.rs`, `Shell`, `Room`, `time.rs`, `Room`, `Discover`, `sounds.rs`, `picker.rs`, `night.rs`, `src/bar.rs`, `.render`, `wh`?**
  _High betweenness centrality (0.017) - this node is a cross-community bridge._
- **Should `tt` be split into smaller, more focused modules?**
  _Cohesion score 0.08098495212038304 - nodes in this community are weakly interconnected._
- **Why does `tf()` connect `room/settings.rs` to `tt`, `room/bar.rs`, `room/settings.rs`, `.render`, `.render`, `col`, `c`, `.render`, `tt`, `friends.rs`, `cards.rs`, `chat.rs`, `net.rs`, `Room`, `time.rs`, `views/settings.rs`, `picker.rs`, `night.rs`, `.render`, `wh`?**
  _High betweenness centrality (0.015) - this node is a cross-community bridge._