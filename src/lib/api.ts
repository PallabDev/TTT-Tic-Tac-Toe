export interface Player { id: string; name: string }
export interface RoomPlayer {
  id: string;
  symbol: string;
  userId: string;
  user: Player;
}
export interface Room {
  id: string;
  roomId: string;
  board: string[];
  turn: string;
  status: string;
  winner: string | null;
  players: RoomPlayer[];
  version: number;
  completedRounds: number;
  createdAt: string;
  updatedAt: string;
}
export interface Stats { roomsPlayed: number; roundsPlayed: number; activePlayers: number }
interface ApiResponse<T> { success: boolean; data: T; message: string }

export class RequestError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<ApiResponse<T>> {
  const response = await fetch(`/api${endpoint}`, {
    ...options,
    cache: "no-store",
    headers: { "Content-Type": "application/json", ...options.headers },
  });
  const data = await response.json();
  if (!response.ok) throw new RequestError(data.message || "Request failed.", response.status);
  return data;
}

export const api = {
  players: {
    me: () => request<{ player: Player | null }>("/players"),
    save: (name: string) => request<{ player: Player }>("/players", { method: "POST", body: JSON.stringify({ name }) }),
  },
  stats: () => request<Stats>("/stats"),
  rooms: {
    create: () => request<{ room: Room }>("/rooms", { method: "POST" }),
    get: (code: string) => request<{ room: Room }>(`/rooms/${code}`),
    join: (code: string) => request<{ room: Room }>(`/rooms/${code}/join`, { method: "POST" }),
    move: (code: string, cellIndex: number, version: number) => request<{ room: Room }>(`/rooms/${code}/move`, { method: "POST", body: JSON.stringify({ cellIndex, version }) }),
    restart: (code: string, version: number) => request<{ room: Room }>(`/rooms/${code}/restart`, { method: "POST", body: JSON.stringify({ version }) }),
  },
};
