# Graph Report - open-watch  (2026-12-27)

## Corpus Check
- 397 files · ~450,455 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 55 file(s) not represented in the graph (top: (none) 19, .ico 10, .ttf 7)

## Summary
- 4925 nodes · 15870 edges · 155 communities (127 shown, 28 thin omitted)
- Extraction: 93% EXTRACTED · 7% INFERRED · 0% AMBIGUOUS · INFERRED: 1140 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `3c92b2ee`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- worker/agent.ts
- tt
- Plan, rol ve kullanıcı ayrıntıları: tasarım
- Value
- stream.py
- hub.ts
- dependencies
- c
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
- input.rs
- pricing.astro
- compilerOptions
- streamer/agent.ts
- radix.tsx
- desktop.ts
- Demo.astro
- Room.tsx
- Icon
- roles.ts
- auth.rs
- Subscription.tsx
- mail.ts
- Encriva Cloud — Güven modeli ve gizlilik sınırları
- tf
- Legal.astro
- engine.rs
- storage.ts
- Billing
- bar.rs
- Tunnel
- room/settings.rs
- dependencies
- app/layout.tsx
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
- net.rs
- camera.rs
- voice.rs
- Run
- Log
- UserDetail.tsx
- dependencies
- Eklenebilecekler
- Decoder
- main.rs
- openparty-desktop
- Birds.astro
- make.tsx
- Stateful<Div>
- kit.ts
- video.rs
- build.sh
- Shell
- react
- devDependencies
- Motion.tsx
- scripts
- utils.ts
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
- stage.rs
- shell.rs
- sounds.rs
- .dock
- pics.rs
- Input
- Side
- .render
- picker.rs
- lib.rs
- Route
- .face
- src/billing.rs
- .render
- mouse.rs
- prefs.rs
- Cut
- T
- Picker
- util.rs
- Tone
- Context
- pic
- Decoder
- LineChart
- Open Party — Güven modeli ve gizlilik sınırları
- app_icon.ts
- macos.rs
- Light
- finance.ts
- linux.rs
- unsupported.rs
- shape
- session.ts
- Tray
- Win
- eslint.config.mjs
- pack.sh
- sys/mod.rs
- xattr
- dependencies
- .down
- Tab
- Ask
- wide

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
- `name()` --calls--> `tt()`  [INFERRED]
  apps/desktop/src/room/sounds.rs → apps/desktop/src/i18n.rs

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

## Communities (155 total, 28 thin omitted)

### Community 0 - "worker/agent.ts"
Cohesion: 0.09
Nodes (31): browserExited(), crashed, crashedAt, drain(), ent(), fetch(), freeDisplay(), json() (+23 more)

### Community 1 - "tt"
Cohesion: 0.05
Nodes (33): enter_label(), find(), tt(), Value, Draft, feed(), first_link(), host() (+25 more)

### Community 2 - "Plan, rol ve kullanıcı ayrıntıları: tasarım"
Cohesion: 0.15
Nodes (12): 1. Plan kataloğu, 2. Planın kimde olduğu: tek geçmiş tablosu, 3. Kullanım ölçümü ve sınırlar, 4. Site çalışanı rolleri, 5. Oda rolleri, 6. Yönetim panelinde kullanıcı sayfası, 7. Geçiş yolu, 8. Şimdilik yapılmayacaklar (+4 more)

### Community 3 - "Value"
Cohesion: 0.03
Nodes (41): bar(), high(), HIGH, OURS, InputEvent, Blur, Change, Escape (+33 more)

### Community 4 - "stream.py"
Cohesion: 0.06
Nodes (35): add_peer(), make_offer(), done(), go(), on_state(), clip_get(), clip_set(), emit() (+27 more)

### Community 5 - "hub.ts"
Cohesion: 0.06
Nodes (59): beginStream(), bin(), byId, byPeer, byRoom, closeStream(), COLORS, drivers (+51 more)

### Community 6 - "dependencies"
Cohesion: 0.18
Nodes (10): devDependencies, drizzle-kit, @types/bun, @types/nodemailer, typescript, scripts, db:generate, dev (+2 more)

### Community 7 - "c"
Cohesion: 0.04
Nodes (113): loc(), alarm(), AMBER, area(), Assets, base(), BG, birds() (+105 more)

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
Nodes (38): ignoreScripts, better-auth, @fontsource-variable/dm-sans, motion, typescript, name, packageManager, private (+30 more)

### Community 18 - "manifest.json"
Cohesion: 0.15
Nodes (12): browser_specific_settings, gecko, chrome_settings_overrides, homepage, chrome_url_overrides, newtab, description, id (+4 more)

### Community 20 - "Settings.tsx"
Cohesion: 0.06
Nodes (39): LegalPage(), SitePage(), StoragePage(), SiteSettings(), Access, ALL, AllOf(), BROWSER (+31 more)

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
Cohesion: 0.06
Nodes (44): Checkbox(), ContextMenu(), ContextMenuCheckboxItem(), ContextMenuContent(), ContextMenuItem(), ContextMenuLabel(), ContextMenuRadioItem(), ContextMenuSeparator() (+36 more)

### Community 32 - "desktop.ts"
Cohesion: 0.11
Nodes (28): roomAccess(), addDevice(), approveLink(), collectToken(), desktopRooms(), Device, deviceOf(), devicesOf() (+20 more)

### Community 33 - "Demo.astro"
Cohesion: 0.10
Nodes (23): Props, chat, crew, Props, [queue, polls, breaks, point], stops, votes, doors (+15 more)

### Community 34 - "Room.tsx"
Cohesion: 0.03
Nodes (158): Here(), Avatar(), Icon(), useMedia(), useNarrow(), ScrollArea(), ScrollBar(), percent() (+150 more)

### Community 35 - "Icon"
Cohesion: 0.07
Nodes (56): ask(), AskHost(), Req, waiting, Answer, ANSWERS, clock(), dayMonth() (+48 more)

### Community 36 - "roles.ts"
Cohesion: 0.06
Nodes (78): adminBilling(), apply(), billingOf(), check(), freePlan(), metrics(), plansForSale(), processEvent() (+70 more)

### Community 37 - "auth.rs"
Cohesion: 0.11
Nodes (22): Bad, agree_box(), Auth, entry(), frame(), legal(), light(), link() (+14 more)

### Community 38 - "Subscription.tsx"
Cohesion: 0.06
Nodes (84): CreateRoom(), AutoHeight(), EASE, Fade(), lastPath, Swap(), Locks, useLocks() (+76 more)

### Community 39 - "mail.ts"
Cohesion: 0.08
Nodes (33): auth, AuthUser, LOGGED, mail(), social, dropDevice(), CODE, DEFAULT (+25 more)

### Community 40 - "Encriva Cloud — Güven modeli ve gizlilik sınırları"
Cohesion: 0.11
Nodes (16): Akış, Bilinçli sınırlar (dürüst notlar), Durum (Redis), Open Party — Mimari, Referans repodan alınanlar (voilabs/encriva-search, AGPL-3.0), Servisler, Ölçek, Desktop app (+8 more)

### Community 41 - "tf"
Cohesion: 0.07
Nodes (34): hours(), activity(), dot(), ping(), fill(), say(), tf(), avatar() (+26 more)

### Community 42 - "Legal.astro"
Cohesion: 0.10
Nodes (19): Props, rows, DATA, Props, operator, signIns(), Cat, Dict (+11 more)

### Community 43 - "engine.rs"
Cohesion: 0.18
Nodes (10): Cmd, Lend, Stop, Event, Lend, Traffic, lend(), Lent (+2 more)

### Community 44 - "storage.ts"
Cohesion: 0.06
Nodes (55): better-auth, typescript, name, private, type, AVATARS, dropAvatar(), localAvatar() (+47 more)

### Community 45 - "Billing"
Cohesion: 0.13
Nodes (11): At, Home, Pay, Plans, Billing, Form, lands(), Out (+3 more)

### Community 46 - "bar.rs"
Cohesion: 0.07
Nodes (17): b2(), DEEP, Full, go(), Line, mark(), More, Reactions (+9 more)

### Community 47 - "Tunnel"
Cohesion: 0.36
Nodes (3): socksTarget(), startRelay(), Tunnel

### Community 48 - "room/settings.rs"
Cohesion: 0.12
Nodes (7): alive(), asked(), gave(), Invite, invite(), Page, url()

### Community 49 - "dependencies"
Cohesion: 0.18
Nodes (11): dependencies, astro, astro-icon, @astrojs/node, country-flag-icons, @fontsource/instrument-serif, @fontsource-variable/dm-sans, @fontsource-variable/gabarito (+3 more)

### Community 50 - "app/layout.tsx"
Cohesion: 0.27
Nodes (8): AppLayout(), metadata, RootLayout(), viewport, AppShell, RootShell, Splash(), publicConfig

### Community 51 - "Call"
Cohesion: 0.10
Nodes (19): Call, In, Cam, Do, Key, Mic, Shot, Sound (+11 more)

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
Cohesion: 0.17
Nodes (11): files, LANGS, languageOf(), listed, LIVE, MOVED, ORIGIN, pages (+3 more)

### Community 56 - "rooms.ts"
Cohesion: 0.11
Nodes (28): [a, b], host(), lines, picked(), show(), words(), write(), $$ (+20 more)

### Community 57 - "Voice"
Cohesion: 0.08
Nodes (11): RoomClient, warmRtc(), CAM, Conn, DEFAULTS, Meter, share(), Voice (+3 more)

### Community 58 - "bsd.rs"
Cohesion: 0.14
Nodes (24): extattr_delete_fd(), extattr_delete_link(), extattr_get_fd(), extattr_get_link(), extattr_list_fd(), extattr_list_link(), EXTATTR_NAMESPACE_NAMES, EXTATTR_NAMESPACE_SYSTEM (+16 more)

### Community 59 - "site/package.json"
Cohesion: 0.08
Nodes (24): building, engines, node, @fontsource-variable/dm-sans, motion, name, scripts, astro (+16 more)

### Community 60 - "rtp.rs"
Cohesion: 0.11
Nodes (9): a_split_picture_is_joined(), Base, Clock, Frames, Order, packets_come_out_in_order(), Pkt, two_streams_share_a_clock() (+1 more)

### Community 62 - "web/components.json"
Cohesion: 0.08
Nodes (23): badge(), BADGES, aliases, components, hooks, lib, ui, utils (+15 more)

### Community 63 - "web/README.md"
Cohesion: 0.50
Nodes (3): Deploy on Vercel, Getting Started, Learn More

### Community 65 - "audio.rs"
Cohesion: 0.09
Nodes (10): Inner, named(), open(), quiet(), RATE, run(), soft(), Source (+2 more)

### Community 66 - "lend.rs"
Cohesion: 0.17
Nodes (9): t(), Consent, Lend, row_for(), startup(), status(), toggle(), toggle_line() (+1 more)

### Community 67 - "Astro Starter Kit: Minimal"
Cohesion: 0.40
Nodes (4): Astro Starter Kit: Minimal, 🧞 Commands, 🚀 Project Structure, 👀 Want to learn more?

### Community 68 - "site/tsconfig.json"
Cohesion: 0.40
Nodes (4): exclude, extends, include, astro/tsconfigs/strict

### Community 69 - "tt"
Cohesion: 0.06
Nodes (25): setting(), setting_as(), data(), AT, button(), code_list(), Codes, device() (+17 more)

### Community 70 - "cn"
Cohesion: 0.05
Nodes (92): AddFriend(), FriendsButton, FriendsRail(), List(), btn(), Avatar(), AvatarBadge(), AvatarFallback() (+84 more)

### Community 71 - "net.rs"
Cohesion: 0.05
Nodes (43): add(), added(), Adder, adder(), call(), Card, card(), card_hover() (+35 more)

### Community 72 - "camera.rs"
Cohesion: 0.05
Nodes (26): a_face_survives_the_trip(), begin(), Camera, cameras(), Drawn, Encoder, Eyes, Drawn (+18 more)

### Community 73 - "voice.rs"
Cohesion: 0.05
Nodes (21): chance(), Conn, Do, Cam, Close, Join, Leave, Mic (+13 more)

### Community 74 - "Run"
Cohesion: 0.05
Nodes (34): Codec, H264, Vp8, now_us(), Count, End, Again, Closed (+26 more)

### Community 76 - "UserDetail.tsx"
Cohesion: 0.13
Nodes (29): Command(), CommandEmpty(), CommandGroup(), CommandInput(), CommandItem(), CommandList(), MultiOption, MultiSelect() (+21 more)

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
Cohesion: 0.12
Nodes (9): files(), names, out, phs, src, web, bad, dist (+1 more)

### Community 84 - "Stateful<Div>"
Cohesion: 0.24
Nodes (3): Dis, Stateful<Div>, Tips

### Community 85 - "kit.ts"
Cohesion: 0.29
Nodes (6): block, main, pill, press, tile, white

### Community 86 - "video.rs"
Cohesion: 0.14
Nodes (7): Unit, Ask, Key, Useless, Count, PATIENCE, Video

### Community 88 - "Shell"
Cohesion: 0.23
Nodes (9): in_window(), lender(), Settings, Shell, sign_out(), speak(), t_open(), t_quit() (+1 more)

### Community 89 - "react"
Cohesion: 0.03
Nodes (101): nextConfig, AdminLayout(), ShellLayout(), OLD, Page(), Page(), Page(), BIRD_LEFT (+93 more)

### Community 90 - "devDependencies"
Cohesion: 0.22
Nodes (9): devDependencies, eslint, eslint-config-next, tailwindcss, @tailwindcss/turbopack, @types/node, @types/react, @types/react-dom (+1 more)

### Community 91 - "Motion.tsx"
Cohesion: 0.36
Nodes (5): Template(), Template(), Template(), navIndex(), PageSlide()

### Community 93 - "scripts"
Cohesion: 0.40
Nodes (5): scripts, build, dev, lint, start

### Community 94 - "utils.ts"
Cohesion: 0.12
Nodes (23): MailPage(), LangInput(), toMap(), useLangs(), BASE, dict, fetchDict(), full() (+15 more)

### Community 95 - "api"
Cohesion: 0.05
Nodes (170): LanguagesPage(), NotificationsPage(), confirmAsk(), PolarLogo(), Table(), TableSkeleton(), Td(), Tr() (+162 more)

### Community 97 - "Room"
Cohesion: 0.06
Nodes (14): Do, Reconnect, Reload, Start, Ws, Float, Kind, Reconnect (+6 more)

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
Cohesion: 0.13
Nodes (12): get_fd(), get_path(), list_fd(), list_path(), remove_fd(), remove_path(), set_fd(), set_path() (+4 more)

### Community 103 - "scripts/i18n.ts"
Cohesion: 0.17
Nodes (12): CALL, collect(), files(), keyQuote(), loose, NOT_KEYS, P(), quote() (+4 more)

### Community 105 - "tell.rs"
Cohesion: 0.11
Nodes (17): me_id(), allowed(), first(), forget(), hears_what_changed(), HOUR, ID, key() (+9 more)

### Community 106 - "stage.rs"
Cohesion: 0.13
Nodes (5): EDGE, H, Hands, LENS, W

### Community 107 - "shell.rs"
Cohesion: 0.10
Nodes (34): Ask, ask(), ask_as(), busy(), call(), close(), confirm(), Data (+26 more)

### Community 109 - "sounds.rs"
Cohesion: 0.13
Nodes (13): draw(), every_sound_is_heard(), name(), play(), RATE, Sheet, SOUNDS, TAU (+5 more)

### Community 110 - ".dock"
Cohesion: 0.16
Nodes (3): badge(), drawer(), Item

### Community 111 - "pics.rs"
Cohesion: 0.14
Nodes (7): hex(), critter(), CRITTERS, DRAWN, KEEP, own(), swap_colours()

### Community 113 - "Side"
Cohesion: 0.14
Nodes (23): Dialog, hover_card(), Inside, Items, View, Look, Bare, Menu (+15 more)

### Community 114 - ".render"
Cohesion: 0.25
Nodes (4): balanced(), columns(), Home, LendCard

### Community 115 - "picker.rs"
Cohesion: 0.11
Nodes (10): ALL, by_id(), BY_ID, CATS, Em, head(), is_emoji(), only_emoji() (+2 more)

### Community 117 - "lib.rs"
Cohesion: 0.16
Nodes (6): File, FileExt, get(), list(), remove(), set()

### Community 118 - "Route"
Cohesion: 0.14
Nodes (16): name_of(), after(), go(), Room, open_link(), Route, Discover, Home (+8 more)

### Community 119 - ".face"
Cohesion: 0.21
Nodes (3): CallSet, Room, spring()

### Community 120 - "src/billing.rs"
Cohesion: 0.42
Nodes (11): could_be_better(), fps(), limitless(), mine(), NOLIMIT, opts(), quality(), seats() (+3 more)

### Community 122 - "mouse.rs"
Cohesion: 0.26
Nodes (4): at(), CAN, Lock, put()

### Community 123 - "prefs.rs"
Cohesion: 0.27
Nodes (7): ALL, file(), folder(), get(), num(), on(), set()

### Community 126 - "Picker"
Cohesion: 0.22
Nodes (7): Line, Cells, Head, Media, Picker, recent(), remember()

### Community 127 - "util.rs"
Cohesion: 0.14
Nodes (3): about(), main(), quoted()

### Community 128 - "Tone"
Cohesion: 0.33
Nodes (6): Tone, Bad, Brand, Good, Plain, Warn

### Community 130 - "pic"
Cohesion: 0.19
Nodes (10): bgra(), decode(), limits(), makes_pictures_smaller_and_turns_colours(), pic(), Slot, Bad, Coming (+2 more)

### Community 131 - "Decoder"
Cohesion: 0.22
Nodes (4): Decoder, pack(), paint(), Picture

### Community 132 - "LineChart"
Cohesion: 0.26
Nodes (13): BarChart(), compact(), dayName(), Days(), Grid(), LineChart(), monotone(), niceTicks() (+5 more)

### Community 133 - "Open Party — Güven modeli ve gizlilik sınırları"
Cohesion: 0.18
Nodes (11): 1. Trafik nereden geçer, 2. Sunucu işletmecisi neyi görebilir, 3. Ne saklanır, ne saklanmaz, 4. Ağ korumaları, 5. İzolasyon sınırları, 6. İşletmeci kontrol listesi, 7. Güvenlik açığı bildirimi, Geçici (Redis, bellekte) (+3 more)

### Community 134 - "app_icon.ts"
Cohesion: 0.33
Nodes (5): head, paths, png(), sizes, svg()

### Community 136 - "macos.rs"
Cohesion: 0.38
Nodes (9): fgetxattr(), flistxattr(), fremovexattr(), fsetxattr(), lgetxattr(), llistxattr(), lremovexattr(), lsetxattr() (+1 more)

### Community 137 - "Light"
Cohesion: 0.33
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

### Community 152 - "Tab"
Cohesion: 0.50
Nodes (4): Tab, Emoji, Gifs, Stickers

### Community 153 - "Ask"
Cohesion: 0.50
Nodes (4): Ask, Quit, Show, Stop

### Community 154 - "wide"
Cohesion: 0.50
Nodes (4): light_taskbar(), start_with_computer(), starts_with_computer(), wide()

## Knowledge Gaps
- **161 isolated node(s):** `openparty-desktop`, `Lend`, `Stop`, `Lend`, `Traffic` (+156 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1436 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **28 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Value` connect `tt` to `Value`, `c`, `rtc.rs`, `auth.rs`, `tf`, `Billing`, `bar.rs`, `room/settings.rs`, `Call`, `tt`, `net.rs`, `voice.rs`, `Run`, `Shell`, `Room`, `time.rs`, `tell.rs`, `shell.rs`, `.render`, `picker.rs`, `.face`, `src/billing.rs`, `.render`, `prefs.rs`, `Picker`?**
  _High betweenness centrality (0.073) - this node is a cross-community bridge._
- **Are the 179 inferred relationships involving `tt()` (e.g. with `name_of()` and `fps()`) actually correct?**
  _`tt()` has 179 INFERRED edges - model-reasoned connections that need verification._
- **What connects `openparty-desktop`, `Lend`, `Stop` to the rest of the system?**
  _161 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `worker/agent.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.08819345661450925 - nodes in this community are weakly interconnected._
- **Why does `tt()` connect `tt` to `Context`, `Value`, `c`, `auth.rs`, `tf`, `Billing`, `bar.rs`, `room/settings.rs`, `tt`, `net.rs`, `Room`, `time.rs`, `Room`, `sounds.rs`, `.dock`, `.render`, `Route`, `.face`, `src/billing.rs`, `.render`, `Picker`?**
  _High betweenness centrality (0.017) - this node is a cross-community bridge._
- **Should `tt` be split into smaller, more focused modules?**
  _Cohesion score 0.04905523255813953 - nodes in this community are weakly interconnected._
- **Why does `tf()` connect `tf` to `tt`, `Room`, `Value`, `time.rs`, `auth.rs`, `net.rs`, `c`, `tt`, `bar.rs`, `room/settings.rs`, `.render`, `picker.rs`, `.face`, `src/billing.rs`?**
  _High betweenness centrality (0.017) - this node is a cross-community bridge._