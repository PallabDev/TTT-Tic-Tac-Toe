import { io, type Socket } from "socket.io-client";

let socket: Socket | null = null;

export function getSocket(): Socket | null {
  if (typeof window === "undefined") return null;
  socket ??= io(process.env.NEXT_PUBLIC_SOCKET_URL || window.location.origin, {
    autoConnect: false,
    withCredentials: true,
    transports: ["websocket", "polling"],
  });
  return socket;
}
