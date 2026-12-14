import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { readFileSync, readdirSync } from "node:fs";
import { spawn } from "node:child_process";
import assert from "node:assert/strict";

const db = await PGlite.create();
const migrations = readdirSync("prisma/migrations", { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort();
await db.exec(readFileSync(`prisma/migrations/${migrations[0]}/migration.sql`, "utf8"));
// Exercise the upgrade path with a pre-existing account and completed room.
await db.exec(`
  INSERT INTO "users" ("id","email","password","updatedAt") VALUES ('legacy-user','old@example.test','old-hash',now());
  INSERT INTO "rooms" ("id","roomId","status","winner","updatedAt") VALUES ('legacy-room','000001','finished','X',now());
  INSERT INTO "room_players" ("id","symbol","userId","roomId") VALUES ('legacy-seat','X','legacy-user','legacy-room');
`);
for (const migration of migrations.slice(1)) await db.exec(readFileSync(`prisma/migrations/${migration}/migration.sql`, "utf8"));
const legacy = await db.query('SELECT "completedRounds", "firstPlayedAt" FROM "rooms" WHERE "id" = $1', ["legacy-room"]);
assert.equal(legacy.rows[0].completedRounds, 1);
assert.ok(legacy.rows[0].firstPlayedAt);
const socketServer = new PGLiteSocketServer({ db, host: "127.0.0.1", port: 0, maxConnections: 20 });
await socketServer.start();
const app = spawn(process.execPath, ["server.js"], {
  stdio: "inherit",
  windowsHide: true,
  env: {
    ...process.env,
    NODE_ENV: "development",
    PGLITE_TEST: "1",
    PORT: "4317",
    DATABASE_URL: `postgresql://postgres:postgres@${socketServer.getServerConn()}/postgres`,
    JWT_SECRET: "isolated-test-secret-with-at-least-32-characters-only",
    NEXT_PUBLIC_SOCKET_URL: "",
  },
});
let stopping = false;
async function stop() {
  if (stopping) return;
  stopping = true;
  app.kill();
  await socketServer.stop();
  await db.close();
  process.exit(0);
}
process.on("SIGTERM", stop);
process.on("SIGINT", stop);
app.on("exit", async (code) => {
  if (stopping) return;
  await socketServer.stop();
  await db.close();
  process.exit(code ?? 1);
});
