# Graph Report - open-watch  (2026-12-27)

## Corpus Check
- 404 files · ~465,823 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 55 file(s) not represented in the graph (top: (none) 19, .ico 10, .ttf 7)

## Summary
- 5034 nodes · 16194 edges · 149 communities (128 shown, 21 thin omitted)
- Extraction: 93% EXTRACTED · 7% INFERRED · 0% AMBIGUOUS · INFERRED: 1143 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `c51e7d70`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- worker/agent.ts
- tt
- Plan, rol ve kullanıcı ayrıntıları: tasarım
- cards.rs
- stream.py
- hub.ts
- .render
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
- admin/Billing.tsx
- sessions.ts
- video.rs
- scripts/setup.ts
- src/billing.ts
- src/push.ts
- Base.astro
- Input
- pricing.astro
- compilerOptions
- streamer/agent.ts
- i18n.rs
- desktop.ts
- Demo.astro
- Room.tsx
- Night.tsx
- roles.ts
- .render
- Subscription.tsx
- src/index.ts
- Open Party — Mimari
- Avatar
- Legal.astro
- engine.rs
- storage.ts
- c
- picker.rs
- relay.ts
- room/settings.rs
- tf
- .render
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
- XAttrs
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
- build.mjs
- .render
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
- .face
- .fill
- time.rs
- linux_macos/mod.rs
- scripts/i18n.ts
- Room
- tell.rs
- .status
- shell.rs
- sounds.rs
- .dock
- pics.rs
- Do
- Side
- Open Party
- Picker
- lib.rs
- Route
- kit.ts
- src/billing.rs
- .render
- mouse.rs
- prefs.rs
- Open Party — Güven modeli ve gizlilik sınırları
- T
- room/bar.rs
- util.rs
- Tone
- ref_node_fs
- stage.rs
- error.rs
- Tunnel
- voice.rs
- app_icon.ts
- macos.rs
- devDependencies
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
- `4. Site çalışanı rolleri` --references--> `before()`  [INFERRED]
  docs/design/plan-rol-sistemi.md → apps/site/src/scripts/setup.ts
- `Run it yourself` --references--> `full()`  [INFERRED]
  README.md → apps/web/src/i18n/index.ts
- `2. Planın kimde olduğu: tek geçmiş tablosu` --references--> `source()`  [INFERRED]
  docs/design/plan-rol-sistemi.md → apps/web/src/views/admin/Billing.tsx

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

## Communities (149 total, 21 thin omitted)

### Community 0 - "worker/agent.ts"
Cohesion: 0.13
Nodes (23): browserExited(), crashed, crashedAt, drain(), ent(), fetch(), freeDisplay(), json() (+15 more)

### Community 1 - "tt"
Cohesion: 0.05
Nodes (33): enter_label(), find(), tt(), Value, Draft, feed(), first_link(), host() (+25 more)

### Community 2 - "Plan, rol ve kullanıcı ayrıntıları: tasarım"
Cohesion: 0.15
Nodes (12): 1. Plan kataloğu, 2. Planın kimde olduğu: tek geçmiş tablosu, 3. Kullanım ölçümü ve sınırlar, 4. Site çalışanı rolleri, 5. Oda rolleri, 6. Yönetim panelinde kullanıcı sayfası, 7. Geçiş yolu, 8. Şimdilik yapılmayacaklar (+4 more)

### Community 3 - "cards.rs"
Cohesion: 0.03
Nodes (41): badge(), BADGES, high(), HIGH, OURS, InputEvent, Blur, Change (+33 more)

### Community 4 - "stream.py"
Cohesion: 0.06
Nodes (35): add_peer(), make_offer(), done(), go(), on_state(), clip_get(), clip_set(), emit() (+27 more)

### Community 5 - "hub.ts"
Cohesion: 0.06
Nodes (58): beginStream(), bin(), byId, byPeer, byRoom, closeStream(), COLORS, drivers (+50 more)

### Community 6 - ".render"
Cohesion: 0.26
Nodes (3): Create, Regions, tone()

### Community 7 - "c"
Cohesion: 0.03
Nodes (99): bar(), ping(), alarm(), AMBER, area(), Assets, base(), BG (+91 more)

### Community 8 - "mail.ts"
Cohesion: 0.05
Nodes (65): better-auth, typescript, name, private, type, esc(), Field, fill() (+57 more)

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
Cohesion: 0.07
Nodes (18): a_picture_without_a_number_gets_one(), codec(), connect(), Ev, Ice, Negotiate, State, Stream (+10 more)

### Community 13 - "scripts"
Cohesion: 0.20
Nodes (9): name, private, scripts, dev:server, dev:site, dev:web, smoke, typecheck (+1 more)

### Community 16 - "smoke.ts"
Cohesion: 0.14
Nodes (11): A, B, bad(), BASE, Client, must(), ok(), ORIGIN (+3 more)

### Community 17 - "web/package.json"
Cohesion: 0.05
Nodes (39): ignoreScripts, better-auth, @fontsource-variable/dm-sans, motion, typescript, name, packageManager, private (+31 more)

### Community 18 - "manifest.json"
Cohesion: 0.15
Nodes (12): browser_specific_settings, gecko, chrome_settings_overrides, homepage, chrome_url_overrides, newtab, description, id (+4 more)

### Community 20 - "admin/Billing.tsx"
Cohesion: 0.11
Nodes (25): PolarLogo(), B, can(), Ev, GROUP, ManualLink(), More(), Muted() (+17 more)

### Community 21 - "sessions.ts"
Cohesion: 0.07
Nodes (70): openReview(), startOrJoin(), ownerLimits(), snapQ(), roomOpened(), effective(), endLocked(), endSession() (+62 more)

### Community 22 - "video.rs"
Cohesion: 0.14
Nodes (7): Unit, Ask, Key, Useless, Count, PATIENCE, Video

### Community 23 - "scripts/setup.ts"
Cohesion: 0.14
Nodes (38): ALL, Answers, codeWorks(), commandOf(), dbOf(), dbProblem(), domainOf(), importOf() (+30 more)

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
Nodes (5): Input, joins(), keys(), Lines, shape()

### Community 28 - "pricing.astro"
Cohesion: 0.08
Nodes (32): BASE(), Download, freePlan(), get(), kept, Limits, Plan, plansForSale() (+24 more)

### Community 29 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 30 - "streamer/agent.ts"
Cohesion: 0.17
Nodes (16): Cfg, clampCfg(), close(), ctls, fetch(), json(), launch(), message() (+8 more)

### Community 31 - "i18n.rs"
Cohesion: 0.17
Nodes (11): EN, keep_words(), langs(), load(), locale(), Now, NOW, now() (+3 more)

### Community 32 - "desktop.ts"
Cohesion: 0.12
Nodes (27): roomAccess(), addDevice(), approveLink(), collectToken(), desktopRooms(), Device, deviceOf(), devicesOf() (+19 more)

### Community 33 - "Demo.astro"
Cohesion: 0.07
Nodes (35): building, Props, chat, crew, Props, [queue, polls, breaks, point], stops, votes (+27 more)

### Community 34 - "Room.tsx"
Cohesion: 0.03
Nodes (129): AvatarImage(), Avatar(), Icon(), useMedia(), useNarrow(), ScrollArea(), ScrollBar(), full() (+121 more)

### Community 35 - "Night.tsx"
Cohesion: 0.14
Nodes (31): Answer, ANSWERS, clock(), dayMonth(), dayName(), daysTo(), local(), midnight() (+23 more)

### Community 36 - "roles.ts"
Cohesion: 0.06
Nodes (80): hasRole(), listUsers(), adminBilling(), apply(), billingOf(), check(), freePlan(), metrics() (+72 more)

### Community 37 - ".render"
Cohesion: 0.11
Nodes (21): Bad, agree_box(), Auth, entry(), frame(), legal(), light(), Mode (+13 more)

### Community 38 - "Subscription.tsx"
Cohesion: 0.05
Nodes (121): ask(), CreateRoom(), AutoHeight(), EASE, Fade(), lastPath, Swap(), Locks (+113 more)

### Community 39 - "src/index.ts"
Cohesion: 0.05
Nodes (45): auth, AuthUser, LOGGED, mail(), social, polarWebhook(), verifySignature(), dropDevice() (+37 more)

### Community 40 - "Open Party — Mimari"
Cohesion: 0.20
Nodes (7): Akış, Bilinçli sınırlar (dürüst notlar), Durum (Redis), Open Party — Mimari, Referans repodan alınanlar (voilabs/encriva-search, AGPL-3.0), Servisler, Ölçek

### Community 41 - "Avatar"
Cohesion: 0.08
Nodes (52): AskHost(), Req, waiting, AddFriend(), FriendsButton, FriendsRail(), List(), ReportHost() (+44 more)

### Community 42 - "Legal.astro"
Cohesion: 0.10
Nodes (19): Props, rows, DATA, Props, operator, signIns(), Cat, Dict (+11 more)

### Community 43 - "engine.rs"
Cohesion: 0.18
Nodes (10): Cmd, Lend, Stop, Event, Lend, Traffic, lend(), Lent (+2 more)

### Community 44 - "storage.ts"
Cohesion: 0.05
Nodes (53): body, [email, kind = 'active'], end, ev, sig, Access, addMember(), Member (+45 more)

### Community 45 - "c"
Cohesion: 0.08
Nodes (38): loc(), dim(), rise(), group(), skel(), address(), At, Home (+30 more)

### Community 46 - "picker.rs"
Cohesion: 0.15
Nodes (10): ALL, by_id(), BY_ID, CATS, Em, head(), is_emoji(), only_emoji() (+2 more)

### Community 47 - "relay.ts"
Cohesion: 0.15
Nodes (11): DOWN, letGo(), PORTS, Relay, socksTarget(), startRelay(), Stream, TAKEN_BACK (+3 more)

### Community 48 - "room/settings.rs"
Cohesion: 0.09
Nodes (10): limitless(), seats(), choices(), alive(), asked(), gave(), Invite, invite() (+2 more)

### Community 49 - "tf"
Cohesion: 0.09
Nodes (18): line(), ask_poll(), ask_wheel(), disc(), DISC, draw_disc(), ease(), last_angle() (+10 more)

### Community 50 - ".render"
Cohesion: 0.24
Nodes (4): Plan, plan(), quick(), Ticket

### Community 51 - "Call"
Cohesion: 0.08
Nodes (21): Call, In, Cam, Do, Key, Mic, Shot, Sound (+13 more)

### Community 52 - "routes.ts"
Cohesion: 0.07
Nodes (66): like(), listRooms(), logAdmin(), overview(), readLog(), reviewable(), roomReview(), started (+58 more)

### Community 53 - "Trackpad"
Cohesion: 0.14
Nodes (11): clamp(), DBL_MS, DBL_PX, HOLD_MS, LONG_MS, Phase, Send, SENS (+3 more)

### Community 54 - "tray.rs"
Cohesion: 0.10
Nodes (6): keep_room(), kept(), kept_room(), NAME, RUN, TITLE

### Community 55 - "server.mjs"
Cohesion: 0.14
Nodes (16): keyOf(), nameOf(), partsOf(), dokployAt(), files, LANGS, languageOf(), listed (+8 more)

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
Nodes (27): dependencies, astro, astro-icon, @astrojs/node, country-flag-icons, @fontsource/instrument-serif, @fontsource-variable/dm-sans, @fontsource-variable/gabarito (+19 more)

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
Nodes (23): device(), Inner, named(), open(), quiet(), RATE, run(), soft() (+15 more)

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
Cohesion: 0.07
Nodes (26): rows(), rows_as(), setting(), setting_as(), data(), AT, code_list(), Codes (+18 more)

### Community 70 - "cn"
Cohesion: 0.03
Nodes (116): btn(), rowCls(), Avatar(), AvatarBadge(), AvatarFallback(), AvatarGroup(), AvatarGroupCount(), Badge() (+108 more)

### Community 71 - "friends.rs"
Cohesion: 0.13
Nodes (23): activity(), add(), added(), Adder, adder(), call(), Card, card() (+15 more)

### Community 72 - "camera.rs"
Cohesion: 0.04
Nodes (30): a_face_survives_the_trip(), begin(), Camera, cameras(), Drawn, Encoder, Eyes, Drawn (+22 more)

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
Cohesion: 0.18
Nodes (6): files(), names, out, phs, src, web

### Community 84 - "build.mjs"
Cohesion: 0.21
Nodes (12): ALL, composeFor(), file(), namesOf(), near, PARTS, templateFor(), templateOf() (+4 more)

### Community 86 - "net.rs"
Cohesion: 0.08
Nodes (24): api_url(), bg(), bg_drop(), Body, File, Json, None, enc() (+16 more)

### Community 88 - "Shell"
Cohesion: 0.20
Nodes (9): in_window(), lender(), Settings, Shell, sign_out(), speak(), t_open(), t_quit() (+1 more)

### Community 89 - "react"
Cohesion: 0.03
Nodes (104): nextConfig, AdminLayout(), LegalPage(), SitePage(), StoragePage(), AppLayout(), ShellLayout(), OLD (+96 more)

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
Nodes (27): MailPage(), LangInput(), toMap(), useLangs(), BASE, dict, fetchDict(), joinLangs() (+19 more)

### Community 95 - "api"
Cohesion: 0.03
Nodes (206): LanguagesPage(), NotificationsPage(), confirmAsk(), Table(), TableSkeleton(), Td(), Tr(), REASONS (+198 more)

### Community 97 - "Room"
Cohesion: 0.08
Nodes (3): Float, Ping, Room

### Community 98 - "install.sh"
Cohesion: 0.16
Nodes (36): after(), ask(), backup(), can_ask(), dc(), die(), dl(), fetch() (+28 more)

### Community 99 - ".face"
Cohesion: 0.19
Nodes (3): CallSet, Room, spring()

### Community 100 - ".fill"
Cohesion: 0.67
Nodes (3): Line, Cells, Head

### Community 101 - "time.rs"
Cohesion: 0.08
Nodes (19): percent(), turkish(), at(), clock(), date(), day_month(), day_name(), DAYS (+11 more)

### Community 102 - "linux_macos/mod.rs"
Cohesion: 0.13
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

### Community 106 - ".status"
Cohesion: 0.17
Nodes (11): Do, Reconnect, Reload, Start, Ws, Kind, Reconnect, Stop (+3 more)

### Community 107 - "shell.rs"
Cohesion: 0.11
Nodes (31): Ask, ask(), ask_as(), busy(), call(), close(), confirm(), Data (+23 more)

### Community 109 - "sounds.rs"
Cohesion: 0.13
Nodes (12): draw(), every_sound_is_heard(), name(), RATE, Sheet, SOUNDS, TAU, Wave (+4 more)

### Community 110 - ".dock"
Cohesion: 0.18
Nodes (6): Item, retitle(), Toast, toast(), toast_as(), toast_two()

### Community 111 - "pics.rs"
Cohesion: 0.11
Nodes (15): bgra(), critter(), CRITTERS, decode(), DRAWN, KEEP, limits(), makes_pictures_smaller_and_turns_colours() (+7 more)

### Community 112 - "Do"
Cohesion: 0.22
Nodes (9): Do, Cam, Close, Join, Leave, Mic, Msg, Prefs (+1 more)

### Community 113 - "Side"
Cohesion: 0.12
Nodes (22): Inside, Items, View, Look, Bare, Menu, Select, menu_as() (+14 more)

### Community 114 - "Open Party"
Cohesion: 0.22
Nodes (9): Desktop app, Development, How it fits together, License, Looking after it, Open Party, Run it yourself, Settings (+1 more)

### Community 115 - "Picker"
Cohesion: 0.15
Nodes (8): Media, Picker, recent(), remember(), Tab, Emoji, Gifs, Stickers

### Community 117 - "lib.rs"
Cohesion: 0.17
Nodes (6): File, FileExt, get(), list(), remove(), set()

### Community 118 - "Route"
Cohesion: 0.14
Nodes (16): name_of(), after(), go(), Room, open_link(), Route, Discover, Home (+8 more)

### Community 119 - "kit.ts"
Cohesion: 0.29
Nodes (6): block, main, pill, press, tile, white

### Community 120 - "src/billing.rs"
Cohesion: 0.47
Nodes (10): could_be_better(), fps(), hours(), mine(), NOLIMIT, opts(), quality(), top() (+2 more)

### Community 121 - ".render"
Cohesion: 0.25
Nodes (3): Home, LendCard, touch()

### Community 122 - "mouse.rs"
Cohesion: 0.26
Nodes (4): at(), CAN, Lock, put()

### Community 123 - "prefs.rs"
Cohesion: 0.27
Nodes (7): ALL, file(), folder(), get(), num(), on(), set()

### Community 124 - "Open Party — Güven modeli ve gizlilik sınırları"
Cohesion: 0.18
Nodes (11): 1. Trafik nereden geçer, 2. Sunucu işletmecisi neyi görebilir, 3. Ne saklanır, ne saklanmaz, 4. Ağ korumaları, 5. İzolasyon sınırları, 6. İşletmeci kontrol listesi, 7. Güvenlik açığı bildirimi, Geçici (Redis, bellekte) (+3 more)

### Community 126 - "room/bar.rs"
Cohesion: 0.07
Nodes (15): b2(), DEEP, Full, go(), Line, mark(), More, Reactions (+7 more)

### Community 127 - "util.rs"
Cohesion: 0.14
Nodes (3): about(), main(), quoted()

### Community 128 - "Tone"
Cohesion: 0.33
Nodes (6): Tone, Bad, Brand, Good, Plain, Warn

### Community 129 - "ref_node_fs"
Cohesion: 0.29
Nodes (3): bad, dist, pages

### Community 130 - "stage.rs"
Cohesion: 0.09
Nodes (11): Screen, EDGE, H, Hands, inside(), Lens, LENS, Light (+3 more)

### Community 133 - "voice.rs"
Cohesion: 0.08
Nodes (10): chance(), Conn, KEY, Line, local(), Phase, Joining, Off (+2 more)

### Community 134 - "app_icon.ts"
Cohesion: 0.33
Nodes (5): head, paths, png(), sizes, svg()

### Community 136 - "macos.rs"
Cohesion: 0.38
Nodes (9): fgetxattr(), flistxattr(), fremovexattr(), fsetxattr(), lgetxattr(), llistxattr(), lremovexattr(), lsetxattr() (+1 more)

### Community 137 - "devDependencies"
Cohesion: 0.18
Nodes (10): devDependencies, drizzle-kit, @types/bun, @types/nodemailer, typescript, scripts, db:generate, dev (+2 more)

### Community 139 - "linux.rs"
Cohesion: 0.46
Nodes (8): fgetxattr(), flistxattr(), fremovexattr(), fsetxattr(), lgetxattr(), llistxattr(), lremovexattr(), lsetxattr()

### Community 140 - "unsupported.rs"
Cohesion: 0.19
Nodes (6): get_fd(), list_fd(), list_path(), remove_fd(), set_fd(), XAttrs

### Community 143 - "session.ts"
Cohesion: 0.18
Nodes (11): metadata, RootLayout(), viewport, RootShell, env, publicConfig, trim(), getSession (+3 more)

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

## Knowledge Gaps
- **161 isolated node(s):** `openparty-desktop`, `Lend`, `Stop`, `Lend`, `Traffic` (+156 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1452 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **21 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Value` connect `tt` to `cards.rs`, `voice.rs`, `.render`, `rtc.rs`, `i18n.rs`, `.render`, `c`, `picker.rs`, `room/settings.rs`, `tf`, `.render`, `Call`, `audio.rs`, `tt`, `friends.rs`, `client.rs`, `.render`, `net.rs`, `Shell`, `Room`, `.face`, `time.rs`, `tell.rs`, `shell.rs`, `Do`, `Picker`, `src/billing.rs`, `.render`, `prefs.rs`, `room/bar.rs`?**
  _High betweenness centrality (0.065) - this node is a cross-community bridge._
- **Are the 179 inferred relationships involving `tt()` (e.g. with `name_of()` and `fps()`) actually correct?**
  _`tt()` has 179 INFERRED edges - model-reasoned connections that need verification._
- **What connects `openparty-desktop`, `Lend`, `Stop` to the rest of the system?**
  _161 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `worker/agent.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.13105413105413105 - nodes in this community are weakly interconnected._
- **Why does `tt()` connect `tt` to `stage.rs`, `cards.rs`, `.render`, `c`, `i18n.rs`, `.render`, `c`, `room/settings.rs`, `tf`, `.render`, `tt`, `friends.rs`, `.render`, `net.rs`, `Shell`, `Room`, `.face`, `time.rs`, `Room`, `.status`, `sounds.rs`, `Picker`, `Route`, `src/billing.rs`, `.render`, `room/bar.rs`?**
  _High betweenness centrality (0.017) - this node is a cross-community bridge._
- **Should `tt` be split into smaller, more focused modules?**
  _Cohesion score 0.05049368828896388 - nodes in this community are weakly interconnected._
- **Why does `tt()` connect `Avatar` to `Room.tsx`, `Night.tsx`, `Subscription.tsx`, `cn`, `admin/Billing.tsx`, `api`, `react`, `i18n/index.ts`, `Voice`?**
  _High betweenness centrality (0.015) - this node is a cross-community bridge._