"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { api, type Player } from "./api";
import { getSocket } from "./socket-client";

interface GuestContextValue {
  player: Player | null;
  loading: boolean;
  error: string;
  saveName: (name: string) => Promise<Player>;
}

const GuestContext = createContext<GuestContextValue | null>(null);

export function GuestProvider({ children }: { children: ReactNode }) {
  const [player, setPlayer] = useState<Player | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    api.players.me()
      .then((response) => { if (!cancelled) setPlayer(response.data.player); })
      .catch(() => { if (!cancelled) setError("Could not restore your session. You can enter your name to try again."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  // Reconnect after a new guest cookie is issued so presence uses the new identity.
  useEffect(() => {
    if (loading) return;
    const socket = getSocket();
    socket?.connect();
    return () => { socket?.disconnect(); };
  }, [loading, player?.id]);

  async function saveName(name: string) {
    const response = await api.players.save(name);
    setPlayer(response.data.player);
    setError("");
    return response.data.player;
  }

  return <GuestContext.Provider value={{ player, loading, error, saveName }}>{children}</GuestContext.Provider>;
}

export function useGuest() {
  const context = useContext(GuestContext);
  if (!context) throw new Error("useGuest must be used within GuestProvider");
  return context;
}
