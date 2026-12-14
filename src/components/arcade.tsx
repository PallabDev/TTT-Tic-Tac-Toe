"use client";
import { useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import Link from "next/link";
import { Dialog } from "radix-ui";
import {
  IconArrowRight as ArrowRight,
  IconLink as Link2,
  IconHourglass as Hourglass,
  IconCheck as Check,
  IconCopy as Copy,
  IconCrown as Crown,
  IconLogout as DoorOpen,
  IconKey as KeyRound,
  IconMessageCircle as MessageCircle,
  IconSend as Send,
  IconUsers as UsersRound,
  IconX as X,
  IconVolume as Volume2,
  IconVolumeOff as VolumeX,
  IconHelp as CircleHelp,
  IconUserCircle,
  IconRobot,
  IconCards,
} from "@tabler/icons-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { GameArt, type Kind } from "@/components/game-art";
import { Board, Dice, PawnIcon, type Round } from "@/components/arcade-boards";
import { games, ludoColors, corner } from "../../arcade/catalog.mjs";

type Room = {
  id: string;
  host: number;
  rolling: boolean;
  rollingValue: number | null;
  busy: boolean;
  kind: Kind;
  me: number;
  seats: { name: string; online: boolean; bot: boolean }[];
  round: Round | null;
  chat: { name: string; player?: number; text: string; time: number }[];
};
type Panel = "join" | "help" | "chat" | "leave" | null;
function players(kind: Kind) {
  const { min, max } = games[kind];
  return (min === max ? min : min + "–" + max) + " players";
}
function Roster({ room }: { room: Room }) {
  const { kind, round, seats, host, me } = room;
  return (
    <ol className={"roster roster-" + kind}>
      {seats.map(({ name, bot, online }, i) => {
        const active = round?.winner === null && round.turn === i;
        const tone = kind === "ludo" ? corner(i, seats.length) : i;
        const label =
          kind === "ludo" ? (
            ludoColors[tone]
          ) : kind === "chess" ? (
            ["White", "Black"][i]
          ) : kind === "grid" ? (
            "Player " + "XO"[i]
          ) : round?.counts ? (
            <span className="count" aria-label={round.counts[i] + " cards"}>
              <IconCards size={14} />
              {round.counts[i]}
            </span>
          ) : (
            "Player " + (i + 1)
          );
        return (
          <li
            key={i}
            className={`tone${tone} ${active ? "current" : ""}`}
            aria-current={active ? "step" : undefined}
          >
            <span className="player-avatar" aria-hidden>
              {bot ? <IconRobot /> : <IconUserCircle />}
            </span>
            <div>
              <strong title={name}>{name}</strong>
              <small>
                {label}
                {!bot && !online ? " · Away" : ""}
              </small>
            </div>
            <div className="roles">
              {i === host && (
                <span>
                  <Crown size={15} aria-label="Host" />
                  {!round && "Host"}
                </span>
              )}
              {i === me && <b>You</b>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function EntryForm({
  setup = false,
  kind,
  connected,
  send,
  initialCode = "",
}: {
  setup?: boolean;
  kind?: Kind;
  connected: boolean;
  send: (event: string, value: unknown) => void;
  initialCode?: string;
}) {
  const [code, setCode] = useState(initialCode);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        sessionStorage.arcadeKey ??= Array.from(
          crypto.getRandomValues(new Uint8Array(24)),
          (b) => b.toString(16).padStart(2, "0"),
        ).join("");
        send("enter", {
          key: sessionStorage.arcadeKey,
          kind,
          id: setup ? undefined : code.trim().toUpperCase(),
          name: new FormData(e.currentTarget).get("name"),
        });
      }}
    >
      {!setup && (
        <label>
          Room code
          <Input
            value={code}
            required
            minLength={7}
            maxLength={7}
            placeholder="7 characters"
            pattern="[A-Za-z0-9]{7}"
            autoComplete="off"
            onChange={(e) => setCode(e.target.value.toUpperCase())}
          />
        </label>
      )}
      <label>
        Nickname (optional)
        <Input
          name="name"
          maxLength={18}
          placeholder="Play as a guest"
          autoComplete="off"
        />
      </label>
      <Button className="play" disabled={!connected}>
        {!connected ? "Connecting…" : setup ? "Create room" : "Join room"}
        <ArrowRight />
      </Button>
    </form>
  );
}

export default function Arcade({ kind }: { kind?: Kind }) {
  const socket = useRef<Socket | null>(null);
  const [room, setRoom] = useState<Room | null>(null);
  const [panel, open] = useState<Panel>(null);
  const [code, setCode] = useState("");
  const [error, report] = useState("");
  const [connected, connect] = useState(false);
  const [copied, copy] = useState("");
  const [seen, read] = useState(0);
  const [sound, toggle] = useState(true);
  const messages = useRef<HTMLDivElement>(null);
  const last = room?.chat.at(-1)?.time || 0;
  const r = room?.round;
  const game = room && games[room.kind];
  const host = room?.me === room?.host;
  const turnName = room && r ? room.seats[r.turn].name : "";
  const result =
    room && r
      ? r.winner === null
        ? room.rolling
          ? turnName + " is rolling…"
          : (r.turn === room.me ? "Your turn" : turnName + "’s turn") +
            (r.check ? " · Check" : "")
        : r.winner === -1
          ? "Draw"
          : r.winner === room.me
            ? "You won!"
            : room.seats[r.winner].name + " won!"
      : "";
  async function share(link: boolean) {
    if (!room) return;
    try {
      await navigator.clipboard.writeText(link ? location.href : room.id);
      report("");
      copy(link ? "link" : "code");
      setTimeout(() => copy(""), 2000);
    } catch {
      report(
        link
          ? "Copy the link from your browser’s address bar."
          : "Share this code manually · " + room.id,
      );
    }
  }
  function show(p: Panel) {
    report("");
    open(p);
  }
  function playSound(name: "piece-move" | "card-place") {
    const clip = new Audio(`/sounds/${name}.ogg`);
    clip.volume = 0.14;
    void clip.play().catch(() => {});
  }
  useEffect(() => {
    const s = io("/arcade", { transports: ["websocket", "polling"] });
    socket.current = s;
    let current = "";

    const invite = new URLSearchParams(location.search)
      .get("room")
      ?.toUpperCase();
    function clear() {
      current = "";
      history.replaceState(null, "", "/");
      if (kind) window.location.replace("/");
      setRoom(null);
      open(null);
      read(0);
    }
    s.on("connect", () => {
      toggle(sessionStorage.arcadeSound !== "off");
      connect(true);
      report("");
      const id = current || invite;
      if (id && location.search) {
        if (sessionStorage.arcadeId === id && sessionStorage.arcadeKey)
          s.emit("enter", { id, kind, key: sessionStorage.arcadeKey });
        else {
          setCode(id.slice(0, 7));
          open("join");
        }
      }
    });
    s.on("disconnect", () => connect(false));
    s.on("connect_error", () => report("Unable to connect. Retrying…"));
    s.on("state", (next: Room) => {
      if (!current) {
        open(null);
        report("");
        sessionStorage.arcadeId = next.id;
        history.replaceState(
          null,
          "",
          "/" + games[next.kind].slug + "?room=" + next.id,
        );
      }
      current = next.id;
      setRoom(next);
    });
    s.on("closed", (msg: string) => {
      clear();
      report(msg);
    });
    s.on("problem", (msg: string) => {
      if (current && msg.startsWith("Room not found")) clear();
      report(msg);
    });
    s.on("left", clear);
    return () => {
      s.disconnect();
    };
  }, [kind]);
  useEffect(() => {
    if (panel === "chat" && messages.current)
      messages.current.scrollTop = messages.current.scrollHeight;
  }, [panel, last]);
  const pawnPositions = r?.pawns?.map((team) => team.join(",")).join("|");
  const previousPositions = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (sound && room?.busy && previousPositions.current && pawnPositions !== previousPositions.current) playSound("piece-move");
    previousPositions.current = pawnPositions;
  }, [pawnPositions, room?.busy, sound]);
  useEffect(() => {
    if (!sound || !room?.rolling) return;
    const clip = new Audio("/sounds/roll-dice.mp3");
    clip.volume = 0.18;
    clip.playbackRate = 0.696;
    void clip.play().catch(() => {});
    return () => {
      clip.pause();
      clip.currentTime = 0;
    };
  }, [sound, room?.rolling]);
  const boardState = r?.board?.join(",") ?? r?.cells?.join(",") ?? r?.top;
  const previousBoard = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (sound && boardState && previousBoard.current && boardState !== previousBoard.current)
      playSound(room?.kind === "uno" ? "card-place" : "piece-move");
    previousBoard.current = boardState;
  }, [boardState, room?.kind, sound]);
  function send(event: string, value?: unknown) {
    if (!socket.current?.connected) {
      report("Waiting for connection…");
      return;
    }
    report("");
    socket.current.emit(event, value);
  }
  function close() {
    if (panel === "chat") read(last);
    show(null);
  }
  const controls = (
    <div className="actions">
      <button className="tool" aria-label={sound ? "Mute sound" : "Enable sound"} onClick={() => {
        if (!sound) {
          playSound("piece-move");
        }
        sessionStorage.arcadeSound = sound ? "off" : "on";
        toggle(!sound);
      }}>
        {sound ? <Volume2 /> : <VolumeX />}
      </button>
      <button
        className="tool"
        aria-label="Game rules"
        onClick={() => show("help")}
      >
        <CircleHelp />
      </button>
      <button
        className="tool chat-trigger"
        aria-label="Room chat"
        onClick={() => show("chat")}
      >
        <MessageCircle />
        {last > seen && <i />}
      </button>
      <button
        className="tool"
        aria-label="Leave room"
        onClick={() => show("leave")}
      >
        <DoorOpen />
      </button>
    </div>
  );
  return (
    <div className={r ? "arcade playing" : "arcade"}>
      {!r && (
        <header>
          <div className="wrap bar">
            <Link
              className="brand"
              href="/"
              onClick={(e) => {
                if (room) {
                  e.preventDefault();
                  show("leave");
                }
              }}
            >
              <Crown aria-hidden />
              Crown <span>Arcade</span>
            </Link>
            {room ? (
              controls
            ) : (
              <div className="actions">
                <>
                  <button
                    className="tool"
                    aria-label={sound ? "Mute sound" : "Enable sound"}
                    onClick={() => {
                      if (!sound) {
                        playSound("piece-move");
                      }
                      sessionStorage.arcadeSound = sound ? "off" : "on";
                      toggle(!sound);
                    }}
                  >
                    {sound ? <Volume2 /> : <VolumeX />}
                  </button>
                  <Button
                    className="join"
                    variant="outline"
                    onClick={() => {
                      setCode("");
                      show("join");
                    }}
                  >
                    <KeyRound />
                    Join room
                  </Button>
                </>
              </div>
            )}
          </div>
        </header>
      )}
      <main id="main-content" className="wrap">
        {error && !panel && <p role="alert">{error}</p>}
        {!room || !game ? (
          kind ? (
            <section className="pre-room entrance">
              <div className="game-intro">
                <GameArt kind={kind} />
                <h1>{games[kind].name}</h1>
                <span className="players">
                  <UsersRound />
                  {players(kind)}
                </span>
                <p>{games[kind].rules}</p>
              </div>
              <div className="room-entry-panel">
                <h2>Play with friends</h2>
                <EntryForm
                  setup
                  kind={kind}
                  connected={connected}
                  send={send}
                />
                <button
                  className="join-by-code"
                  onClick={() => {
                    setCode("");
                    show("join");
                  }}
                >
                  Join with a code <ArrowRight size={17} />
                </button>
              </div>
            </section>
          ) : (
            <section className="library">
              <div className="ornament" aria-hidden>
                <i />
              </div>
              <h1>Choose your game</h1>
              <p>Play with friends in a private room. No account needed.</p>
              <div className="catalog">
                {(Object.keys(games) as Kind[]).map((k) => (
                  <Link
                    className={"cover " + k}
                    key={k}
                    href={"/" + games[k].slug}
                    aria-label={"Play " + games[k].name}
                  >
                    <GameArt kind={k} />
                    <span className="game-title">{games[k].name}</span>
                    <span className="players">
                      <UsersRound />
                      {players(k)}
                    </span>
                    <span className="play">
                      Play <ArrowRight />
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          )
        ) : !r ? (
          <section className="pre-room">
            <div className="game-intro">
              <GameArt kind={room.kind} />
              <h1>{game.name}</h1>
              <span className="players">
                <UsersRound />
                {players(room.kind)}
              </span>
              <div className="invite-tools">
                <button
                  className="tool code"
                  aria-label="Copy room code"
                  onClick={() => share(false)}
                >
                  {room.id}
                  {copied === "code" ? <Check /> : <Copy />}
                </button>
                <button className="tool" onClick={() => share(true)}>
                  <Link2 />
                  {copied === "link" ? "Link copied" : "Copy invite link"}
                </button>
              </div>
            </div>
            <div className="room-entry-panel">
              <div className="roster-title">
                <h2>Waiting room</h2>
                <span>
                  {room.seats.length} / {game.max}
                </span>
              </div>
              <Roster room={room} />
              <p role="status">
                {!connected
                  ? "Reconnecting…"
                  : !host
                    ? "Waiting for " +
                      room.seats[room.host].name +
                      " to start the game."
                    : room.seats.length < game.min
                      ? "Invite " +
                        (game.min - room.seats.length) +
                        " more to start, or fill the open seats with bots."
                      : "Ready to play. Start now or wait for friends."}
              </p>
              {host ? (
                <Button
                  disabled={
                    !connected || room.seats.some((s) => !s.online && !s.bot)
                  }
                  className="play"
                  onClick={() => send("begin", room.seats.length < game.min)}
                >
                  {room.seats.length < game.min
                    ? "Fill with bots & play"
                    : "Start game"}
                  <ArrowRight />
                </Button>
              ) : (
                <span className="host-wait">
                  <Hourglass size={16} />
                  Only the host can start
                </span>
              )}
            </div>
          </section>
        ) : room.kind === "ludo" ? (
          <section className="ludo-match">
            <div className="ludo-frame">
              <div className="ludo-header">
                <h1 className="sr-only">Ludo</h1>
                <h2 aria-live="polite">{connected ? result : "Reconnecting…"}</h2>
                {controls}
              </div>
              <div className="ludo-arena">
                {room.seats.map((seat, i) => {
                  const tone = corner(i, room.seats.length);
                  const position = (tone + 3 - corner(room.me, room.seats.length)) % 4;
                  const active = r.winner === null && r.turn === i;
                  const isRight = position === 1 || position === 2;
                  return (
                    <div
                      key={i}
                      className={`ludo-player ludo-seat-${position} tone${tone}${active ? " current" : ""}${isRight ? " align-right" : ""}`}
                      aria-current={active ? "true" : undefined}
                    >
                      <span className="sr-only">
                        {seat.name} ({ludoColors[tone]}){i === room.me ? " · You" : ""}{!seat.bot && !seat.online ? " · Away" : ""}
                      </span>
                      <span className="ludo-dock-pawn" aria-hidden>
                        <PawnIcon id={`dock-${i}`} ground={false} />
                      </span>
                      <div className="ludo-dock-tray">
                        {active ? (
                          <Dice
                            r={r}
                            me={room.me}
                            rolling={room.rolling}
                            rollingValue={room.rollingValue}
                            busy={room.busy}
                            side={isRight ? "left" : "right"}
                            move={(action) => send("move", action)}
                          />
                        ) : (
                          <div className="ludo-dock-idle" aria-hidden />
                        )}
                      </div>
                    </div>
                  );
                })}
                <div className="stage">
                  <Board
                    r={r}
                    me={room.me}
                    seats={room.seats}
                    busy={room.busy || room.rolling}
                    move={(action) => send("move", action)}
                  />
                </div>
              </div>
              {r.winner !== null && (
                <div className="ludo-bottom">
                  {host ? <button className="play" onClick={() => send("begin")}>Play again</button> : <p>The host can start a rematch.</p>}
                </div>
              )}
            </div>
          </section>
        ) : room.kind === "uno" ? (
          <section className="uno-scene">
            <div className="uno-scene-header">
              <div><h1>UNO</h1><h2 aria-live="polite">{connected ? result : "Reconnecting…"}</h2></div>
              {controls}
            </div>
            <div className={`uno-players count-${room.seats.length}`} aria-label="Players">
              {room.seats.map((seat, i) => {
                const active = r.winner === null && r.turn === i;
                return (
                  <div key={i} data-seat={i} className={`uno-player relative-seat-${(i - room.me + room.seats.length) % room.seats.length}${active ? " current" : ""}${i === room.me ? " you" : ""}`} aria-current={active ? "true" : undefined}>
                    <span className="uno-avatar" aria-hidden>{seat.bot ? <IconRobot /> : <IconUserCircle />}</span>
                    <span className="uno-player-info"><strong title={seat.name}>{seat.name}{i === room.me ? " · You" : ""}</strong><small>{r.counts?.[i]} cards{!seat.bot && !seat.online ? " · Away" : ""}</small></span>
                  </div>
                );
              })}
            </div>
            <div className="stage uno-stage"><Board r={r} me={room.me} move={(action) => send("move", action)} /></div>
            {r.winner !== null && <div className="uno-result">{host ? <button className="play" onClick={() => send("begin")}>Play again</button> : <p>The host can start a rematch.</p>}</div>}
          </section>
        ) : room.kind === "chess" ? (
          <section className="ludo-match chess-match">
            <div className="ludo-header">
              <h1 className="sr-only">Chess</h1>
              <h2 aria-live="polite">{connected ? result : "Reconnecting…"}</h2>
              {controls}
            </div>
            <div className="chess-arena">
              {room.seats.map((seat, i) => {
                const active = r.winner === null && r.turn === i;
                return (
                  <div key={i} className={`ludo-player chess-player ${i === room.me ? "chess-self" : "chess-opponent"}${active ? " current" : ""}`} aria-current={active ? "true" : undefined}>
                    <span className="ludo-player-icon" aria-hidden>{seat.bot ? <IconRobot /> : <IconUserCircle />}</span>
                    <strong title={seat.name}>{seat.name}</strong>
                    <small>{i === 0 ? "White" : "Black"}{i === room.me ? " · You" : ""}{!seat.bot && !seat.online ? " · Away" : ""}</small>
                    {active && <span className="ludo-turn-label">Playing</span>}
                  </div>
                );
              })}
              <div className="stage">
                <Board r={r} me={room.me} move={(action) => send("move", action)} />
              </div>
            </div>
            <div className="chess-bottom">
              {r.note && <p>{r.note}</p>}
              {r.winner !== null && (host ? <button className="play" onClick={() => send("begin")}>Play again</button> : <p>The host can start a rematch.</p>)}
            </div>
          </section>
        ) : (
          <section className={"match match-" + room.kind}>
            <div className="match-info">
              <h1>{game.name}</h1>
              <h2 aria-live="polite">{connected ? result : "Reconnecting…"}</h2>
              <Roster room={room} />
              <p className="note">{r.note}</p>
              {r.winner !== null &&
                (host ? (
                  <button className="play" onClick={() => send("begin")}>
                    Play again
                  </button>
                ) : (
                  <p>The host can start a rematch.</p>
                ))}
              {controls}
            </div>
            <div className="stage">
              <Board
                r={r}
                me={room.me}
                busy={room.busy || room.rolling}
                move={(action) => send("move", action)}
              />
            </div>
          </section>
        )}
      </main>
      <Dialog.Root
        open={!!panel}
        modal={panel !== "chat"}
        onOpenChange={(v) => {
          if (!v) close();
        }}
      >
        <Dialog.Portal>
          {panel !== "chat" && <Dialog.Overlay className="shade" />}
          <Dialog.Content
            className={panel === "chat" ? "arc-modal chat-sidebar" : "arc-modal"}
            aria-describedby={undefined}
            onInteractOutside={(event) => {
              if (panel === "chat") event.preventDefault();
            }}
          >
            <Dialog.Close className="tool" aria-label="Close" onClick={close}>
              <X />
            </Dialog.Close>
            <Dialog.Title>
              {panel === "join"
                ? "Join room"
                : panel === "chat"
                  ? "Room chat"
                  : panel === "leave"
                    ? "Leave room?"
                    : "How to play"}
            </Dialog.Title>
            {panel === "chat" ? (
              <>
                <div ref={messages} className="messages" role="log">
                  {room?.chat.length
                    ? room.chat.map((m, i) => (
                        <div key={i} className={`chat-message${m.player === room.me ? " own" : ""}`}>
                          {m.player !== room.me && <strong>{m.name}</strong>}
                          <span>{m.text}</span>
                          <time dateTime={new Date(m.time).toISOString()}>{new Date(m.time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</time>
                        </div>
                      ))
                    : <p className="chat-empty">No messages yet. Say hello!</p>}
                </div>
                <form
                  className="chat-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    send("chat", new FormData(e.currentTarget).get("message"));
                    e.currentTarget.reset();
                  }}
                >
                  <Input
                    name="message"
                    maxLength={240}
                    required
                    placeholder="Message the room"
                    aria-label="Message"
                  />
                  <Button className="play" aria-label="Send">
                    <Send />
                  </Button>
                </form>
              </>
            ) : panel === "leave" ? (
              <>
                <p>
                  {r
                    ? "A bot will take your seat."
                    : "You’ll give up your seat."}
                </p>
                <Button className="play" onClick={() => send("leave")}>
                  Leave room
                </Button>
              </>
            ) : panel === "help" ? (
              <p>{game?.rules}</p>
            ) : (
              <EntryForm
                initialCode={code}
                kind={kind}
                connected={connected}
                send={send}
              />
            )}
            {error && <p role="alert">{error}</p>}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
