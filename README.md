# Crown Arcade

Open `/uno`, `/lodo` (also `/ludo`), `/tic-tac-toe` or `/chess`. You can also choose a game at `/`, create a room, and share its seven-character code or the URL in the address bar. Guests can skip the nickname. Open the speech bubble for private room chat. The host starts a round when enough guests have joined, or can fill the minimum seats with bots.

| Game | Seats |
| --- | --- |
| UNO | 4–10 |
| Ludo | 2–4 |
| Tic Tac Toe | 2 |
| Chess | 2 |

Game descriptions and limits live in `arcade/catalog.mjs`. The server checks moves in `arcade/engine.mjs` and sends each player a private view through `arcade/rooms.mjs`. Keep one server replica. Rooms and the latest 50 chat messages live in memory, expire after 30 minutes of inactivity, and disappear on restart. Refresh in the same tab within 60 seconds to resume a seat. A bot replaces a departing player during a round.

Change the palette and font tokens in `src/app/globals.css`. Work Sans and Fugaz One are served locally. The table uses Poly Haven’s CC0 [Wood Table](https://polyhaven.com/a/wood_table) and [Wool Boucle](https://polyhaven.com/a/wool_boucle) textures in `public/boards`. Controls and chess pieces use Tabler Icons.

Two-player Ludo uses Red and Yellow. Every player sees their own yard at bottom left. The card game uses house rules with seven starting cards, star wildcards and a two-card penalty for missing the UNO call. Open the help icon during a match for the rules.

## Classic Tic Tac Toe

The original database-backed game remains at `/classic`. Its lobby, six-digit codes and statistics are separate from arcade rooms.

A live two-player tic-tac-toe app. Enter your name, create a room, and invite a friend with a six-digit code or a link. No account, email address, or password is needed.

### Classic features

- Anonymous guest sessions with display names (1–24 characters).
- Exactly two seats per room, enforced by database constraints and transactions.
- Invite links, copyable room codes, and remembered seats after refresh.
- Live player names, turns, moves, and reconnect support through Socket.IO.
- A line through the winning three cells and party confetti for wins.
- One-tap replays and draw detection.
- Landing-page statistics: rooms played, players online, and rounds finished.
- Mobile layouts and reduced-motion support.

## Stack

Next.js 16 App Router, React 19, TypeScript, Tailwind CSS 4, PostgreSQL, Prisma 7, and Socket.IO. A custom Node.js server runs Next.js and Socket.IO together.

The UI uses shadcn components with shared dark-theme tokens. Registry sources are configured in `components.json` and reusable controls live in `src/components/ui/`.

The redesign target, design decisions, and desktop/mobile verification artifacts live in `docs/ui-redesign/`. The target image is a development reference; the actual pages use semantic HTML and working controls.

## Local setup

Use Node.js 22.18+ (22.x), npm, and PostgreSQL. Node.js 22.18+ is needed for the built-in TypeScript support used by the unit tests. Docker Compose is optional for running PostgreSQL 16.

Run commands from the project root. On Windows PowerShell, use `npm.cmd` or `npx.cmd` if execution policy blocks `npm` or `npx`.

### 1. Install dependencies

```sh
npm ci
```

### 2. Configure the environment

Keep your existing `.env`, or copy the template:

```powershell
Copy-Item .env.example .env
```

On macOS/Linux, use `cp .env.example .env`.

Replace the `JWT_SECRET` placeholder with a random secret of at least 32 characters:

```sh
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Required PostgreSQL connection string. The template uses `localhost:5433/tictactoe`. |
| `JWT_SECRET` | Signs anonymous guest sessions stored in an HttpOnly cookie. Keep this stable across deployments so guests retain their seats. |
| `PORT` | HTTP and Socket.IO port. Defaults to `3001`. |
| `NEXT_PUBLIC_SOCKET_URL` | Optional public Socket.IO URL. Leave empty for the same origin, including `https://ttt.pallabdev.in`. It is embedded at build time. |

The custom server loads Next.js environment files before reading its settings. Prisma CLI loads `.env` through `prisma.config.ts`. Local `.env` files are excluded from Git and Docker builds.

`JWT_REFRESH_SECRET` and `NEXT_PUBLIC_APP_URL` from older configurations are no longer used.

### 3. Start PostgreSQL

```sh
docker compose up -d postgres
```

The supplied container uses database `tictactoe`, username `admin`, and password `admin123`, exposed on `localhost:5433`. Data persists in `pg_data`. Use these credentials for local development only.

Alternatively, create your own PostgreSQL database and update `DATABASE_URL`.

### 4. Generate the client and apply migrations

```sh
npx prisma generate
npx prisma migrate deploy
```

The database must be running before applying migrations. For intentional schema changes during development, use `npx prisma migrate dev --name describe_your_change`.

### 5. Start the app

```sh
npm run dev
```

Open [http://localhost:3001](http://localhost:3001). Use the npm scripts to start the custom server so Socket.IO runs alongside Next.js.

## Playing

1. Choose **Create a room** or **Join a friend** on the landing page.
2. Enter your display name. Creating a room reserves X for you.
3. Copy the invite link or six-digit room code and send it to a friend.
4. Your friend enters their name and joins as O. A third player cannot join.
5. Play until a win or draw, then choose **Play again**.

Guest seats are remembered by a signed browser cookie for 30 days. Use separate browsers or a private window to test two players. Tabs sharing the same cookie share a seat. Clearing cookies loses access to that guest seat.

The old `/login` URL redirects to the name-only lobby; account login and registration endpoints have been removed. Existing account records remain in the database for historical room references.

## Statistics

- **Rooms played** counts distinct rooms where two players have started a game.
- **Players online** counts distinct named guests with a connected Socket.IO session. Multiple tabs count once; unnamed visitors are excluded.
- **Rounds finished** counts wins and draws, including replays. Finishing a round increments this once.

Room and round counts persist in PostgreSQL. Presence updates on connect/disconnect, with Socket.IO heartbeat detection for interrupted connections. The landing page also refreshes statistics every 10 seconds. Presence currently covers one Node.js process; multiple app replicas require shared presence storage and a Socket.IO adapter.

The migration preserves existing rooms. Historical finished rooms count as one completed round because older versions did not store replay totals.

## Commands and checks

| Command | Purpose |
| --- | --- |
| `npm run dev` | Run the custom development server. |
| `npm run build` | Generate the Prisma client and build Next.js. |
| `npm start` | Start the custom production server on Windows or macOS/Linux. |
| `npm run lint` | Run ESLint. |
| `npm test` | Test every winning line, draws, and unfinished boards. |
| `npm run test:e2e` | Test guest entry, invites, concurrent joins/moves, presence, win effects, and replay in Chromium. |
| `npx prisma migrate deploy` | Apply committed database migrations. |
| `npx prisma studio` | Open the database browser. |

Install the test browser once before running browser tests:

```sh
npx playwright install chromium
npm run test:e2e
```

Browser tests start their own app on port `4317` with an isolated in-memory PostgreSQL-compatible PGlite database and apply the committed migrations. They do not connect to your configured or hosted database. PGlite serializes database work; test concurrent traffic against real PostgreSQL as well when changing transaction behavior. Failure traces and screenshots are written to `test-results/`.

UI checks also cover keyboard tabs, inline validation and recovery, copyable invite links, reduced motion, and desktop/mobile/landscape layouts. Their screenshots and interaction video are saved under `docs/ui-redesign/evidence/`.

## Production and Dokploy

Set production database credentials and `JWT_SECRET`, then run:

```sh
npm ci
npm run build
npx prisma migrate deploy
npm start
```

This release includes a new migration, `20261207000100_anonymous_play`. Apply it before starting the updated application. The supplied Dockerfile already runs migrations at container startup.

In Dokploy, route `ttt.pallabdev.in` to container port `3001`, enable HTTPS, and select Let's Encrypt. Leave `NEXT_PUBLIC_SOCKET_URL` empty when the app and Socket.IO share the same domain. HTTPS is required in production because guest cookies are marked secure. Hosting must support a persistent Node.js process and WebSocket connections.

### Supplied Docker Compose configuration

The supplied `compose.yaml` targets an existing VPS with an external `caddy_net` network and Caddy labels for `ttt.pallabdev.in`. For Dokploy deployments, configure routing through Dokploy's Domains settings and use its networks instead of the older Caddy integration.

Replace the Compose file's database credentials and JWT secret before production use. Its explicit `environment` entries override local `.env` values. Inside Docker, PostgreSQL uses hostname `postgres` and port `5432`.

For the existing Caddy setup, create `caddy_net` once if absent, then start the stack:

```sh
docker network create caddy_net
docker compose up -d --build
```

Caddy must be configured separately. The workflow in `.github/workflows/deploy.yml` deploys pushes to `main` using a self-hosted runner and the `VPS_HOST`, `VPS_USER`, and `VPS_SSH_KEY` repository secrets. Review its checkout path before using it on another server.

## Project layout

```text
src/app/          Landing page, lobby, room UI, and API routes
src/components/   Name entry, live statistics, and win confetti
src/lib/          Guest sessions, game rules, transactions, Prisma, and Socket.IO
src/generated/    Generated Prisma client (ignored by Git)
prisma/           Database schema and committed migrations
tests/            Game unit tests and isolated browser tests
server.js         Shared Next.js and Socket.IO server
compose.yaml      Original PostgreSQL and Caddy/VPS service configuration
Dockerfile        Production build, migrations, and startup
```
