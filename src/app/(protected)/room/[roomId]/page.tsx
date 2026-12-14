"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { IconArrowLeft as ArrowLeft, IconCheck as Check, IconAlertCircle as CircleAlert, IconCopy as Copy, IconLink as Link2, IconLoader2 as LoaderCircle, IconRotate as RotateCcw, IconTrophy as Trophy, IconWifi as Wifi, IconWifiOff as WifiOff } from "@tabler/icons-react";
import { useGuest } from "@/lib/guest-context";
import { api, RequestError, type Room } from "@/lib/api";
import { getSocket } from "@/lib/socket-client";
import { getWinningLine } from "@/lib/game";
import { RoomEntry } from "@/components/room-entry";
import { WinConfetti } from "@/components/win-confetti";
import { ArenaHeader } from "@/components/arena-shell";
import { GameMark } from "@/components/game-mark";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";

export default function RoomPage() {
  const { roomId } = useParams<{ roomId: string }>();
  const { player, loading } = useGuest();
  const [room, setRoom] = useState<Room | null>(null);
  const [checked, setChecked] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<"move" | "replay" | null>(null);
  const [live, setLive] = useState(false);
  const [copied, setCopied] = useState("");
  const roomRef = useRef<Room | null>(null);
  const actionPending = useRef(false);

  const receiveRoom = useCallback((next: Room) => {
    if (roomRef.current?.roomId === next.roomId && next.version < roomRef.current.version) return;
    roomRef.current = next;
    setRoom(next);
    setError("");
    localStorage.setItem("ttt_room_id", next.roomId);
  }, []);

  const refresh = useCallback(() => api.rooms.get(roomId)
    .then((response) => receiveRoom(response.data.room))
    .catch((failure: unknown) => {
      if (!(failure instanceof RequestError && [401, 403].includes(failure.status))) {
        setError(failure instanceof Error ? failure.message : "Could not load this room. Please refresh.");
      }
    }).finally(() => setChecked(true)), [roomId, receiveRoom]);

  useEffect(() => { if (!loading && player) void refresh(); }, [loading, player, refresh]);
  const joinedRoom = room?.roomId;
  useEffect(() => {
    if (!joinedRoom) return;
    let active = true;
    const socket = getSocket();
    const subscribe = () => {
      socket?.timeout(5000).emit("join-room", joinedRoom, (failure: Error | null, result: { ok: boolean }) => {
        if (!active) return;
        setLive(!failure && !!result?.ok);
        if (!failure && result?.ok) void refresh();
      });
    };
    const disconnected = () => setLive(false);
    const updated = ({ room: next }: { room: Room }) => { if (next.roomId === joinedRoom) receiveRoom(next); };
    socket?.on("connect", subscribe);
    socket?.on("disconnect", disconnected);
    socket?.on("room-updated", updated);
    if (socket?.connected) subscribe();
    const timer = setInterval(refresh, 5000);
    return () => {
      active = false;
      clearInterval(timer);
      socket?.emit("leave-room", joinedRoom);
      socket?.off("connect", subscribe);
      socket?.off("disconnect", disconnected);
      socket?.off("room-updated", updated);
    };
  }, [joinedRoom, receiveRoom, refresh]);

  useEffect(() => {
    if (!copied) return;
    const timeout = setTimeout(() => setCopied(""), 2500);
    return () => clearTimeout(timeout);
  }, [copied]);

  async function copyInvite(kind: "code" | "link") {
    try {
      await navigator.clipboard.writeText(kind === "code" ? roomId : `${window.location.origin}/room/${roomId}`);
      setCopied(kind);
    } catch { setError("Could not copy automatically. Select the room code or copy this page’s address instead."); }
  }
  async function makeMove(cellIndex: number) {
    if (!room || actionPending.current) return;
    actionPending.current = true;
    setBusy("move");
    setError("");
    try { receiveRoom((await api.rooms.move(roomId, cellIndex, room.version)).data.room); }
    catch (failure) { await refresh(); setError(failure instanceof Error ? failure.message : "Move failed. Please try again."); }
    finally { actionPending.current = false; setBusy(null); }
  }
  async function replay() {
    if (!room || actionPending.current) return;
    actionPending.current = true;
    setBusy("replay");
    setError("");
    try { receiveRoom((await api.rooms.restart(roomId, room.version)).data.room); }
    catch (failure) { await refresh(); setError(failure instanceof Error ? failure.message : "Could not restart. Please try again."); }
    finally { actionPending.current = false; setBusy(null); }
  }

  if (loading || (player && !checked && !room)) return (
    <div className="arena-page"><ArenaHeader compact /><main id="main-content" className="arena-container loading-shell" role="status" aria-label="Getting your room ready">
      <div className="w-full max-w-[480px] grid gap-5"><Skeleton className="h-8 w-48" /><Skeleton className="h-16 w-full" /><Skeleton className="aspect-square w-full rounded-2xl" /></div>
    </main></div>
  );

  if (!room) return (
    <div className="arena-page"><ArenaHeader compact />
      <main id="main-content" className="arena-container invite-main"><div className="invite-region">
        {error && <p role="alert" className="inline-error mb-5">{error}</p>}
        <RoomEntry inviteCode={roomId} defaultName={player?.name} onEntering={() => setChecked(true)} onJoined={receiveRoom} />
        <Link href="/lobby" className="previous-room"><ArrowLeft aria-hidden="true" className="size-4" />Back to lobby</Link>
      </div></main>
    </div>
  );

  const me = room.players.find((seat) => seat.userId === player?.id);
  const winner = room.players.find((seat) => seat.symbol === room.winner);
  const nextPlayer = room.players.find((seat) => seat.symbol === room.turn);
  const winningLine = room.status === "finished" ? getWinningLine(room.board) : null;
  const myTurn = room.status === "playing" && me?.symbol === room.turn;
  const status = room.status === "waiting" ? "Waiting for your friend…"
    : room.winner === "DRAW" ? "A draw! Time for a rematch?"
    : winner ? `${winner.user.name} wins!`
    : myTurn ? "Your move" : `${nextPlayer?.user.name ?? room.turn}’s turn`;
  const coordinate = (index: number) => 15.6667 + index * 34.3333;

  return (
    <div className="arena-page">
      <ArenaHeader compact />
      {winner && <WinConfetti key={`${room.id}-${room.completedRounds}`} />}
      <main id="main-content" className="arena-container room-main">
        <div className="room-heading">
          <div><p className="eyebrow text-primary mb-2">The arena is yours</p><h1>Room <span className="font-mono tracking-tight" translate="no">{roomId}</span></h1></div>
          <Button asChild variant="outline" className="min-h-11"><Link href="/lobby"><ArrowLeft aria-hidden="true" />Back<span className="hidden sm:inline"> to lobby</span></Link></Button>
        </div>
        <div className="room-layout">
          <aside className="room-sidebar" aria-label="Room details">
            <section>
              <h2>Meet your match</h2>
              <div className="room-players grid gap-3">
                {["X", "O"].map((symbol) => {
                  const seat = room.players.find((candidate) => candidate.symbol === symbol);
                  return <div key={symbol} className={`seat-card ${room.status === "playing" && room.turn === symbol ? "is-turn" : ""}`}>
                    <div className={`seat-symbol ${symbol === "X" ? "text-primary" : "text-player-o"}`}><GameMark symbol={symbol} /><span className="sr-only">Player {symbol}</span></div>
                    <div className="min-w-0 flex-1"><p className="seat-name">{seat?.user.name ?? "Open seat"}</p><p className="seat-detail">{seat?.userId === player?.id ? "You" : seat ? "Your opponent" : "Invite a friend"}</p></div>
                    {seat?.userId === player?.id && <Badge variant="outline" className="hidden sm:flex text-primary border-primary/25">You</Badge>}
                  </div>;
                })}
              </div>
            </section>
            <section className="room-code-block" aria-labelledby="invite-title">
              <div className="flex items-center justify-between gap-3"><h2 id="invite-title" className="!mb-0">Your room code</h2><Link2 aria-hidden="true" className="size-4 text-muted-foreground" /></div>
              <p className="room-code-value" translate="no">{roomId}</p>
              <div className="room-share-actions">
                <Button variant="outline" onClick={() => void copyInvite("link")}>
                  {copied === "link" ? <Check aria-hidden="true" /> : <Link2 aria-hidden="true" />}{copied === "link" ? "Link copied!" : "Copy invite link"}
                </Button>
                <Button variant="outline" onClick={() => void copyInvite("code")}>
                  {copied === "code" ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}{copied === "code" ? "Code copied!" : "Copy room code"}
                </Button>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed mt-4">{room.status === "waiting" ? "Send an invite to fill the second seat. This room is just for the two of you." : "Your invite always brings you back to this room."}</p>
            </section>
            <p className="room-tip"><strong>Small grid. Simple rules.</strong><br />X goes first. Take turns and get three in a row, column, or diagonal. A draw is just an invitation to play again.</p>
          </aside>
          <section className="room-board-panel" aria-label="Match">
            <div className="round-meta">
              <span>{room.players.length}/2 players · Round {room.completedRounds + (room.status === "finished" ? 0 : 1)}</span>
              <span className={`inline-flex items-center gap-1.5 ${live ? "text-primary" : "text-muted-foreground"}`} role="status">
                {live ? <Wifi aria-hidden="true" className="size-3.5" /> : <WifiOff aria-hidden="true" className="size-3.5" />}{live ? "Live" : "Reconnecting"}
              </span>
            </div>
            <div className={`game-status ${myTurn || winner ? "is-highlight" : ""}`}>
              <p role="status" aria-live="polite" className="min-w-0 break-words">{status}</p>
              {winner ? <Trophy aria-hidden="true" className="size-5 shrink-0 text-primary" /> : <Badge variant="outline" className={me?.symbol === "O" ? "text-player-o shrink-0" : "text-primary shrink-0"}>You are {me?.symbol}</Badge>}
            </div>
            <div className="game-board" aria-label="Tic-tac-toe board">
              {room.board.map((cell, index) => {
                const canMove = myTurn && !cell && !busy;
                return <button type="button" key={index} disabled={!canMove} onClick={() => void makeMove(index)}
                  data-mark={cell || undefined} aria-label={`Row ${Math.floor(index / 3) + 1}, column ${index % 3 + 1}: ${cell || "empty"}`}
                  className={`game-cell ${canMove ? "game-cell-playable" : ""} ${winningLine?.some((cellIndex) => cellIndex === index) ? "winning-cell" : ""}`}>
                  {cell && <><GameMark symbol={cell} className="cell-animate" /><span className="sr-only">{cell}</span></>}
                </button>;
              })}
              {winningLine && <svg className={`winning-line ${room.winner === "O" ? "text-player-o" : "text-primary"}`} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" data-testid="winning-line">
                <line x1={coordinate(winningLine[0] % 3)} y1={coordinate(Math.floor(winningLine[0] / 3))}
                  x2={coordinate(winningLine[2] % 3)} y2={coordinate(Math.floor(winningLine[2] / 3))} pathLength="1" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>}
            </div>
            {room.status === "finished" ? <Button disabled={!!busy} className="replay-button" onClick={() => void replay()}>
              {busy === "replay" ? <LoaderCircle aria-hidden="true" className="animate-spin motion-reduce:animate-none" /> : <RotateCcw aria-hidden="true" />}{busy === "replay" ? "Starting…" : "Play again"}
            </Button> : <p className="board-hint">{room.status === "waiting" ? "The game starts when your friend joins." : "Three in a row. Bragging rights included."}</p>}
            {error && <p role="alert" aria-live="polite" className="inline-error mt-5"><CircleAlert aria-hidden="true" className="size-4 shrink-0 mt-0.5" />{error}</p>}
          </section>
        </div>
        <p className="sr-only" role="status" aria-live="polite">{copied ? `${copied === "link" ? "Invite link" : "Room code"} copied to clipboard.` : ""}</p>
      </main>
    </div>
  );
}
