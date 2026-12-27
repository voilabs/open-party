# Graph Report - open-watch  (2026-12-27)

## Corpus Check
- 404 files · ~465,427 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 55 file(s) not represented in the graph (top: (none) 19, .ico 10, .ttf 7)

## Summary
- 5031 nodes · 16182 edges · 153 communities (127 shown, 26 thin omitted)
- Extraction: 93% EXTRACTED · 7% INFERRED · 0% AMBIGUOUS · INFERRED: 1143 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `e0f17a70`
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
- scripts/setup.ts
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
- Night.tsx
- roles.ts
- .render
- Subscription.tsx
- mail.ts
- Open Party — Mimari
- decode.rs
- Legal.astro
- engine.rs
- storage.ts
- c
- mic.rs
- relay.ts
- room/settings.rs
- cards.rs
- Input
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
- picker.rs
- client.rs
- Log
- public/install.sh
- dependencies
- Eklenebilecekler
- Decoder
- main.rs
- openparty-desktop
- Birds.astro
- make.tsx
- shape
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
- proxy.ts
- time.rs
- linux_macos/mod.rs
- scripts/i18n.ts
- Room
- tell.rs
- .lens_view
- shell.rs
- sounds.rs
- .dock
- pics.rs
- Storage.tsx
- Side
- Cut
- Picker
- app/layout.tsx
- lib.rs
- Route
- kit.ts
- src/billing.rs
- .render
- mouse.rs
- prefs.rs
- Open Party — Güven modeli ve gizlilik sınırları
- T
- c
- build.rs
- Tone
- .render
- stage.rs
- video.rs
- voice.rs
- app_icon.ts
- macos.rs
- Stateful<Div>
- finance.ts
- linux.rs
- unsupported.rs
- Tab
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
- scripts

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

## Communities (153 total, 26 thin omitted)

### Community 0 - "worker/agent.ts"
Cohesion: 0.13
Nodes (23): browserExited(), crashed, crashedAt, drain(), ent(), fetch(), freeDisplay(), json() (+15 more)

### Community 1 - "tt"
Cohesion: 0.05
Nodes (25): Value, Draft, feed(), first_link(), host(), hue(), jpeg(), Known (+17 more)

### Community 2 - "Plan, rol ve kullanıcı ayrıntıları: tasarım"
Cohesion: 0.15
Nodes (12): 1. Plan kataloğu, 2. Planın kimde olduğu: tek geçmiş tablosu, 3. Kullanım ölçümü ve sınırlar, 4. Site çalışanı rolleri, 5. Oda rolleri, 6. Yönetim panelinde kullanıcı sayfası, 7. Geçiş yolu, 8. Şimdilik yapılmayacaklar (+4 more)

### Community 3 - "cards.rs"
Cohesion: 0.03
Nodes (46): badge(), BADGES, high(), HIGH, OURS, InputEvent, Blur, Change (+38 more)

### Community 4 - "stream.py"
Cohesion: 0.06
Nodes (35): add_peer(), make_offer(), done(), go(), on_state(), clip_get(), clip_set(), emit() (+27 more)

### Community 5 - "hub.ts"
Cohesion: 0.06
Nodes (59): beginStream(), bin(), byId, byPeer, byRoom, closeStream(), COLORS, drivers (+51 more)

### Community 6 - ".render"
Cohesion: 0.19
Nodes (4): Create, open(), Regions, tone()

### Community 7 - "kit.rs"
Cohesion: 0.05
Nodes (63): alarm(), AMBER, area(), Assets, base(), BG, box_of(), BRAND (+55 more)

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
Cohesion: 0.04
Nodes (66): AdminLayout(), LegalPage(), SitePage(), StoragePage(), quiet, useRail(), Admin(), ALL (+58 more)

### Community 21 - "sessions.ts"
Cohesion: 0.08
Nodes (65): startOrJoin(), ownerLimits(), roomOpened(), endLocked(), endSession(), ensureSession(), feed(), FeedEv (+57 more)

### Community 22 - "db/index.ts"
Cohesion: 0.10
Nodes (22): body, [email, kind = 'active'], end, ev, sig, Access, Member, memberCount() (+14 more)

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
Nodes (38): ContextMenu(), ContextMenuContent(), ContextMenuItem(), ContextMenuLabel(), ContextMenuRadioItem(), ContextMenuSeparator(), ContextMenuShortcut(), ContextMenuSubContent() (+30 more)

### Community 32 - "desktop.ts"
Cohesion: 0.11
Nodes (28): roomAccess(), addDevice(), approveLink(), collectToken(), desktopRooms(), Device, deviceOf(), devicesOf() (+20 more)

### Community 33 - "Demo.astro"
Cohesion: 0.07
Nodes (35): building, Props, chat, crew, Props, [queue, polls, breaks, point], stops, votes (+27 more)

### Community 34 - "Room.tsx"
Cohesion: 0.03
Nodes (166): AddFriend(), FriendsRail(), List(), Here(), Avatar(), Checkbox(), Icon(), Select() (+158 more)

### Community 35 - "Night.tsx"
Cohesion: 0.14
Nodes (30): Answer, ANSWERS, clock(), dayMonth(), dayName(), daysTo(), local(), midnight() (+22 more)

### Community 36 - "roles.ts"
Cohesion: 0.06
Nodes (78): adminBilling(), apply(), billingOf(), check(), freePlan(), metrics(), plansForSale(), processEvent() (+70 more)

### Community 37 - ".render"
Cohesion: 0.10
Nodes (23): logo(), Bad, agree_box(), Auth, entry(), frame(), legal(), light() (+15 more)

### Community 38 - "Subscription.tsx"
Cohesion: 0.06
Nodes (77): EASE, lastPath, Swap(), Locks, useLocks(), locale, authClient, Billing (+69 more)

### Community 39 - "mail.ts"
Cohesion: 0.08
Nodes (33): auth, AuthUser, LOGGED, mail(), social, dropDevice(), CODE, DEFAULT (+25 more)

### Community 40 - "Open Party — Mimari"
Cohesion: 0.11
Nodes (16): Akış, Bilinçli sınırlar (dürüst notlar), Durum (Redis), Open Party — Mimari, Referans repodan alınanlar (voilabs/encriva-search, AGPL-3.0), Servisler, Ölçek, Desktop app (+8 more)

### Community 41 - "decode.rs"
Cohesion: 0.22
Nodes (4): Decoder, pack(), paint(), Picture

### Community 42 - "Legal.astro"
Cohesion: 0.10
Nodes (19): Props, rows, DATA, Props, operator, signIns(), Cat, Dict (+11 more)

### Community 43 - "engine.rs"
Cohesion: 0.18
Nodes (10): Cmd, Lend, Stop, Event, Lend, Traffic, lend(), Lent (+2 more)

### Community 44 - "storage.ts"
Cohesion: 0.06
Nodes (55): better-auth, typescript, name, private, type, AVATARS, dropAvatar(), localAvatar() (+47 more)

### Community 45 - "c"
Cohesion: 0.08
Nodes (35): loc(), dim(), group(), skel(), address(), At, Home, Pay (+27 more)

### Community 46 - "mic.rs"
Cohesion: 0.10
Nodes (12): device(), any_rate_becomes_48k(), Bit, Far, Gone, Near, echo_goes(), Mic (+4 more)

### Community 47 - "relay.ts"
Cohesion: 0.14
Nodes (11): DOWN, PORTS, Relay, socksTarget(), startRelay(), Stream, TAKEN_BACK, Tunnel (+3 more)

### Community 48 - "room/settings.rs"
Cohesion: 0.11
Nodes (13): fill(), find(), say(), tt(), alive(), asked(), gave(), Invite (+5 more)

### Community 49 - "cards.rs"
Cohesion: 0.12
Nodes (16): ask_poll(), ask_wheel(), disc(), DISC, draw_disc(), ease(), hand(), last_angle() (+8 more)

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
Cohesion: 0.09
Nodes (28): ALL, composeFor(), file(), keyOf(), nameOf(), namesOf(), near, PARTS (+20 more)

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
Nodes (9): t(), Consent, Lend, row_for(), startup(), status(), toggle(), toggle_line() (+1 more)

### Community 67 - "Astro Starter Kit: Minimal"
Cohesion: 0.40
Nodes (4): Astro Starter Kit: Minimal, 🧞 Commands, 🚀 Project Structure, 👀 Want to learn more?

### Community 68 - "site/tsconfig.json"
Cohesion: 0.40
Nodes (4): exclude, extends, include, astro/tsconfigs/strict

### Community 69 - "tt"
Cohesion: 0.06
Nodes (31): back(), head(), mark(), rows(), rows_as(), said(), setting(), setting_as() (+23 more)

### Community 70 - "cn"
Cohesion: 0.05
Nodes (79): FriendsButton, btn(), rowCls(), Avatar(), AvatarBadge(), AvatarFallback(), AvatarGroup(), AvatarGroupCount() (+71 more)

### Community 71 - "friends.rs"
Cohesion: 0.15
Nodes (18): add(), added(), Adder, adder(), call(), Card, card(), card_hover() (+10 more)

### Community 72 - "camera.rs"
Cohesion: 0.05
Nodes (26): a_face_survives_the_trip(), begin(), Camera, cameras(), Drawn, Encoder, Eyes, Drawn (+18 more)

### Community 73 - "picker.rs"
Cohesion: 0.14
Nodes (10): ALL, by_id(), BY_ID, CATS, Em, head(), is_emoji(), only_emoji() (+2 more)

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
Cohesion: 0.12
Nodes (9): files(), names, out, phs, src, web, bad, dist (+1 more)

### Community 86 - "net.rs"
Cohesion: 0.08
Nodes (24): api_url(), bg(), bg_drop(), Body, File, Json, None, enc() (+16 more)

### Community 88 - "Shell"
Cohesion: 0.23
Nodes (9): in_window(), lender(), Settings, Shell, sign_out(), speak(), t_open(), t_quit() (+1 more)

### Community 89 - "react"
Cohesion: 0.04
Nodes (92): nextConfig, ShellLayout(), OLD, Page(), Page(), Page(), BIRD_LEFT, BIRD_RIGHT (+84 more)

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
Cohesion: 0.06
Nodes (38): MailPage(), ask(), AskHost(), Req, waiting, ReportHost(), reportRoom(), LangInput() (+30 more)

### Community 95 - "api"
Cohesion: 0.04
Nodes (212): LanguagesPage(), NotificationsPage(), confirmAsk(), PolarLogo(), Table(), TableSkeleton(), Td(), Tr() (+204 more)

### Community 97 - "Room"
Cohesion: 0.06
Nodes (15): Do, Reconnect, Reload, Start, Ws, Float, Kind, Reconnect (+7 more)

### Community 98 - "install.sh"
Cohesion: 0.16
Nodes (36): after(), ask(), backup(), can_ask(), dc(), die(), dl(), fetch() (+28 more)

### Community 99 - ".face"
Cohesion: 0.19
Nodes (3): CallSet, Room, spring()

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
Cohesion: 0.17
Nodes (3): dom(), number(), Room

### Community 105 - "tell.rs"
Cohesion: 0.11
Nodes (17): me_id(), allowed(), first(), forget(), hears_what_changed(), HOUR, ID, key() (+9 more)

### Community 106 - ".lens_view"
Cohesion: 0.24
Nodes (3): inside(), Lens, Light

### Community 107 - "shell.rs"
Cohesion: 0.10
Nodes (34): Ask, ask(), ask_as(), busy(), call(), close(), confirm(), Data (+26 more)

### Community 109 - "sounds.rs"
Cohesion: 0.13
Nodes (13): draw(), every_sound_is_heard(), name(), play(), RATE, Sheet, SOUNDS, TAU (+5 more)

### Community 111 - "pics.rs"
Cohesion: 0.10
Nodes (17): hex(), bgra(), critter(), CRITTERS, decode(), DRAWN, KEEP, limits() (+9 more)

### Community 112 - "Storage.tsx"
Cohesion: 0.15
Nodes (11): AutoHeight(), More(), PERMS, Driver, DRIVERS, PRESETS, S, Secret (+3 more)

### Community 113 - "Side"
Cohesion: 0.15
Nodes (23): hover_card(), Inside, Items, View, Look, Bare, Menu, Select (+15 more)

### Community 115 - "Picker"
Cohesion: 0.17
Nodes (7): Line, Cells, Head, Media, Picker, recent(), remember()

### Community 116 - "app/layout.tsx"
Cohesion: 0.27
Nodes (8): AppLayout(), metadata, RootLayout(), viewport, AppShell, RootShell, Splash(), publicConfig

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
Cohesion: 0.37
Nodes (12): could_be_better(), fps(), hours(), limitless(), mine(), NOLIMIT, opts(), quality() (+4 more)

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

### Community 126 - "c"
Cohesion: 0.05
Nodes (51): bar(), activity(), dot(), ping(), tf(), avatar(), birds(), c() (+43 more)

### Community 127 - "build.rs"
Cohesion: 0.32
Nodes (3): about(), main(), quoted()

### Community 128 - "Tone"
Cohesion: 0.33
Nodes (6): Tone, Bad, Brand, Good, Plain, Warn

### Community 130 - "stage.rs"
Cohesion: 0.13
Nodes (5): EDGE, H, Hands, LENS, W

### Community 131 - "video.rs"
Cohesion: 0.12
Nodes (7): Unit, Ask, Key, Useless, Count, PATIENCE, Video

### Community 133 - "voice.rs"
Cohesion: 0.05
Nodes (21): chance(), Conn, Do, Cam, Close, Join, Leave, Mic (+13 more)

### Community 134 - "app_icon.ts"
Cohesion: 0.33
Nodes (5): head, paths, png(), sizes, svg()

### Community 136 - "macos.rs"
Cohesion: 0.38
Nodes (9): fgetxattr(), flistxattr(), fremovexattr(), fsetxattr(), lgetxattr(), llistxattr(), lremovexattr(), lsetxattr() (+1 more)

### Community 137 - "Stateful<Div>"
Cohesion: 0.24
Nodes (3): Dis, Stateful<Div>, Tips

### Community 138 - "finance.ts"
Cohesion: 0.23
Nodes (13): canSeeRevenue(), addExpense(), CATEGORIES, clean(), costIn(), deleteExpense(), EVERY, finance() (+5 more)

### Community 139 - "linux.rs"
Cohesion: 0.46
Nodes (8): fgetxattr(), flistxattr(), fremovexattr(), fsetxattr(), lgetxattr(), llistxattr(), lremovexattr(), lsetxattr()

### Community 140 - "unsupported.rs"
Cohesion: 0.21
Nodes (6): get_fd(), list_fd(), list_path(), remove_fd(), set_fd(), XAttrs

### Community 141 - "Tab"
Cohesion: 0.50
Nodes (4): Tab, Emoji, Gifs, Stickers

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
Cohesion: 0.13
Nodes (14): dependencies, better-auth, drizzle-orm, elysia, ioredis, nodemailer, postgres, @vercel/blob (+6 more)

### Community 153 - "Ask"
Cohesion: 0.50
Nodes (4): Ask, Quit, Show, Stop

### Community 154 - "wide"
Cohesion: 0.50
Nodes (4): light_taskbar(), start_with_computer(), starts_with_computer(), wide()

### Community 156 - "scripts"
Cohesion: 0.40
Nodes (5): scripts, db:generate, dev, start, typecheck

## Knowledge Gaps
- **161 isolated node(s):** `openparty-desktop`, `Lend`, `Stop`, `Lend`, `Traffic` (+156 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1452 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **26 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Value` connect `tt` to `cards.rs`, `video.rs`, `voice.rs`, `.render`, `kit.rs`, `rtc.rs`, `.render`, `c`, `room/settings.rs`, `cards.rs`, `Call`, `tt`, `friends.rs`, `picker.rs`, `client.rs`, `net.rs`, `Shell`, `Room`, `.face`, `time.rs`, `tell.rs`, `shell.rs`, `Picker`, `src/billing.rs`, `.render`, `prefs.rs`, `c`?**
  _High betweenness centrality (0.065) - this node is a cross-community bridge._
- **Are the 179 inferred relationships involving `tt()` (e.g. with `name_of()` and `fps()`) actually correct?**
  _`tt()` has 179 INFERRED edges - model-reasoned connections that need verification._
- **What connects `openparty-desktop`, `Lend`, `Stop` to the rest of the system?**
  _161 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `worker/agent.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.13105413105413105 - nodes in this community are weakly interconnected._
- **Why does `tt()` connect `room/settings.rs` to `tt`, `cards.rs`, `.render`, `kit.rs`, `.render`, `c`, `cards.rs`, `tt`, `friends.rs`, `net.rs`, `Room`, `.face`, `time.rs`, `Room`, `.lens_view`, `sounds.rs`, `.dock`, `Picker`, `Route`, `src/billing.rs`, `.render`, `c`?**
  _High betweenness centrality (0.017) - this node is a cross-community bridge._
- **Should `tt` be split into smaller, more focused modules?**
  _Cohesion score 0.050826446280991734 - nodes in this community are weakly interconnected._
- **Why does `tf()` connect `c` to `tt`, `Room`, `cards.rs`, `.face`, `time.rs`, `.render`, `friends.rs`, `.render`, `picker.rs`, `kit.rs`, `tt`, `c`, `room/settings.rs`, `cards.rs`, `net.rs`, `src/billing.rs`, `.render`?**
  _High betweenness centrality (0.015) - this node is a cross-community bridge._