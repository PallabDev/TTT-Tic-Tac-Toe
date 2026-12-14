import { randomInt } from "node:crypto";
import { games } from "./catalog.mjs";
import { botMove, ludoMoves, move, start, view } from "./engine.mjs";

const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const code = () =>
  Array.from({ length: 7 }, () => alphabet[randomInt(alphabet.length)]).join(
    "",
  );
const idle = 30 * 60_000;
export function install(io) {
  const rooms = new Map();
  const limits = new Map();
  const namespace = io.of("/arcade");
  // Keep the turn locked until every client has seen the dice animation.
  function play(room, player, action) {
    const round = room.round;
    if (
      !round ||
      room.rolling || room.playback || room.paused || room.autoMove ||
      round.turn !== player ||
      round.winner !== null
    )
      return false;
    if (round.kind === "ludo" && !round.roll && action === "roll") {
      room.rolling = true;
      room.rollingSnapshot = structuredClone(round);
      move(round, player, action);
      room.rollingValue = round.die.value;
      setTimeout(() => {
        if (rooms.get(room.id) !== room || room.round !== round) return;
        room.rolling = false;
        room.rollingSnapshot = null;
        room.rollingValue = null;
        if (round.turn !== player) pause(room, round);
        else if (round.roll) {
          const legal = ludoMoves(round);
          if (legal.length === 1) {
            room.autoMove = true;
            setTimeout(() => {
              if (rooms.get(room.id) !== room || room.round !== round) return;
              room.autoMove = false;
              play(room, player, legal[0]);
            }, 700);
          }
        }
        push(room);
      }, 2300);
    } else if (round.kind === "ludo" && round.roll) {
      const before = round.pawns.map((team) => [...team]);
      if (!move(round, player, action)) return false;
      const from = before[player][action];
      const to = round.pawns[player][action];
      room.playback = { ...round, pawns: before, turn: player, winner: null, roll: null };
      let step = from;
      const tick = () => {
        if (rooms.get(room.id) !== room || room.round !== round) return;
        step = step < 0 ? 0 : step + 1;
        room.playback.pawns[player][action] = step;
        push(room);
        if (step < to) setTimeout(tick, 300);
        else setTimeout(() => {
          if (rooms.get(room.id) !== room || room.round !== round) return;
          room.playback = null;
          pause(room, round);
          push(room);
        }, 300);
      };
      setTimeout(tick, 180);
    } else {
      if (!move(round, player, action)) return false;
      if (round.kind === "uno" && action !== "uno") {
        round.lastAction = {
          id: (round.lastAction?.id ?? 0) + 1,
          player,
          kind: action === "draw" ? "draw" : "play",
        };
      }
    }
    push(room);
    return true;
  }
  function pause(room, round) {
    room.paused = true;
    setTimeout(() => {
      if (rooms.get(room.id) !== room || room.round !== round) return;
      room.paused = false;
      push(room);
    }, 1200);
  }
  function push(room) {
    const { id, kind, players, chat, round } = room;
    const seats = players.map((p) => ({
      name: p.name,
      online: !!p.socket,
      bot: !!p.bot,
    }));
    players.forEach((p, me) =>
      p.socket?.emit("state", {
        id,
        kind,
        seats,
        me,
        host: players.findIndex((seat) => !seat.bot),
        rolling: !!room.rolling,
        rollingValue: room.rollingValue ?? null,
        busy: !!room.playback || !!room.paused || !!room.autoMove,
        chat,
        round: round ? view(room.rollingSnapshot || room.playback || round, me) : null,
      }),
    );
    if (
      !room.timer &&
      !room.rolling &&
      !room.playback && !room.paused && !room.autoMove &&
      round &&
      round.winner === null &&
      players[round.turn].bot &&
      players.some((p) => p.socket)
    ) {
      room.timer = setTimeout(
        () => {
          room.timer = null;
          if (
            rooms.has(id) &&
            players.some((p) => p.socket) &&
            room.round === round &&
            round.winner === null
          ) {
            play(room, round.turn, botMove(round));
          }
        },
        round.kind === "ludo" ? 1200 : 700,
      );
    }
  }
  function remove(room, seat) {
    if (room.round) {
      seat.bot = true;
      seat.name = "Bot " + (room.players.indexOf(seat) + 1);
      seat.key = null;
      seat.socket = null;
    } else room.players.splice(room.players.indexOf(seat), 1);
    if (room.players.every((p) => p.bot)) rooms.delete(room.id);
    else push(room);
  }
  setInterval(() => {
    const now = Date.now();
    for (const [ip, b] of limits) if (now > b.until) limits.delete(ip);
    for (const room of rooms.values()) {
      if (now - room.updated > idle) {
        rooms.delete(room.id);
        room.players.forEach((p) =>
          p.socket?.emit(
            "closed",
            "Room expired after 30 minutes of inactivity.",
          ),
        );
      } else
        for (const p of [...room.players]) {
          if (!p.bot && !p.socket && now - p.left > 60_000) remove(room, p);
        }
    }
  }, 5000).unref();

  namespace.on("connection", (socket) => {
    let room,
      seat,
      lastChat = 0,
      windowEnd = 0,
      events = 0;
    const fail = (message) => socket.emit("problem", message);
    const active = () =>
      room && rooms.get(room.id) === room && seat?.socket === socket;
    socket.use((_, next) => {
      if (Date.now() > windowEnd) {
        windowEnd = Date.now() + 1000;
        events = 0;
      }
      if (++events > 25) return socket.disconnect();
      next();
    });
    socket.on("enter", (data) => {
      if (
        active() ||
        !data ||
        typeof data.key !== "string" ||
        !/^[a-f0-9]{48}$/.test(data.key)
      )
        return fail("Invalid session.");
      const ip = socket.handshake.address;
      let bucket = limits.get(ip);
      if (!bucket || Date.now() > bucket.until) {
        bucket = { until: Date.now() + 60000, attempts: 0 };
        limits.set(ip, bucket);
      }
      if (++bucket.attempts > 90)
        return fail("Too many requests. Try again in a minute.");
      const { key, id, kind } = data;
      if (id) {
        room = rooms.get(id);
        if (!room) return fail("Room not found. Check your code.");
        if (kind && room.kind !== kind)
          return fail("This code is for another game. Check the invitation.");
      } else {
        if (
          typeof kind !== "string" ||
          !Object.hasOwn(games, kind) ||
          rooms.size >= 1000
        )
          return fail("Cannot create a room right now.");
        let next = code();
        while (rooms.has(next)) next = code();
        room = { id: next, kind, players: [], chat: [], updated: Date.now() };
        rooms.set(next, room);
      }
      seat = room.players.find((p) => p.key === key);
      if (!seat) {
        if (room.round || room.players.length >= games[room.kind].max)
          return fail("This room is full or already playing.");
        const name =
          typeof data.name === "string"
            ? data.name
                .replace(/[\p{C}]/gu, "")
                .trim()
                .slice(0, 18)
            : "";
        seat = { key, name: name || "Guest " + randomInt(100, 1000) };
        room.players.push(seat);
      }
      seat.socket?.emit("closed", "Session resumed in another tab.");
      seat.socket = socket;
      room.updated = Date.now();
      push(room);
    });
    socket.on("begin", (bots) => {
      if (!active() || room.round?.winner === null) return;
      if (room.players.find((p) => !p.bot) !== seat)
        return fail("Only the host can start the game.");
      if (room.players.some((p) => !p.bot && !p.socket))
        return fail("Waiting for disconnected players to reconnect or leave.");
      const min = games[room.kind].min;
      if (bots === true)
        while (room.players.length < min)
          room.players.push({
            bot: true,
            name: "Bot " + (room.players.length + 1),
          });
      if (room.players.length < min) return fail("Waiting for more players.");
      room.round = start(room.kind, room.players.length);
      room.updated = Date.now();
      push(room);
    });
    socket.on("move", (action) => {
      if (!active() || !room.round) return;
      if (!play(room, room.players.indexOf(seat), action))
        return fail("That move is unavailable.");
      room.updated = Date.now();
    });
    socket.on("chat", (text) => {
      if (
        !active() ||
        typeof text !== "string" ||
        !text.trim() ||
        text.length > 240
      )
        return;
      if (Date.now() - lastChat < 600)
        return fail("Please wait a moment between messages.");
      lastChat = room.updated = Date.now();
      room.chat.push({ name: seat.name, player: room.players.indexOf(seat), text: text.trim(), time: lastChat });
      if (room.chat.length > 50) room.chat.shift();
      push(room);
    });
    socket.on("leave", () => {
      if (active()) remove(room, seat);
      room = null;
      socket.emit("left");
    });
    socket.on("disconnect", () => {
      if (!active()) return;
      seat.socket = null;
      seat.left = Date.now();
      push(room);
    });
  });
}
