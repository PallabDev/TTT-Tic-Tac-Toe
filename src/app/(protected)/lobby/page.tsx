"use client";

import Link from "next/link";
import { Suspense, useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";
import { IconArrowUpRight as ArrowUpRight, IconLink as Link2, IconShieldCheck as ShieldCheck, IconBolt as Zap } from "@tabler/icons-react";
import { useGuest } from "@/lib/guest-context";
import { ArenaHeader, ArenaFooter } from "@/components/arena-shell";
import { RoomEntry } from "@/components/room-entry";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

function subscribeToStoredRoom(onChange: () => void) {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}
function readStoredRoom() {
  const code = localStorage.getItem("ttt_room_id");
  return code && /^\d{6}$/.test(code) ? code : null;
}

function EntrySkeleton() {
  return <Card className="entry-card" aria-label="Getting your seat ready" role="status"><Skeleton className="h-7 w-2/3" /><Skeleton className="h-4 w-full" /><Skeleton className="h-14 w-full mt-4" /><Skeleton className="h-28 w-full" /><Skeleton className="h-12 w-full" /></Card>;
}

function LobbyContent() {
  const { player, loading } = useGuest();
  const params = useSearchParams();
  const previousRoom = useSyncExternalStore(subscribeToStoredRoom, readStoredRoom, () => null);
  const mode = params.get("mode") === "join" ? "join" : "create";

  return (
    <div className="arena-page">
      <ArenaHeader compact />
      <main id="main-content" className="arena-container lobby-main">
        <section className="lobby-copy">
          <p className="eyebrow text-primary">Good company. Better competition.</p>
          <h1>Bring a friend.<br /><span>Bring your game.</span></h1>
          <p>No queues. No strangers. Just the two of you and a nine-square score to settle.</p>
          <div className="lobby-facts">
            <div className="lobby-fact"><ShieldCheck aria-hidden="true" />Private room. Exactly two seats.</div>
            <div className="lobby-fact"><Link2 aria-hidden="true" />Invite with a link or a six-digit code.</div>
            <div className="lobby-fact"><Zap aria-hidden="true" />Live moves. Instant rematches.</div>
          </div>
        </section>
        <section className="entry-region" aria-label="Enter the arena">
          {loading ? <EntrySkeleton /> : <RoomEntry defaultName={player?.name} mode={mode} />}
          {player && previousRoom && <Link className="previous-room" href={`/room/${previousRoom}`}>Continue previous room <ArrowUpRight aria-hidden="true" className="size-4" /></Link>}
        </section>
      </main>
      <ArenaFooter />
    </div>
  );
}

export default function LobbyPage() {
  return <Suspense fallback={<div className="arena-container loading-shell"><EntrySkeleton /></div>}><LobbyContent /></Suspense>;
}
