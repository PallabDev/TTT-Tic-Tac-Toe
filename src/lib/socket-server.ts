import type { Server } from "socket.io";

export function getSocketServer(): Server | undefined {
  return (globalThis as typeof globalThis & { io?: Server }).io;
}

export function getActivePlayerCount() {
  const sockets = getSocketServer()?.sockets.sockets.values();
  if (!sockets) return 0;
  return new Set(Array.from(sockets).map((socket) => socket.data.playerId).filter(Boolean)).size;
}

export function triggerSocketEvent(roomId: string, eventName: string, data: unknown) {
  getSocketServer()?.to(`room-${roomId}`).emit(eventName, data);
}
