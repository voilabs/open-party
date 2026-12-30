# Graph Report - open-watch  (2026-12-30)

## Corpus Check
- 440 files · ~513,523 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 56 file(s) not represented in the graph (top: (none) 19, .ico 10, .ttf 7)

## Summary
- 5570 nodes · 17654 edges · 173 communities (134 shown, 39 thin omitted)
- Extraction: 93% EXTRACTED · 7% INFERRED · 0% AMBIGUOUS · INFERRED: 1163 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `b4df47f9`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- worker/agent.ts
- Value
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
- Night.tsx
- sessions.ts
- desktop.ts
- scripts/setup.ts
- src/billing.ts
- admin/kit.tsx
- Base.astro
- update.rs
- pricing.astro
- compilerOptions
- streamer/agent.ts
- roles.ts
- opscreen.c
- Demo.astro
- Room.tsx
- picker.rs
- server/package.json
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
- perms.ts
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
- audio.rs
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
- took_over
- time.rs
- linux_macos/mod.rs
- scripts/i18n.ts
- Room
- tell.rs
- stage.rs
- video.rs
- sounds.rs
- input.rs
- mic.rs
- locales.ts
- SharedString
- Context
- picker.rs
- Setup
- lib.rs
- turncheck.ts
- src/billing.rs
- eslint.config.mjs
- .render
- Storage.tsx
- prefs.rs
- Open Party — Güven modeli ve gizlilik sınırları
- T
- room/bar.rs
- path
- Tone
- Tray
- .paint
- Stateful<Div>
- Route
- voice.rs
- app_icon.ts
- macos.rs
- .render
- packaging/install.sh
- linux.rs
- unsupported.rs
- proxy.ts
- LangMenu.astro
- session.ts
- start.sh
- load
- mouse.rs
- pack.sh
- sys/mod.rs
- xattr
- error.rs
- server.mjs
- Win
- SharedString
- Do
- Open Party
- launch
- check-pages.ts
- kit.ts
- chromium/manifest.json
- Lines
- .render
- hex
- chromium/setup.ts
- Do
- profile.sh
- fetch.sh

## God Nodes (most connected - your core abstractions)
1. `tt()` - 304 edges
2. `cn()` - 259 edges
3. `tt()` - 202 edges
4. `routes` - 177 edges
5. `Value` - 169 edges
6. `Icon()` - 156 edges
7. `api()` - 138 edges
8. `c()` - 134 edges
9. `Button` - 120 edges
10. `react` - 103 edges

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

## Communities (173 total, 39 thin omitted)

### Community 0 - "worker/agent.ts"
Cohesion: 0.09
Nodes (34): ABOUT, browserExited(), BROWSERS, chromium(), cpuBusy(), cpuSeen, crashed, crashedAt (+26 more)

### Community 1 - "Value"
Cohesion: 0.05
Nodes (27): tt(), Draft, feed(), first_link(), host(), hue(), jpeg(), Known (+19 more)

### Community 2 - "Plan, rol ve kullanıcı ayrıntıları: tasarım"
Cohesion: 0.14
Nodes (13): before(), 1. Plan kataloğu, 2. Planın kimde olduğu: tek geçmiş tablosu, 3. Kullanım ölçümü ve sınırlar, 4. Site çalışanı rolleri, 5. Oda rolleri, 6. Yönetim panelinde kullanıcı sayfası, 7. Geçiş yolu (+5 more)

### Community 3 - "cards.rs"
Cohesion: 0.03
Nodes (44): badge(), BADGES, high(), HIGH, OURS, InputEvent, Blur, Change (+36 more)

### Community 4 - "stream.py"
Cohesion: 0.07
Nodes (37): add_peer(), make_offer(), done(), go(), on_state(), clip_get(), clip_set(), emit() (+29 more)

### Community 5 - "hub.ts"
Cohesion: 0.06
Nodes (60): WHERE_TTL, beginStream(), bin(), byId, byPeer, byRoom, closeStream(), COLORS (+52 more)

### Community 6 - "tf"
Cohesion: 0.08
Nodes (32): hours(), ping(), tf(), css(), emoji(), line(), wh(), arc() (+24 more)

### Community 7 - "c"
Cohesion: 0.04
Nodes (109): bar(), loc(), percent(), turkish(), alarm(), AMBER, Assets, base() (+101 more)

### Community 8 - "turn.ts"
Cohesion: 0.06
Nodes (56): Choice, dropNext(), EXIT_PORT, exitAdmin(), ExitError, exitLine(), ExitPatch, farOf() (+48 more)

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
Nodes (37): ignoreScripts, better-auth, @fontsource-variable/dm-sans, motion, typescript, name, packageManager, private (+29 more)

### Community 18 - "manifest.json"
Cohesion: 0.14
Nodes (13): browser_specific_settings, gecko, chrome_settings_overrides, homepage, chrome_url_overrides, newtab, content_scripts, description (+5 more)

### Community 20 - "Night.tsx"
Cohesion: 0.14
Nodes (30): Answer, ANSWERS, clock(), dayMonth(), dayName(), daysTo(), local(), midnight() (+22 more)

### Community 21 - "sessions.ts"
Cohesion: 0.09
Nodes (59): openReview(), startOrJoin(), snapQ(), roomOpened(), effective(), endLocked(), endSession(), ensureSession() (+51 more)

### Community 22 - "desktop.ts"
Cohesion: 0.05
Nodes (53): auth, AuthUser, LOGGED, mail(), social, polarWebhook(), verifySignature(), addDevice() (+45 more)

### Community 23 - "scripts/setup.ts"
Cohesion: 0.14
Nodes (37): ALL, Answers, codeWorks(), commandOf(), dbOf(), dbProblem(), domainOf(), importOf() (+29 more)

### Community 24 - "src/billing.ts"
Cohesion: 0.07
Nodes (65): addCardUrl(), Addr, asCustomer(), billingDetails(), billingEnabled(), BillingError, cancelSub(), CfgPatch (+57 more)

### Community 25 - "admin/kit.tsx"
Cohesion: 0.13
Nodes (28): Table(), TableSkeleton(), percent(), KeyboardBar(), KEYS, useKeyboardInset(), BarChart(), box (+20 more)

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
Cohesion: 0.14
Nodes (17): Cfg, clampCfg(), ctls, Exit, fetch(), json(), lines(), machine() (+9 more)

### Community 31 - "roles.ts"
Cohesion: 0.06
Nodes (86): hasRole(), like(), listRooms(), listUsers(), overview(), readLog(), started, userDetail() (+78 more)

### Community 32 - "opscreen.c"
Cohesion: 0.06
Nodes (32): area_add(), create(), drain(), draw_pointer(), encode(), finalize(), follow_pointer(), get_caps() (+24 more)

### Community 33 - "Demo.astro"
Cohesion: 0.06
Nodes (38): Props, chat, crew, Props, [queue, polls, breaks, point], stops, votes, doors (+30 more)

### Community 34 - "Room.tsx"
Cohesion: 0.03
Nodes (166): AddFriend(), FriendsRail(), List(), Here(), Avatar(), Checkbox(), Icon(), useMedia() (+158 more)

### Community 35 - "picker.rs"
Cohesion: 0.13
Nodes (12): ALL, by_id(), BY_ID, CATS, Em, head(), is_emoji(), only_emoji() (+4 more)

### Community 36 - "server/package.json"
Cohesion: 0.06
Nodes (30): dependencies, better-auth, drizzle-orm, elysia, ioredis, nodemailer, postgres, @vercel/blob (+22 more)

### Community 37 - ".render"
Cohesion: 0.10
Nodes (23): logo(), Bad, agree_box(), Auth, entry(), frame(), legal(), light() (+15 more)

### Community 38 - "Subscription.tsx"
Cohesion: 0.05
Nodes (91): CreateRoom(), EASE, lastPath, Swap(), Locks, useLocks(), PremiumBadge(), Select() (+83 more)

### Community 39 - "routes.ts"
Cohesion: 0.06
Nodes (80): Access, addMember(), Member, memberCount(), Room, roomAccess(), logAdmin(), reviewable() (+72 more)

### Community 40 - "Open Party — Mimari"
Cohesion: 0.17
Nodes (9): Akış, Bilinçli sınırlar (dürüst notlar), Durum (Redis), Open Party — Mimari, Panelden güncelleme, Referans repodan alınanlar (voilabs/encriva-search, AGPL-3.0), Servisler, TURN şifresi (+1 more)

### Community 41 - "cn"
Cohesion: 0.05
Nodes (83): FriendsButton, btn(), rowCls(), Avatar(), AvatarBadge(), AvatarFallback(), AvatarGroup(), AvatarGroupCount() (+75 more)

### Community 42 - "Legal.astro"
Cohesion: 0.09
Nodes (23): Props, rows, DATA, Props, operator, signIns(), All, Cat (+15 more)

### Community 43 - "i18n/index.ts"
Cohesion: 0.09
Nodes (25): LangInput(), toMap(), useLangs(), BASE, dict, fetchDict(), joinLangs(), keep() (+17 more)

### Community 44 - "storage.ts"
Cohesion: 0.05
Nodes (69): body, [email, kind = 'active'], end, ev, sig, avatarChanged(), AVATARS, DEFAULT_AVATARS (+61 more)

### Community 45 - "streamer/exit.ts"
Cohesion: 0.15
Nodes (23): check(), direct(), ExitState, Fail, far(), isIp4(), isPublic(), join() (+15 more)

### Community 46 - "radix.tsx"
Cohesion: 0.05
Nodes (52): ContextMenu(), ContextMenuCheckboxItem(), ContextMenuContent(), ContextMenuItem(), ContextMenuLabel(), ContextMenuRadioItem(), ContextMenuSeparator(), ContextMenuShortcut() (+44 more)

### Community 47 - "relay.ts"
Cohesion: 0.14
Nodes (13): DOWN, letGo(), PORTS, Relay, socksTarget(), startRelay(), Stream, TAKEN_BACK (+5 more)

### Community 48 - "room/settings.rs"
Cohesion: 0.10
Nodes (11): Value, said(), alive(), asked(), gave(), Invite, invite(), left() (+3 more)

### Community 49 - "mail.ts"
Cohesion: 0.07
Nodes (43): langParts(), pickLang(), esc(), Field, fill(), Format, frame(), K (+35 more)

### Community 50 - "shell.rs"
Cohesion: 0.10
Nodes (38): after(), Ask, ask(), ask_as(), busy(), call(), close(), confirm() (+30 more)

### Community 51 - "Call"
Cohesion: 0.08
Nodes (21): Call, In, Cam, Do, Key, Mic, Shot, Sound (+13 more)

### Community 52 - "perms.ts"
Cohesion: 0.36
Nodes (7): cache, mayCall(), needs(), Perm, PERMS, permsOf(), staffOf()

### Community 53 - "Trackpad"
Cohesion: 0.14
Nodes (11): clamp(), DBL_MS, DBL_PX, HOLD_MS, LONG_MS, Phase, Send, SENS (+3 more)

### Community 54 - "tray.rs"
Cohesion: 0.07
Nodes (17): end_other(), keep_room(), kept(), kept_room(), light_taskbar(), NAME, only_copy(), picture() (+9 more)

### Community 55 - "Billing"
Cohesion: 0.13
Nodes (10): At, Home, Pay, Plans, Billing, Form, Out, Card (+2 more)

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
Cohesion: 0.06
Nodes (16): Inner, named(), open(), quiet(), RATE, run(), soft(), Source (+8 more)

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
Nodes (23): ago(), AT, code_list(), Codes, device(), here(), Kept, mono() (+15 more)

### Community 70 - "tt"
Cohesion: 0.04
Nodes (67): AdminLayout(), LegalPage(), SitePage(), StoragePage(), quiet, useRail(), T, Admin() (+59 more)

### Community 71 - "Shell"
Cohesion: 0.26
Nodes (6): in_window(), lender(), Shell, t_open(), t_quit(), t_stop()

### Community 72 - "camera.rs"
Cohesion: 0.04
Nodes (29): a_face_survives_the_trip(), begin(), Camera, Drawn, Encoder, Eyes, Drawn, Real (+21 more)

### Community 74 - "client.rs"
Cohesion: 0.06
Nodes (34): Codec, H264, Vp8, now_us(), Count, End, Again, Closed (+26 more)

### Community 75 - "Side"
Cohesion: 0.13
Nodes (25): Dialog, hover_card(), Inside, Items, View, Look, Bare, Menu (+17 more)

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
Cohesion: 0.07
Nodes (7): headless(), main(), APP_ID, KEY, NAME, REMOVED, MINE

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
Cohesion: 0.13
Nodes (9): bgra(), critter(), CRITTERS, decode(), DRAWN, KEEP, limits(), makes_pictures_smaller_and_turns_colours() (+1 more)

### Community 86 - "net.rs"
Cohesion: 0.07
Nodes (24): api_url(), bg(), bg_drop(), Body, File, Json, None, enc() (+16 more)

### Community 88 - "workers.ts"
Cohesion: 0.05
Nodes (59): setListed(), env, exitOrder(), isSafeHost(), PRIVATE, resolveInput(), channelsAdmin(), checkTarget() (+51 more)

### Community 89 - "react"
Cohesion: 0.04
Nodes (99): nextConfig, AppLayout(), ShellLayout(), OLD, Page(), Page(), Page(), AppShell (+91 more)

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
Nodes (212): LanguagesPage(), MailPage(), NotificationsPage(), confirmAsk(), Req, waiting, PolarLogo(), Td() (+204 more)

### Community 98 - "install.sh"
Cohesion: 0.10
Nodes (55): after(), agent(), api_code(), ask(), ask_api(), backup(), can_ask(), can_remote() (+47 more)

### Community 99 - "friends.rs"
Cohesion: 0.12
Nodes (24): activity(), add(), added(), Adder, adder(), call(), Card, card() (+16 more)

### Community 100 - "took_over"
Cohesion: 0.16
Nodes (20): folder(), home(), install(), installed(), known(), link(), links(), listed() (+12 more)

### Community 101 - "time.rs"
Cohesion: 0.05
Nodes (38): choose(), EN, english(), fill(), find(), first(), keep_languages(), keep_words() (+30 more)

### Community 102 - "linux_macos/mod.rs"
Cohesion: 0.09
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

### Community 106 - "stage.rs"
Cohesion: 0.10
Nodes (8): EDGE, H, Hands, inside(), Lens, LENS, Light, W

### Community 107 - "video.rs"
Cohesion: 0.18
Nodes (10): Cmd, Lend, Stop, Event, Lend, Traffic, lend(), Lent (+2 more)

### Community 109 - "sounds.rs"
Cohesion: 0.13
Nodes (13): draw(), every_sound_is_heard(), name(), play(), RATE, Sheet, SOUNDS, TAU (+5 more)

### Community 111 - "mic.rs"
Cohesion: 0.09
Nodes (14): device(), cameras(), any_rate_becomes_48k(), Bit, Far, Gone, Near, echo_goes() (+6 more)

### Community 112 - "locales.ts"
Cohesion: 0.21
Nodes (12): API(), inLanguage(), ask(), BUILT_IN, Known, Language, locales(), pick() (+4 more)

### Community 115 - "picker.rs"
Cohesion: 0.14
Nodes (11): Line, Cells, Head, Pick, Emoji, Media, Picker, Tab (+3 more)

### Community 116 - "Setup"
Cohesion: 0.14
Nodes (10): At, Asking, Done, Failed, Working, launch(), Setup, What (+2 more)

### Community 117 - "lib.rs"
Cohesion: 0.16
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

### Community 121 - ".render"
Cohesion: 0.08
Nodes (15): area(), box_of(), Cut, cut(), field(), fonts(), lit(), lit_r() (+7 more)

### Community 122 - "Storage.tsx"
Cohesion: 0.15
Nodes (11): AutoHeight(), More(), PERMS, Driver, DRIVERS, PRESETS, S, Secret (+3 more)

### Community 123 - "prefs.rs"
Cohesion: 0.27
Nodes (7): ALL, file(), folder(), get(), num(), on(), set()

### Community 124 - "Open Party — Güven modeli ve gizlilik sınırları"
Cohesion: 0.18
Nodes (11): 1. Trafik nereden geçer, 2. Sunucu işletmecisi neyi görebilir, 3. Ne saklanır, ne saklanmaz, 4. Ağ korumaları, 5. İzolasyon sınırları, 6. İşletmeci kontrol listesi, 7. Güvenlik açığı bildirimi, Geçici (Redis, bellekte) (+3 more)

### Community 126 - "room/bar.rs"
Cohesion: 0.05
Nodes (18): b2(), DEEP, Full, go(), Line, mark(), More, Reactions (+10 more)

### Community 127 - "path"
Cohesion: 0.32
Nodes (3): about(), main(), quoted()

### Community 128 - "Tone"
Cohesion: 0.33
Nodes (6): Tone, Bad, Brand, Good, Plain, Warn

### Community 129 - "Tray"
Cohesion: 0.20
Nodes (6): Ask, Quit, Show, Stop, hear_quit(), Tray

### Community 131 - "Stateful<Div>"
Cohesion: 0.24
Nodes (3): Dis, Stateful<Div>, Tips

### Community 132 - "Route"
Cohesion: 0.15
Nodes (15): name_of(), go(), Room, open_link(), Route, Discover, Home, Invite (+7 more)

### Community 133 - "voice.rs"
Cohesion: 0.08
Nodes (10): chance(), Conn, KEY, Line, local(), Phase, Joining, Off (+2 more)

### Community 134 - "app_icon.ts"
Cohesion: 0.33
Nodes (5): head, paths, png(), sizes, svg()

### Community 136 - "macos.rs"
Cohesion: 0.38
Nodes (9): fgetxattr(), flistxattr(), fremovexattr(), fsetxattr(), lgetxattr(), llistxattr(), lremovexattr(), lsetxattr() (+1 more)

### Community 137 - ".render"
Cohesion: 0.19
Nodes (6): Plan, plan(), quick(), save_file(), save_file_as(), Ticket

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

### Community 145 - "load"
Cohesion: 0.36
Nodes (8): face(), load(), pic(), Slot, Bad, Coming, Here, trim()

### Community 146 - "mouse.rs"
Cohesion: 0.26
Nodes (3): CAN, Lock, put()

### Community 151 - "server.mjs"
Cohesion: 0.21
Nodes (11): keyOf(), nameOf(), partsOf(), dir, dokployAt(), files, MOVED, ORIGIN (+3 more)

### Community 155 - "Do"
Cohesion: 0.22
Nodes (9): Do, Cam, Close, Join, Leave, Mic, Msg, Prefs (+1 more)

### Community 156 - "Open Party"
Cohesion: 0.20
Nodes (10): full(), Desktop app, Development, How it fits together, License, Looking after it, Open Party, Run it yourself (+2 more)

### Community 157 - "launch"
Cohesion: 0.36
Nodes (8): close(), launch(), message(), restart(), send(), sumFb(), toPy(), turnNow()

### Community 159 - "kit.ts"
Cohesion: 0.29
Nodes (6): block, main, pill, press, tile, white

### Community 160 - "chromium/manifest.json"
Cohesion: 0.20
Nodes (9): background, service_worker, chrome_url_overrides, newtab, content_scripts, description, manifest_version, name (+1 more)

### Community 166 - "chromium/setup.ts"
Cohesion: 0.53
Nodes (5): field(), pack(), [src, root, out], u32(), varint()

### Community 167 - "Do"
Cohesion: 0.40
Nodes (5): Do, Reconnect, Reload, Start, Ws

### Community 169 - "profile.sh"
Cohesion: 0.50
Nodes (3): DISPLAY, HOME, profile.sh script

## Knowledge Gaps
- **176 isolated node(s):** `openparty-desktop`, `Lend`, `Stop`, `Lend`, `Traffic` (+171 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1600 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **39 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Value` connect `room/settings.rs` to `Value`, `cards.rs`, `voice.rs`, `tf`, `c`, `.render`, `rtc.rs`, `Do`, `update.rs`, `picker.rs`, `.render`, `shell.rs`, `Call`, `Billing`, `audio.rs`, `tt`, `Shell`, `client.rs`, `net.rs`, `Room`, `friends.rs`, `time.rs`, `tell.rs`, `picker.rs`, `src/billing.rs`, `.render`, `prefs.rs`, `room/bar.rs`?**
  _High betweenness centrality (0.037) - this node is a cross-community bridge._
- **Are the 199 inferred relationships involving `tt()` (e.g. with `name_of()` and `fps()`) actually correct?**
  _`tt()` has 199 INFERRED edges - model-reasoned connections that need verification._
- **What connects `openparty-desktop`, `Lend`, `Stop` to the rest of the system?**
  _176 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `worker/agent.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.08961593172119488 - nodes in this community are weakly interconnected._
- **Why does `tt()` connect `Value` to `cards.rs`, `Route`, `tf`, `c`, `.render`, `update.rs`, `.render`, `room/settings.rs`, `Billing`, `lend.rs`, `tt`, `Shell`, `net.rs`, `Room`, `friends.rs`, `time.rs`, `Room`, `tell.rs`, `stage.rs`, `sounds.rs`, `SharedString`, `picker.rs`, `src/billing.rs`, `.render`, `room/bar.rs`?**
  _High betweenness centrality (0.020) - this node is a cross-community bridge._
- **Should `Value` be split into smaller, more focused modules?**
  _Cohesion score 0.052556615866685655 - nodes in this community are weakly interconnected._
- **Why does `tf()` connect `tf` to `Value`, `cards.rs`, `c`, `.render`, `update.rs`, `picker.rs`, `.render`, `room/settings.rs`, `lend.rs`, `tt`, `setup.rs`, `net.rs`, `Room`, `friends.rs`, `time.rs`, `tell.rs`, `src/billing.rs`, `.render`, `room/bar.rs`?**
  _High betweenness centrality (0.017) - this node is a cross-community bridge._