import { randomInt } from "node:crypto";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "./prisma";
import { ApiError } from "./errors";
import { playerSelect } from "./session";
import { getWinner } from "./game";
import { getSocketServer, triggerSocketEvent } from "./socket-server";

export const roomInclude = { players: { select: {
  id: true, symbol: true, userId: true, user: { select: playerSelect },
} } } as const;

// Retry serializable conflicts so simultaneous joins/moves never overwrite each other.
async function transaction<T>(action: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await prisma.$transaction(action, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && ["P2034", "P2002"].includes(error.code)) {
        if (attempt < 4) continue;
        throw new ApiError(409, "The room changed. Please try again.");
      }
      throw error;
    }
  }
  throw new ApiError(409, "Please try again.");
}

function validateRoomCode(roomId: string) {
  if (!/^\d{6}$/.test(roomId)) throw new ApiError(400, "Enter a valid six-digit room code.");
}

export async function createRoom(userId: string) {
  return transaction((tx) => tx.room.create({
    data: { roomId: String(randomInt(100000, 1000000)), players: { create: { userId, symbol: "X" } } },
    include: roomInclude,
  }));
}

export async function joinRoom(roomId: string, userId: string) {
  validateRoomCode(roomId);
  const room = await transaction(async (tx) => {
    const current = await tx.room.findUnique({ where: { roomId }, include: roomInclude });
    if (!current) throw new ApiError(404, "Room not found. Check your invite code.");
    if (current.players.some((p) => p.userId === userId)) return current;
    if (current.players.length >= 2) throw new ApiError(409, "This room is full. Only two players can join.");
    await tx.roomPlayer.create({ data: { roomId: current.id, userId, symbol: "O" } });
    return tx.room.update({
      where: { id: current.id },
      data: { status: "playing", firstPlayedAt: current.firstPlayedAt ?? new Date(), version: { increment: 1 } },
      include: roomInclude,
    });
  });
  triggerSocketEvent(roomId, "room-updated", { room });
  getSocketServer()?.emit("stats-updated");
  return room;
}

export async function getRoom(roomId: string, userId: string) {
  validateRoomCode(roomId);
  const room = await prisma.room.findUnique({ where: { roomId }, include: roomInclude });
  if (!room) throw new ApiError(404, "Room not found.");
  if (!room.players.some((p) => p.userId === userId)) throw new ApiError(403, "Join this room before viewing the game.");
  return room;
}

export async function moveInRoom(roomId: string, userId: string, cellIndex: unknown, version: unknown) {
  validateRoomCode(roomId);
  if (typeof cellIndex !== "number" || !Number.isInteger(cellIndex) || cellIndex < 0 || cellIndex > 8) {
    throw new ApiError(400, "Invalid board cell.");
  }
  const room = await transaction(async (tx) => {
    const current = await tx.room.findUnique({ where: { roomId }, include: roomInclude });
    if (!current) throw new ApiError(404, "Room not found.");
    const player = current.players.find((p) => p.userId === userId);
    if (!player) throw new ApiError(403, "You are not part of this room.");
    if (version !== current.version) throw new ApiError(409, "The board changed. Please try your move again.");
    if (current.status !== "playing") throw new ApiError(409, "The game is not active.");
    if (player.symbol !== current.turn) throw new ApiError(409, "It is not your turn.");
    if (current.board[cellIndex]) throw new ApiError(409, "That cell is already filled.");
    const board = [...current.board];
    board[cellIndex] = player.symbol;
    const winner = getWinner(board);
    return tx.room.update({
      where: { id: current.id },
      data: {
        board, turn: current.turn === "X" ? "O" : "X",
        winner, status: winner ? "finished" : "playing",
        completedRounds: { increment: winner ? 1 : 0 }, version: { increment: 1 },
      },
      include: roomInclude,
    });
  });
  triggerSocketEvent(roomId, "room-updated", { room });
  if (room.winner) getSocketServer()?.emit("stats-updated");
  return room;
}

export async function restartRoom(roomId: string, userId: string, version: unknown) {
  validateRoomCode(roomId);
  const room = await transaction(async (tx) => {
    const current = await tx.room.findUnique({ where: { roomId }, include: roomInclude });
    if (!current) throw new ApiError(404, "Room not found.");
    if (!current.players.some((p) => p.userId === userId)) throw new ApiError(403, "You are not part of this room.");
    if (version !== current.version || current.status !== "finished") throw new ApiError(409, "This round has already restarted or is still playing.");
    if (current.players.length !== 2) throw new ApiError(409, "Two players are needed to replay.");
    return tx.room.update({
      where: { id: current.id },
      data: {
        board: Array(9).fill(""), turn: "X", status: "playing", winner: null,
        version: { increment: 1 },
      },
      include: roomInclude,
    });
  });
  triggerSocketEvent(roomId, "room-updated", { room });
  return room;
}
