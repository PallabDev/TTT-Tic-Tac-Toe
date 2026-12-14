/* eslint-disable @typescript-eslint/no-require-imports */
const { createServer } = require("node:http");
const { parse } = require("node:url");
const { loadEnvConfig } = require("@next/env");
const next = require("next");
const { Server } = require("socket.io");
const { Pool } = require("pg");
const { parse: parseCookie } = require("cookie");

if (process.argv.includes("--production")) process.env.NODE_ENV = "production";
const dev = process.env.NODE_ENV !== "production";
loadEnvConfig(process.cwd(), dev);
const port = parseInt(process.env.PORT || "3001", 10);
const app = next({ dev, port });
const handle = app.getRequestHandler();

app.prepare().then(async () => {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    throw new Error("Set JWT_SECRET to a random secret of at least 32 characters.");
  }
  const { jwtVerify } = await import("jose");
  const secret = new TextEncoder().encode(process.env.JWT_SECRET);
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 5 });
  const httpServer = createServer((req, res) => handle(req, res, parse(req.url, true)));
  const io = new Server(httpServer, {
    maxHttpBufferSize: 8192,
    transports: ["websocket", "polling"],
    allowRequest(req, callback) {
      const origin = req.headers.origin;
      const host = req.headers.host;
      try {
        callback(null, !origin || new URL(origin).host === host);
      } catch {
        callback(null, false);
      }
    },
  });
  global.io = io;
  const { install } = await import("./arcade/rooms.mjs");
  install(io);

  // Guest identity comes from a signed HttpOnly cookie, never from client-supplied IDs.
  io.use(async (socket, done) => {
    const token = parseCookie(socket.request.headers.cookie || "").ttt_guest;
    if (token) {
      try {
        const { payload } = await jwtVerify(token, secret, { algorithms: ["HS256"], audience: "ttt-guest" });
        if (payload.sub) socket.data.playerId = payload.sub;
      } catch {
        // Unnamed visitors may subscribe to public activity statistics.
      }
    }
    done();
  });

  function broadcastPresence() {
    const playerIds = [...io.sockets.sockets.values()].map((socket) => socket.data.playerId).filter(Boolean);
    io.emit("presence-updated", { activePlayers: new Set(playerIds).size });
  }

  io.on("connection", (socket) => {
    broadcastPresence();
    socket.on("join-room", async (roomId, acknowledge) => {
      const respond = typeof acknowledge === "function" ? acknowledge : () => {};
      if (typeof roomId !== "string" || !/^\d{6}$/.test(roomId) || !socket.data.playerId) {
        return respond({ ok: false });
      }
      try {
        const result = await pool.query(
          'SELECT 1 FROM "room_players" p JOIN "rooms" r ON r."id" = p."roomId" WHERE r."roomId" = $1 AND p."userId" = $2',
          [roomId, socket.data.playerId],
        );
        if (!result.rowCount || !socket.connected) return respond({ ok: false });
        await socket.join(`room-${roomId}`);
        respond({ ok: true });
      } catch (error) {
        console.error("Room subscription failed:", error.message);
        respond({ ok: false });
      }
    });
    socket.on("leave-room", (roomId) => {
      if (typeof roomId === "string") socket.leave(`room-${roomId}`);
    });
    socket.on("disconnect", broadcastPresence);
  });

  httpServer.listen(port, "0.0.0.0", () => {
    console.log(`> Server listening at http://localhost:${port} as ${dev ? "development" : "production"}`);
  });

  async function shutdown() {
    io.close();
    await pool.end();
    await app.close();
    httpServer.close(() => process.exit(0));
  }
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}).catch((error) => {
  console.error(error);
  process.exit(1);
});
