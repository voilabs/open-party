# Graph Report - open-watch  (2026-12-27)

## Corpus Check
- 404 files · ~466,086 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 55 file(s) not represented in the graph (top: (none) 19, .ico 10, .ttf 7)

## Summary
- 5035 nodes · 16195 edges · 151 communities (123 shown, 28 thin omitted)
- Extraction: 93% EXTRACTED · 7% INFERRED · 0% AMBIGUOUS · INFERRED: 1143 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `55ab951a`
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
- Roles.tsx
- sessions.ts
- video.rs
- scripts/setup.ts
- src/billing.ts
- src/push.ts
- Base.astro
- input.rs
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
- radix.tsx
- relay.ts
- room/settings.rs
- tf
- mic.rs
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
- Auth.tsx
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
- time.rs
- linux_macos/mod.rs
- scripts/i18n.ts
- Room
- tell.rs
- room/mod.rs
- shell.rs
- sounds.rs
- .dock
- pics.rs
- Cut
- Side
- Open Party
- picker.rs
- .render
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
- shape
- voice.rs
- app_icon.ts
- macos.rs
- devDependencies
- Stateful<Div>
- linux.rs
- unsupported.rs
- proxy.ts
- session.ts
- Tray
- Win
- eslint.config.mjs
- pack.sh
- sys/mod.rs
- xattr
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
- `2. Planın kimde olduğu: tek geçmiş tablosu` --references--> `source()`  [INFERRED]
  docs/design/plan-rol-sistemi.md → apps/web/src/views/admin/Billing.tsx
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
- 4-file cycle: `apps/desktop/src/i18n.rs -> apps/desktop/src/room/voice.rs -> apps/desktop/src/room/client.rs -> apps/desktop/src/net.rs -> apps/desktop/src/i18n.rs`
- 5-file cycle: `apps/desktop/src/kit.rs -> apps/desktop/src/pics.rs -> apps/desktop/src/net.rs -> apps/desktop/src/shell.rs -> apps/desktop/src/lend.rs -> apps/desktop/src/kit.rs`
- 5-file cycle: `apps/desktop/src/engine.rs -> apps/desktop/src/room/client.rs -> apps/desktop/src/net.rs -> apps/desktop/src/shell.rs -> apps/desktop/src/lend.rs -> apps/desktop/src/engine.rs`
- 5-file cycle: `apps/desktop/src/i18n.rs -> apps/desktop/src/room/voice.rs -> apps/desktop/src/room/client.rs -> apps/desktop/src/rtc.rs -> apps/desktop/src/net.rs -> apps/desktop/src/i18n.rs`

## Communities (151 total, 28 thin omitted)

### Community 0 - "worker/agent.ts"
Cohesion: 0.13
Nodes (23): browserExited(), crashed, crashedAt, drain(), ent(), fetch(), freeDisplay(), json() (+15 more)

### Community 1 - "tt"
Cohesion: 0.05
Nodes (26): Draft, feed(), first_link(), host(), hue(), jpeg(), Known, label() (+18 more)

### Community 2 - "Plan, rol ve kullanıcı ayrıntıları: tasarım"
Cohesion: 0.15
Nodes (12): 1. Plan kataloğu, 2. Planın kimde olduğu: tek geçmiş tablosu, 3. Kullanım ölçümü ve sınırlar, 4. Site çalışanı rolleri, 5. Oda rolleri, 6. Yönetim panelinde kullanıcı sayfası, 7. Geçiş yolu, 8. Şimdilik yapılmayacaklar (+4 more)

### Community 3 - "cards.rs"
Cohesion: 0.03
Nodes (44): badge(), BADGES, bar(), high(), HIGH, OURS, InputEvent, Blur (+36 more)

### Community 4 - "stream.py"
Cohesion: 0.06
Nodes (35): add_peer(), make_offer(), done(), go(), on_state(), clip_get(), clip_set(), emit() (+27 more)

### Community 5 - "hub.ts"
Cohesion: 0.06
Nodes (59): beginStream(), bin(), byId, byPeer, byRoom, closeStream(), COLORS, drivers (+51 more)

### Community 6 - ".render"
Cohesion: 0.17
Nodes (4): Create, open(), Regions, tone()

### Community 7 - "c"
Cohesion: 0.04
Nodes (93): activity(), dot(), loc(), alarm(), AMBER, area(), Assets, avatar() (+85 more)

### Community 8 - "mail.ts"
Cohesion: 0.05
Nodes (65): better-auth, typescript, name, private, type, eachLang(), langParts(), pickLang() (+57 more)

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

### Community 20 - "Roles.tsx"
Cohesion: 0.06
Nodes (60): Command(), CommandEmpty(), CommandGroup(), CommandInput(), CommandItem(), CommandList(), CommandSeparator(), MultiOption (+52 more)

### Community 21 - "sessions.ts"
Cohesion: 0.08
Nodes (63): startOrJoin(), ownerLimits(), endLocked(), endSession(), ensureSession(), feed(), FeedEv, getSession() (+55 more)

### Community 22 - "video.rs"
Cohesion: 0.14
Nodes (7): Unit, Ask, Key, Useless, Count, PATIENCE, Video

### Community 23 - "scripts/setup.ts"
Cohesion: 0.14
Nodes (38): ALL, Answers, codeWorks(), commandOf(), dbOf(), dbProblem(), domainOf(), importOf() (+30 more)

### Community 24 - "src/billing.ts"
Cohesion: 0.06
Nodes (75): userDetail(), addCardUrl(), Addr, asCustomer(), billingDetails(), billingEnabled(), BillingError, billingOf() (+67 more)

### Community 25 - "src/push.ts"
Cohesion: 0.08
Nodes (41): mailAdmin(), mailReady(), verifyRequired(), AHEAD, Answer, answerNight(), ANSWERS, dropNight() (+33 more)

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

### Community 31 - "i18n.rs"
Cohesion: 0.13
Nodes (15): EN, fill(), find(), keep_words(), langs(), load(), locale(), Now (+7 more)

### Community 32 - "desktop.ts"
Cohesion: 0.12
Nodes (28): roomAccess(), addDevice(), approveLink(), collectToken(), desktopRooms(), Device, deviceOf(), devicesOf() (+20 more)

### Community 33 - "Demo.astro"
Cohesion: 0.07
Nodes (35): building, Props, chat, crew, Props, [queue, polls, breaks, point], stops, votes (+27 more)

### Community 34 - "Room.tsx"
Cohesion: 0.03
Nodes (154): Checkbox(), Icon(), pick(), tt(), Emoji(), emojify(), graphemes(), isEmoji() (+146 more)

### Community 35 - "Night.tsx"
Cohesion: 0.14
Nodes (30): Answer, ANSWERS, clock(), dayMonth(), dayName(), daysTo(), local(), midnight() (+22 more)

### Community 36 - "roles.ts"
Cohesion: 0.06
Nodes (72): hasRole(), like(), listRooms(), listUsers(), overview(), readLog(), started, auth (+64 more)

### Community 37 - ".render"
Cohesion: 0.10
Nodes (24): t(), Bad, net(), agree_box(), Auth, entry(), frame(), legal() (+16 more)

### Community 38 - "Subscription.tsx"
Cohesion: 0.05
Nodes (92): ask(), AskHost(), Req, waiting, Birds(), AutoHeight(), EASE, Fade() (+84 more)

### Community 39 - "src/index.ts"
Cohesion: 0.05
Nodes (45): AuthUser, LOGGED, mail(), social, polarWebhook(), verifySignature(), dropDevice(), tunnelHandlers (+37 more)

### Community 40 - "Open Party — Mimari"
Cohesion: 0.20
Nodes (7): Akış, Bilinçli sınırlar (dürüst notlar), Durum (Redis), Open Party — Mimari, Referans repodan alınanlar (voilabs/encriva-search, AGPL-3.0), Servisler, Ölçek

### Community 41 - "Avatar"
Cohesion: 0.10
Nodes (41): AddFriend(), FriendsButton, FriendsRail(), List(), Drawer(), DrawerContent(), DrawerDescription(), DrawerFooter() (+33 more)

### Community 42 - "Legal.astro"
Cohesion: 0.10
Nodes (19): Props, rows, DATA, Props, operator, signIns(), Cat, Dict (+11 more)

### Community 43 - "engine.rs"
Cohesion: 0.16
Nodes (10): Cmd, Lend, Stop, Event, Lend, Traffic, lend(), Lent (+2 more)

### Community 44 - "storage.ts"
Cohesion: 0.06
Nodes (52): body, [email, kind = 'active'], end, ev, sig, Access, Member, memberCount() (+44 more)

### Community 45 - "c"
Cohesion: 0.08
Nodes (36): hours(), tt(), turkish(), skel(), data(), address(), At, Home (+28 more)

### Community 46 - "radix.tsx"
Cohesion: 0.06
Nodes (40): ContextMenu(), ContextMenuCheckboxItem(), ContextMenuContent(), ContextMenuItem(), ContextMenuLabel(), ContextMenuRadioItem(), ContextMenuSeparator(), ContextMenuShortcut() (+32 more)

### Community 47 - "relay.ts"
Cohesion: 0.13
Nodes (12): DOWN, letGo(), PORTS, Relay, socksTarget(), startRelay(), Stream, TAKEN_BACK (+4 more)

### Community 48 - "room/settings.rs"
Cohesion: 0.10
Nodes (12): enter_label(), Value, said(), alive(), asked(), gave(), Invite, invite() (+4 more)

### Community 49 - "tf"
Cohesion: 0.08
Nodes (27): ping(), tf(), line(), wh(), arc(), ask_poll(), ask_wheel(), card() (+19 more)

### Community 50 - "mic.rs"
Cohesion: 0.10
Nodes (12): device(), any_rate_becomes_48k(), Bit, Far, Gone, Near, echo_goes(), Mic (+4 more)

### Community 51 - "Call"
Cohesion: 0.10
Nodes (19): Call, In, Cam, Do, Key, Mic, Shot, Sound (+11 more)

### Community 52 - "routes.ts"
Cohesion: 0.07
Nodes (67): addMember(), logAdmin(), reviewable(), roomReview(), getUser(), metrics(), addExpense(), CATEGORIES (+59 more)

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
Nodes (11): RoomClient, warmRtc(), CAM, Conn, DEFAULTS, Meter, share(), Voice (+3 more)

### Community 58 - "bsd.rs"
Cohesion: 0.14
Nodes (24): extattr_delete_fd(), extattr_delete_link(), extattr_get_fd(), extattr_get_link(), extattr_list_fd(), extattr_list_link(), EXTATTR_NAMESPACE_NAMES, EXTATTR_NAMESPACE_SYSTEM (+16 more)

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
Cohesion: 0.07
Nodes (29): back(), group(), head(), mark(), nav(), rows(), rows_as(), setting() (+21 more)

### Community 70 - "cn"
Cohesion: 0.05
Nodes (87): CreateRoom(), Swap(), Locks, useLocks(), Avatar(), AvatarBadge(), AvatarFallback(), AvatarGroup() (+79 more)

### Community 71 - "Auth.tsx"
Cohesion: 0.13
Nodes (26): Page(), Page(), Page(), LEGAL, lang, acceptTerms(), siteUrl(), app() (+18 more)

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
Cohesion: 0.05
Nodes (42): add(), added(), Adder, adder(), call(), Card, card(), card_hover() (+34 more)

### Community 88 - "Shell"
Cohesion: 0.25
Nodes (7): in_window(), lender(), Shell, speak(), t_open(), t_quit(), t_stop()

### Community 89 - "react"
Cohesion: 0.04
Nodes (76): nextConfig, AdminLayout(), LegalPage(), SitePage(), StoragePage(), AppLayout(), ShellLayout(), OLD (+68 more)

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
Cohesion: 0.11
Nodes (26): MailPage(), LangInput(), toMap(), useLangs(), BASE, dict, fetchDict(), joinLangs() (+18 more)

### Community 95 - "api"
Cohesion: 0.04
Nodes (180): LanguagesPage(), NotificationsPage(), confirmAsk(), PolarLogo(), Table(), TableSkeleton(), Td(), Tr() (+172 more)

### Community 98 - "install.sh"
Cohesion: 0.16
Nodes (36): after(), ask(), backup(), can_ask(), dc(), die(), dl(), fetch() (+28 more)

### Community 101 - "time.rs"
Cohesion: 0.09
Nodes (17): at(), clock(), date(), day_month(), day_name(), DAYS, days_to(), iso() (+9 more)

### Community 102 - "linux_macos/mod.rs"
Cohesion: 0.13
Nodes (12): get_fd(), get_path(), list_fd(), list_path(), remove_fd(), remove_path(), set_fd(), set_path() (+4 more)

### Community 103 - "scripts/i18n.ts"
Cohesion: 0.17
Nodes (12): CALL, collect(), files(), keyQuote(), loose, NOT_KEYS, P(), quote() (+4 more)

### Community 104 - "Room"
Cohesion: 0.18
Nodes (3): dom(), number(), Room

### Community 105 - "tell.rs"
Cohesion: 0.11
Nodes (17): me_id(), allowed(), first(), forget(), hears_what_changed(), HOUR, ID, key() (+9 more)

### Community 106 - "room/mod.rs"
Cohesion: 0.10
Nodes (12): Do, Reconnect, Reload, Start, Ws, Float, Kind, Reconnect (+4 more)

### Community 107 - "shell.rs"
Cohesion: 0.10
Nodes (36): Ask, ask(), ask_as(), busy(), call(), close(), confirm(), Data (+28 more)

### Community 109 - "sounds.rs"
Cohesion: 0.13
Nodes (13): draw(), every_sound_is_heard(), name(), play(), RATE, Sheet, SOUNDS, TAU (+5 more)

### Community 110 - ".dock"
Cohesion: 0.16
Nodes (3): Item, Settings, sign_out()

### Community 111 - "pics.rs"
Cohesion: 0.10
Nodes (17): hex(), bgra(), critter(), CRITTERS, decode(), DRAWN, KEEP, limits() (+9 more)

### Community 113 - "Side"
Cohesion: 0.15
Nodes (22): hover_card(), Inside, Items, View, Look, Bare, Menu, Select (+14 more)

### Community 114 - "Open Party"
Cohesion: 0.20
Nodes (10): full(), Desktop app, Development, How it fits together, License, Looking after it, Open Party, Run it yourself (+2 more)

### Community 115 - "picker.rs"
Cohesion: 0.08
Nodes (22): ALL, by_id(), BY_ID, CATS, Em, head(), is_emoji(), Line (+14 more)

### Community 116 - ".render"
Cohesion: 0.20
Nodes (3): Screen, picture(), Small

### Community 117 - "lib.rs"
Cohesion: 0.16
Nodes (6): File, FileExt, get(), list(), remove(), set()

### Community 118 - "Route"
Cohesion: 0.14
Nodes (16): name_of(), after(), go(), Room, open_link(), Route, Discover, Home (+8 more)

### Community 119 - "kit.ts"
Cohesion: 0.29
Nodes (6): block, main, pill, press, tile, white

### Community 120 - "src/billing.rs"
Cohesion: 0.42
Nodes (11): could_be_better(), fps(), limitless(), mine(), NOLIMIT, opts(), quality(), seats() (+3 more)

### Community 121 - ".render"
Cohesion: 0.25
Nodes (3): Home, LendCard, touch()

### Community 123 - "prefs.rs"
Cohesion: 0.27
Nodes (7): ALL, file(), folder(), get(), num(), on(), set()

### Community 124 - "Open Party — Güven modeli ve gizlilik sınırları"
Cohesion: 0.18
Nodes (11): 1. Trafik nereden geçer, 2. Sunucu işletmecisi neyi görebilir, 3. Ne saklanır, ne saklanmaz, 4. Ağ korumaları, 5. İzolasyon sınırları, 6. İşletmeci kontrol listesi, 7. Güvenlik açığı bildirimi, Geçici (Redis, bellekte) (+3 more)

### Community 126 - "room/bar.rs"
Cohesion: 0.08
Nodes (13): b2(), DEEP, Full, go(), Line, More, Reactions, Resize (+5 more)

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
Cohesion: 0.11
Nodes (8): EDGE, H, Hands, inside(), Lens, LENS, Light, W

### Community 133 - "voice.rs"
Cohesion: 0.05
Nodes (21): chance(), Conn, Do, Cam, Close, Join, Leave, Mic (+13 more)

### Community 134 - "app_icon.ts"
Cohesion: 0.33
Nodes (5): head, paths, png(), sizes, svg()

### Community 136 - "macos.rs"
Cohesion: 0.38
Nodes (9): fgetxattr(), flistxattr(), fremovexattr(), fsetxattr(), lgetxattr(), llistxattr(), lremovexattr(), lsetxattr() (+1 more)

### Community 137 - "devDependencies"
Cohesion: 0.09
Nodes (19): dependencies, better-auth, drizzle-orm, elysia, ioredis, nodemailer, postgres, @vercel/blob (+11 more)

### Community 138 - "Stateful<Div>"
Cohesion: 0.24
Nodes (3): Dis, Stateful<Div>, Tips

### Community 139 - "linux.rs"
Cohesion: 0.46
Nodes (8): fgetxattr(), flistxattr(), fremovexattr(), fsetxattr(), lgetxattr(), llistxattr(), lremovexattr(), lsetxattr()

### Community 140 - "unsupported.rs"
Cohesion: 0.21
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

### Community 153 - "Ask"
Cohesion: 0.50
Nodes (4): Ask, Quit, Show, Stop

### Community 154 - "wide"
Cohesion: 0.50
Nodes (4): light_taskbar(), start_with_computer(), starts_with_computer(), wide()

## Knowledge Gaps
- **161 isolated node(s):** `openparty-desktop`, `Lend`, `Stop`, `Lend`, `Traffic` (+156 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1453 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **28 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Value` connect `room/settings.rs` to `tt`, `cards.rs`, `voice.rs`, `.render`, `c`, `rtc.rs`, `video.rs`, `i18n.rs`, `.render`, `c`, `tf`, `Call`, `tt`, `client.rs`, `.render`, `net.rs`, `Shell`, `Room`, `time.rs`, `tell.rs`, `room/mod.rs`, `shell.rs`, `picker.rs`, `src/billing.rs`, `.render`, `prefs.rs`, `room/bar.rs`?**
  _High betweenness centrality (0.066) - this node is a cross-community bridge._
- **Are the 179 inferred relationships involving `tt()` (e.g. with `name_of()` and `fps()`) actually correct?**
  _`tt()` has 179 INFERRED edges - model-reasoned connections that need verification._
- **What connects `openparty-desktop`, `Lend`, `Stop` to the rest of the system?**
  _161 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `worker/agent.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.13105413105413105 - nodes in this community are weakly interconnected._
- **Why does `tt()` connect `c` to `tt`, `cards.rs`, `.render`, `c`, `i18n.rs`, `.render`, `room/settings.rs`, `tf`, `tt`, `.render`, `net.rs`, `Room`, `.face`, `time.rs`, `Room`, `sounds.rs`, `.dock`, `picker.rs`, `.render`, `Route`, `src/billing.rs`, `.render`, `room/bar.rs`?**
  _High betweenness centrality (0.017) - this node is a cross-community bridge._
- **Should `tt` be split into smaller, more focused modules?**
  _Cohesion score 0.04897025171624714 - nodes in this community are weakly interconnected._
- **Why does `tf()` connect `tf` to `tt`, `cards.rs`, `.render`, `c`, `i18n.rs`, `.render`, `c`, `room/settings.rs`, `tt`, `.render`, `net.rs`, `Room`, `.face`, `time.rs`, `room/mod.rs`, `picker.rs`, `src/billing.rs`, `.render`, `room/bar.rs`?**
  _High betweenness centrality (0.015) - this node is a cross-community bridge._