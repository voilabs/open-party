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

Every room starts its own Firefox ESR on the server, connected through the Tor network. Everyone in the room watches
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
- English and Turkish, on the web, on phones and in the desktop app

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

The tray icon, starting with the computer and the camera are Windows only for now.

[GitHub Actions](.github/workflows/desktop.yml) builds it for all three systems whenever it changes, and each run keeps the files as downloads.
They are not signed yet, so Windows and macOS ask before the first start.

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

You need Linux with Docker (the installer offers to install it), about 2.5 GB of memory per open room, and a domain.
To look around first, choose **Try it here**: it runs on your own computer and needs no domain.

```bash
curl -fsSL https://openparty.me/install.sh -o install.sh
sudo sh install.sh
```

It asks what this machine should do, makes the secrets, and starts everything. It speaks English and Turkish. You can put
everything on one server or split it up:

| `--mode` | What it installs |
|---|---|
| `local` | Everything, on this computer only |
| `full` | Everything on one server |
| `node` | Only a streaming server: the browsers and the picture |
| `api` | Only the API and its database |
| `web` | Only the interface: the app and the public site |
| `turn` | Only TURN, the relay for picture and voice |

Or mix them yourself, for example `--parts api,node`. Every question also has an option, so it can run without asking:

```bash
sudo sh install.sh --mode full --domain example.com --admin you@example.com --https --yes
```

**On [Dokploy](https://dokploy.com)** you don't need the installer. Choose Create Service → Template, press the settings button and paste
this under *Template source*, with your own domain at the end:

```text
https://openparty.me/dokploy/example.com
```

Press Create on the Open Party card, put your e-mail address after `ADMIN_EMAILS` in the Environment tab, then deploy. Your domain,
`app.` and `api.` must point to the server, and ports 3478 (TCP and UDP) and 49160-65535 (UDP) must be open. The secrets and HTTPS are
set up for you.

To run only some of the parts there, add their names to the link, joined with a dash: `app`, `site`, `api`, `node` (a streaming
server) and `turn`. For example:

| Link | What it runs |
|---|---|
| `/dokploy/example.com/app-api` | The app and the API |
| `/dokploy/example.com/app` | Only the app. The API runs elsewhere, at `api.example.com` |
| `/dokploy/example.com/site` | Only the public site |
| `/dokploy/node` | Only a streaming server |

Parts on different machines have to share the same domain. The [developer page](https://openparty.me/developers#dokploy) makes the
link for you, and the comments in the Environment tab say what each part needs from the others.

> [!NOTE]
> Visitors see the IP address of the TURN server. If you want to keep your main server's address to yourself, put TURN on
> another machine and your main server behind a proxy.

<details>
<summary>Splitting it over several machines</summary>

1. Install the API first (`full`, `api` or your own mix), then run `openparty code` there. It prints a code with the shared secrets.
2. On the streaming server, run the installer with `--mode node` and paste the code. The API reaches it on ports 9400 and 9500
   **without encryption**, so the two machines need a private network such as WireGuard or Tailscale. The installer refuses a public address.
3. Back on the API machine, run `openparty add-node NAME ADDRESS`. Repeat for as many streaming servers as you like.
4. For TURN, use `openparty code turn` and `--mode turn`. That code leaves out the streaming secret.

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
| `backup` | Saves the database, uploads and settings in one file |
| `uninstall` | Removes it and keeps your data. With `--data`, deletes the data too |

Ready images are for x86-64. On other processors, or with `--build`, it builds them from the source.

### Settings

They live in `.env` in the install folder, and [`.env.example`](.env.example) explains each one. Accounts listed in `ADMIN_EMAILS`
become admins when they sign up. If you set `SMTP_URL`, new accounts must confirm their e-mail.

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
  api --> worker[Worker: Firefox ESR]
  api --> streamer[Streamer: GStreamer]
  worker <-- screen, sound, input --> streamer
  worker --> tor --> web((Internet))
  streamer -- WebRTC --> turn[TURN] --> you
```

| Folder | What is inside |
|---|---|
| [`apps/web`](apps/web) | The web app: Next.js, React, Tailwind |
| [`apps/desktop`](apps/desktop) | The desktop app: Rust, GPUI |
| [`apps/site`](apps/site) | The public site: Astro |
| [`apps/server`](apps/server) | API and room hub: Bun, Elysia, Better Auth, Drizzle |
| [`apps/worker`](apps/worker) | One Firefox ESR per room, with no way out except Tor |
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
