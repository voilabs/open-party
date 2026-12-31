<div align="center">

<img src="apps/site/public/favicon.svg" alt="" width="112">

# Open Party

**One browser, everyone on the couch.**

Open a room, send the link, and use the same browser together: live picture and sound, chat, voice,
and a mouse you can hand to a friend. It runs on your own server.

[What you can do](#what-you-can-do) · [Desktop app](#desktop-app) · [Run it yourself](#run-it-yourself) · [Development](#development) · [Security](docs/SECURITY.md)

<img src="apps/site/public/avatars/1.svg" alt="" width="48">&nbsp;
<img src="apps/site/public/avatars/2.svg" alt="" width="48">&nbsp;
<img src="apps/site/public/avatars/3.svg" alt="" width="48">&nbsp;
<img src="apps/site/public/avatars/4.svg" alt="" width="48">&nbsp;
<img src="apps/site/public/avatars/5.svg" alt="" width="48">

</div>

<br>

<img src="docs/images/desktop.png" alt="The Open Party desktop app, showing the home page with a new room button and a field for invite links">

Every room starts its own browser on the server (Open Party's own browser, Firefox, Chromium, Brave or Tor Browser, whichever that server is set to),
connected through the Tor network. Everyone in the room watches
that one screen live, and whoever holds control drives it.

> [!IMPORTANT]
> Tor covers only what the **remote browser** sends to the internet. Your own connection to the server does not go through
> Tor, and whoever runs the server is able to see everything that happens in the browser. **Open Party does not promise
> anonymity.** Read [docs/SECURITY.md](docs/SECURITY.md) (in Turkish) before you rely on it.

## What you can do

**Watch and browse together**
- Low-latency picture and sound over WebRTC, with a WebSocket fallback when WebRTC cannot connect
- One person drives at a time. Others ask for control, and owners and moderators can give it or take it back
- A shared queue with votes, emoji reactions, and "look here" pointers on the picture
- Picture in picture, theatre mode and full screen

**Hang out**
- Chat with replies, pinned and saved messages, pictures, GIFs and stickers
- Voice and camera, sent through your TURN server
- Polls, a spin-the-wheel, breaks, and planned nights with reminders
- Friends, invite links with an expiry and a use limit, and rooms with a password

**Run it your way**
- An admin panel for users, rooms, reports, limits and individual features
- Free and Premium plans, with optional payments through [Polar](https://polar.sh)
- English and Turkish built in; the admin panel adds more languages, and the web app, the site and the desktop app all follow it

## Desktop app

A native app written in Rust with [GPUI](https://www.gpui.rs). There is no web view inside: it draws the interface, decodes
the video and plays the sound itself. It does what the web app does, except for the admin panel.

It can also lend your **home internet** to your own room. The room's browser then goes out through your connection instead of
Tor, and websites see your home IP address. It is off until you turn it on.

| System | State |
|---|---|
| Windows 10 and 11 | Used and tested |
| Linux | Compiles and passes its tests; not yet tried on a real desktop |
| macOS | Not tried yet |

The setup window, the tray icon, starting with the computer and the camera are Windows only for now.

[GitHub Actions](.github/workflows/desktop.yml) builds it for all three systems whenever it changes and puts
the files in the release of the version in `apps/desktop/Cargo.toml`. Raise that version to offer an update.
They are not signed yet, so Windows and macOS ask before the first start.

On **Windows** the download is its own setup: open it, press Install, and the app is in the Start menu and in the list of installed
apps, where it can also be removed. It installs for your account only, so no administrator is needed; “Use it without installing”
runs it from where it lies. `--setup --quiet` and `--uninstall --quiet` do the same without a window. On **Linux** run `install.sh`
from the archive (`install.sh remove` undoes it); on **macOS** drag the app into Applications.

The app **never updates by itself**. It asks GitHub for the newest version number and shows a button; it downloads only when you
press it, checks the file against the published SHA-256, and replaces itself only when you confirm.

To build it you need [Rust](https://rustup.rs) 1.97 or newer:

```bash
cd apps/desktop
cargo build --release        # target/release/openparty
```

<details>
<summary>Libraries needed on Linux (Debian and Ubuntu names)</summary>

```bash
sudo apt install build-essential clang cmake nasm pkg-config libasound2-dev libdbus-1-dev libfontconfig-dev \
  libfreetype-dev libwayland-dev libx11-xcb-dev libxcb1-dev libxkbcommon-dev libxkbcommon-x11-dev
```

</details>

The app connects to `https://api.openparty.me`. Set `OPENPARTY_API` to the address of your own API to use another server.

## Run it yourself

**[Open the setup page](https://openparty.me/setup).** It asks what you want to run, your domain, your e-mail address and where the
database should live. At the end you choose:

- **Dokploy**: you get a code with every setting in it. Paste it under Advanced → Import in an empty Compose service, then deploy.
- **Your own server**: you get one line to paste into the terminal.

What you type stays in your browser. You need a Linux server, a domain and about 2.5 GB of memory per open room.

There are five parts. Keep them all on one server, or spread them out:

| Part | What it does |
|---|---|
| App | The screen people use: log-in, rooms, chat |
| Public site | The home page, privacy and terms |
| API | Keeps the accounts, rooms and messages |
| Streaming server | Opens the browser in the room and streams its picture |
| TURN | Carries the picture and sound to everyone in the room |

To try it on your own computer first, all you need is Docker:

```bash
curl -fsSL https://openparty.me/install.sh | sudo sh -s -- --mode local
```

<details>
<summary>Without the setup page</summary>

The installer asks the same questions in the terminal, in English or Turkish. Every question also has an option (`--help` lists them):

```bash
curl -fsSL https://openparty.me/install.sh | sudo sh
curl -fsSL https://openparty.me/install.sh | sudo sh -s -- --mode full --domain example.com --admin you@example.com --https --yes
```

`--mode` is `local`, `full`, `api`, `web`, `node` or `turn`, or name the parts yourself with `--parts api,web`. To use your own
PostgreSQL, add `--db postgres://user:password@host:5432/name`.

Dokploy can also take a template: paste `https://openparty.me/dokploy/example.com` under *Template source*. Add part names to choose,
as in `/dokploy/example.com/app-api`. With a template you fill in the settings yourself, in the Environment tab.

</details>

> [!NOTE]
> Visitors see the IP address of the TURN server. If you want to keep your main server's address to yourself, put TURN on
> another machine and your main server behind a proxy.

<details>
<summary>Splitting it over several machines</summary>

1. Install the API first (`full`, `api` or your own mix), then run `openparty code` there, or press **Server code** on the admin panel's Servers page (Super Admin only). You get a code with the shared secrets.
2. On the streaming server, run the installer with `--mode node` and paste the code. The API reaches it on ports 9400 and 9500
   **without encryption**, so the two machines need a private network such as WireGuard or Tailscale. The installer refuses a public address.
   No private network? Give `127.0.0.1` as the address, run a [Cloudflare Tunnel](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/)
   on that machine with one name for `http://localhost:9400` and one for `http://localhost:9500`, and add the server in the admin panel with those `https://` names.
3. Back on the API machine, run `openparty add-node NAME ADDRESS`. Repeat for as many streaming servers as you like.
4. For TURN, press *Add TURN server* on the admin panel's *Servers* page and run the command it shows on the new machine. Once 3478
   (TCP and UDP) and 49160-65535 (UDP) are open there, it goes into use by itself, and you update it from *Updates* like the others.
   `openparty code turn` with `--mode turn` does it by hand. The code leaves out the streaming secret.
   From then on you change the TURN secret on the admin panel, under Servers > TURN settings: the machine fetches it over https within seconds,
   and running streams go on. A TURN machine from before this needs `openparty update` and `openparty connect CODE` once.
5. Rooms go out through Tor unless you choose something else on the admin panel's *Room internet* page: the TURN machine
   (open 3480/TCP there), Cloudflare WARP (once you accept Cloudflare's terms there), a SOCKS5 or HTTP proxy, or directly from the streaming server. Sites then see that address.
   Only the last one shows them the streaming server's own address: any other way that would do so is refused.

The interface can live on another host with `--mode web`, but it has to stay under the same domain as the API
(`app.example.com` and `api.example.com`), because they share the session cookie.

</details>

### Looking after it

The installer leaves a command in the install folder, `/opt/openparty/openparty` unless you chose another one:

| Command | What it does |
|---|---|
| `status`, `logs [service]` | Shows what is running |
| `start`, `stop`, `restart` | Run `restart` after changing `.env` |
| `update` | Makes a backup, then gets the newest version |
| `remote on`, `remote off` | Allows updates from the admin panel (**Updates**, Super Admins only), or not. On by default on Linux with systemd |
| `connect CODE` | On a TURN machine: takes new secrets from the admin panel by itself |
| `backup` | Saves the database, uploads and settings in one file. Your own database (`--db`) is not included |
| `uninstall` | Removes it and keeps your data. With `--data`, deletes the data too |

Ready images are for x86-64. On other processors, or with `--build`, it builds them from the source.

### Settings

They live in `.env` in the install folder, and [`.env.example`](.env.example) explains each one. Accounts listed in `ADMIN_EMAILS`
become admins when they sign up. Set up the mail
server in the panel (Settings → Email); there you can also require every account to confirm its e-mail.

| Setting | What it does |
|---|---|
| `PUBLIC_URL`, `API_URL`, `SITE_URL`, `COOKIE_DOMAIN` | Addresses of the app, the API and the public site, and the domain they share |
| `MAX_ROOMS_PER_USER`, `MAX_SESSIONS_PER_USER`, `ROOM_MAX_MEMBERS` | Limits per account and per room |
| `SESSION_IDLE_MIN`, `SESSION_MAX_MIN` | When an idle or long-running browser closes, in minutes |
| `WORKER_MAX_SESSIONS` | Rooms per worker. Use `1` for the strongest isolation |
| `LOCK_QUALITY`, `LOCK_FPS`, `LOCK_CODEC`, `LOCK_VIEWPORT`, `LOCK_RESOLUTION` | Fix a stream setting for every room and hide it from room settings |
| `ENCODER` | `auto` uses a hardware encoder when there is one |

<details>
<summary>Taking payments with Polar</summary>

Without these settings payments are off, and an admin can still give Premium by hand.

1. Create a monthly subscription product in Polar and put its id in `POLAR_PRODUCT_ID`. Start with [sandbox.polar.sh](https://sandbox.polar.sh).
2. Create an organization access token with `checkouts:write`, `customer_sessions:write` and `subscriptions:write`, and put it in `POLAR_ACCESS_TOKEN`.
3. Add a webhook to `https://<your API host>/api/billing/webhook` for the `subscription.*` events, and put its secret in `POLAR_WEBHOOK_SECRET`.
4. Set `POLAR_SERVER=production` when you are ready for real payments. The default is `sandbox`.

The server never sees card details. A plan changes only after a webhook with a valid signature.

</details>

## How it fits together

```mermaid
flowchart LR
  you([Web and desktop apps]) -- HTTPS, WebSocket --> nginx --> api[API]
  api --> db[(PostgreSQL, Redis)]
  api --> worker[Worker: our own browser, Firefox, Chromium, Brave or Tor]
  api --> streamer[Streamer: GStreamer]
  worker <-- screen, sound, input --> streamer
  worker --> tor --> web((Internet))
  worker -. if the admin panel says so .-> exit[Direct, a proxy or the TURN machine] -.-> web
  streamer -- WebRTC --> turn[TURN] --> you
```

| Folder | What is inside |
|---|---|
| [`apps/web`](apps/web) | The web app: Next.js, React, Tailwind |
| [`apps/desktop`](apps/desktop) | The desktop app: Rust, GPUI |
| [`apps/site`](apps/site) | The public site: Astro |
| [`apps/server`](apps/server) | API and room hub: Bun, Elysia, Better Auth, Drizzle |
| [`apps/worker`](apps/worker) | One browser per room ([our own](apps/worker/browser), Firefox ESR, Chromium, Brave or Tor Browser), with no way out except Tor, or the one chosen in the admin panel |
| [`apps/streamer`](apps/streamer) | Encodes the screen and passes input on: GStreamer |
| [`infra`](infra) | nginx, Tor and TURN settings |
| [`deploy`](deploy) | What [`install.sh`](install.sh) runs |

More detail is in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) (in Turkish).

## Development

```bash
bun install --cwd apps/web && bun install --cwd apps/server
bun run typecheck                                # web and server
bun run dev:web                                  # the web app on its own
cp .env.example .env                             # once; replace the change-me values
docker compose up -d --build                     # the whole stack, built from this folder
docker compose up -d --build backend web         # rebuild only what changed
(cd apps/desktop && cargo test)
```

`bun run smoke` tries a running server from end to end. It makes two temporary accounts and a room, waits for real video
frames, passes control around, and deletes everything afterwards. Give another address with `bun scripts/smoke.ts https://…`.

Every text in the interface lives in two languages. Add new ones through [`scripts/i18n.ts`](scripts/i18n.ts), English first.

## License

[AGPL-3.0](LICENSE). If you offer a changed version over a network, you have to give its users the source code.
