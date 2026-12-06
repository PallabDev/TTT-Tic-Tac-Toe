# T3 Arena - Multiplayer Tic-Tac-Toe

A two-player tic-tac-toe app with email/password accounts, six-digit room codes, live game updates, and replay support. Players can create a room, invite a friend, and return to their previous room from the lobby.

## Stack

- Next.js 16 App Router, React 19, TypeScript, and Tailwind CSS 4.
- PostgreSQL with Prisma 7 and the PostgreSQL driver adapter.
- Socket.IO on a custom Node.js HTTP server for live room updates.
- JWT access/refresh tokens and bcrypt password hashing.

## Local setup

Use Node.js 22.12+ (22.x), npm, and PostgreSQL. Docker with Compose is optional for running the supplied PostgreSQL 16 container.

Run commands from the project root. In Windows PowerShell, use `npm.cmd` or `npx.cmd` if script execution policy blocks `npm` or `npx`.

### 1. Install dependencies

```sh
npm ci
```

### 2. Configure the environment

If `.env` already exists, keep it and review its values. Otherwise copy the template:

```powershell
Copy-Item .env.example .env
```

On macOS/Linux, use `cp .env.example .env`.

The local `.env` created during initial setup already has fresh secrets. When copying the template, generate two different secrets by running this command twice, then replace `JWT_SECRET` and `JWT_REFRESH_SECRET` in `.env`:

```sh
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

`.env` is ignored by Git and excluded from Docker builds; `.env.example` contains shareable placeholders.

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Required PostgreSQL connection string. The template connects to the supplied container through `localhost:5433`. Change it if using another database. |
| `JWT_SECRET` | Required secret for signing access tokens. |
| `JWT_REFRESH_SECRET` | Required, separate secret for signing refresh tokens. |
| `PORT` | Server port, default `3001`. See the shell override below. |
| `NEXT_PUBLIC_SOCKET_URL` | Optional Socket.IO server URL. Empty uses the browser's current origin. Public value embedded at build time. |

Prisma CLI loads `.env` through `prisma.config.ts`, and Next.js loads it for the application. The custom server reads `PORT` before Next.js loads `.env`, so changing the port requires setting it in the shell too:

```powershell
$env:PORT = "3002"
npm run dev
```

On macOS/Linux, use `PORT=3002 npm run dev`. `NEXT_PUBLIC_APP_URL` is present in the supplied Compose configuration but is currently unused by the application.

### 3. Start PostgreSQL

To use the supplied database container:

```sh
docker compose up -d postgres
```

This exposes PostgreSQL at `localhost:5433` with database `tictactoe`, user `admin`, and password `admin123`, matching the template. Data persists in the `pg_data` volume. These credentials are for local development.

Alternatively, create a PostgreSQL database yourself and update `DATABASE_URL`.

### 4. Generate the client and apply migrations

```sh
npx prisma generate
npx prisma migrate deploy
```

The database must be running before applying migrations. When intentionally changing the schema during development, use `npx prisma migrate dev --name describe_your_change` to create a new migration.

### 5. Start the app

```sh
npm run dev
```

Open [http://localhost:3001](http://localhost:3001). Use the custom server through the npm scripts so Socket.IO starts alongside Next.js.

## Playing a match

1. Open the login page and register an account.
2. Create a room from the lobby and share its six-digit code.
3. Have your friend sign in with a different account and join using that code. For local testing, use another browser or a private window.
4. The creator plays X and the second player plays O. Take turns until a win or draw, then use the replay control to start another round.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Run the custom server in development mode. |
| `npm run build` | Generate the Prisma client and build Next.js. |
| `npm start` | Run the custom server in production mode on a POSIX shell. |
| `npm run lint` | Run ESLint. |
| `npx prisma migrate deploy` | Apply committed database migrations. |
| `npx prisma studio` | Open the database browser. |

There is currently no automated test script configured.

## Production

For a Node.js deployment, set production database credentials and separate JWT secrets, then run:

```sh
npm ci
npm run build
npx prisma migrate deploy
npm start
```

The current `start` script uses POSIX environment-variable syntax. On Windows PowerShell, replace `npm start` with:

```powershell
$env:NODE_ENV = "production"
node server.js
```

Use HTTPS for production because refresh-token cookies are marked secure. Hosting must support a persistent Node.js process and Socket.IO connections; a standard serverless Next.js deployment does not run this custom server.

### Docker and VPS deployment

The Dockerfile builds the app, then applies committed migrations before starting the production server. `compose.yaml` runs both PostgreSQL and the web service, exposing the app on port `3001`.

The supplied Compose file targets a VPS with an external `caddy_net` network and a Caddy reverse proxy for `ttt.pallabdev.in`. Before deploying, replace its database credentials, JWT secrets, and domain settings. Its explicit `environment` values take precedence over `.env`; changing the local `.env` alone does not change the container's credentials or secrets. Inside Docker, the database hostname is `postgres` and the port is `5432`.

Create the shared network once if it does not already exist, then start the stack:

```sh
docker network create caddy_net
docker compose up -d --build
```

Caddy must be configured separately to serve the domain over HTTPS. The GitHub Actions workflow in `.github/workflows/deploy.yml` deploys pushes to `main` using a self-hosted runner and the `VPS_HOST`, `VPS_USER`, and `VPS_SSH_KEY` repository secrets. Review its target checkout path before using it on another server.

## Project layout

```text
src/app/          Pages and API route handlers for authentication and rooms
src/lib/          Authentication, API client, Prisma, and Socket.IO helpers
src/generated/    Prisma client generated locally (ignored by Git)
prisma/           Database schema and committed migrations
server.js         Shared HTTP server for Next.js and Socket.IO
prisma.config.ts  Prisma CLI configuration and environment loading
compose.yaml      PostgreSQL and VPS web service configuration
Dockerfile        Production build and startup
```
