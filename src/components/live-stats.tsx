"use client";

import { useEffect, useState } from "react";
import { api, type Stats } from "@/lib/api";
import { getSocket } from "@/lib/socket-client";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { IconInfoCircle as Info } from "@tabler/icons-react";

export function LiveStats() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  useEffect(() => {
    let active = true;
    const refresh = () => api.stats().then((response) => {
      if (active) { setStats(response.data); setUnavailable(false); }
    }).catch(() => { if (active) setUnavailable(true); });
    void refresh();
    const timer = setInterval(refresh, 10000);
    const socket = getSocket();
    const presence = ({ activePlayers }: { activePlayers: number }) => {
      setStats((current) => current ? { ...current, activePlayers } : current);
    };
    socket?.on("presence-updated", presence);
    socket?.on("stats-updated", refresh);
    socket?.on("connect", refresh);
    return () => {
      active = false;
      clearInterval(timer);
      socket?.off("presence-updated", presence);
      socket?.off("stats-updated", refresh);
      socket?.off("connect", refresh);
    };
  }, []);

  const entries = [
    { label: "Rooms played", value: stats?.roomsPlayed, description: "Rooms where two players started a game" },
    { label: "Players online", value: stats?.activePlayers, description: "Named players connected right now" },
    { label: "Rounds finished", value: stats?.roundsPlayed, description: "Completed wins and draws, including replays" },
  ];
  return (
    <section aria-label="Arena activity" className="stats-section">
      <div className="stats-grid">
        {entries.map((entry) => <div key={entry.label} className="stat-item" title={entry.description}>
          <div className="stat-label">{entry.label}
            <Tooltip><TooltipTrigger asChild><button type="button" className="hidden sm:inline-flex size-6 items-center justify-center rounded-md hover:text-foreground"
              aria-label={`About ${entry.label.toLowerCase()}`}><Info aria-hidden="true" className="size-3" /></button></TooltipTrigger>
              <TooltipContent>{entry.description}</TooltipContent></Tooltip>
          </div>
          <strong className="stat-value">{entry.value === undefined ? <Skeleton className="w-12 h-7 mt-2" aria-label="Loading activity" /> : new Intl.NumberFormat("en").format(entry.value)}</strong>
        </div>)}
      </div>
      {unavailable && <p className="stats-note" role="status">Activity is temporarily unavailable. Retrying…</p>}
    </section>
  );
}
