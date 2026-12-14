import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { CoinDice } from "dice-flip";
import "dice-flip/dist/index.css";
import {
  IconArrowLeft,
  IconArrowRight,
  IconChessKingFilled,
  IconChessQueenFilled,
  IconChessBishopFilled,
  IconChessKnightFilled,
  IconChessRookFilled,
  IconChessFilled,
} from "@tabler/icons-react";
import { matches, outer, safe, colors, ludoColors, corner } from "../../arcade/catalog.mjs";
export type Round = {
  turn: number;
  winner: number | null;
  note: string;
  cells?: string[];
  line?: number[];
  hand?: string[];
  counts?: number[];
  lastAction?: { id: number; player: number; kind: "draw" | "play" };
  called?: boolean;
  direction?: number;
  top: string;
  board?: string[];
  moves: string[];
  check: boolean;
  pawns?: number[][];
  roll?: number;
  die?: { player: number; value: number };
};
type Props = {
  r: Round;
  me: number;
  busy?: boolean;
  seats?: { name: string; online: boolean; bot: boolean }[];
  move: (action: string | number | { index: number; color: number }) => void;
};

const symbols: Record<string, typeof IconChessFilled> = {
  k: IconChessKingFilled,
  q: IconChessQueenFilled,
  r: IconChessRookFilled,
  b: IconChessBishopFilled,
  n: IconChessKnightFilled,
  p: IconChessFilled,
};
const square = (i: number) => "abcdefgh"[i % 8] + (8 - Math.floor(i / 8));
function ChessBoard({ r, me, move }: Props) {
  const [source, pick] = useState("");
  const [promotion, promote] = useState("");
  const turn = r.turn === me && r.winner === null;
  function select(to: string) {
    const lan = source + to;
    if (source && r.moves.some((m) => m.startsWith(lan))) {
      if (r.moves.includes(lan)) move(lan);
      else promote(lan);
      pick("");
    } else pick(r.moves.some((m) => m.startsWith(to)) ? to : "");
  }
  return (
    <>
      <div className="checkers">
        {r.board?.map((_, n) => {
          const i = me ? 63 - n : n,
            pos = square(i),
            piece = r.board![i];
          const target =
            source && r.moves.some((m) => m.startsWith(source + pos));
          const Piece = symbols[piece[1]];
          return (
            <button
              key={pos}
              disabled={!turn || !!promotion}
              aria-label={pos + " " + piece}
              className={[
                (n + Math.floor(n / 8)) % 2 ? "dark-square" : "",
                piece[0] === "w" ? "white-piece" : "",
                pos === source ? "picked" : "",
                target ? "legal" : "",
              ].join(" ")}
              onClick={() => select(pos)}
            >
              {Piece && <Piece aria-hidden />}
              {n % 8 === 0 && <small>{pos[1]}</small>}
              {n >= 56 && <sup>{pos[0]}</sup>}
            </button>
          );
        })}
      </div>
      {promotion && (
        <div className="promotion">
          Promote to{" "}
          {["q", "r", "b", "n"].map((p, i) => (
            <button
              className="tool"
              key={p}
              onClick={() => {
                move(promotion + p);
                promote("");
              }}
            >
              {["Queen", "Rook", "Bishop", "Knight"][i]}
            </button>
          ))}
        </div>
      )}
    </>
  );
}

function rotate(row: number, col: number, seat: number) {
  for (let i = 0; i < seat; i++) [row, col] = [col, 14 - row];
  return row * 15 + col;
}
const quarter = [
  [6, 1],
  [6, 2],
  [6, 3],
  [6, 4],
  [6, 5],
  [5, 6],
  [4, 6],
  [3, 6],
  [2, 6],
  [1, 6],
  [0, 6],
  [0, 7],
  [0, 8],
];
const track = colors.flatMap((_, s) =>
  quarter.map(([a, b]) => rotate(a, b, s)),
);
function locationOf(s: number, p: number, j: number) {
  if (p < 0) return rotate(1 + Math.floor(j / 2) * 3, 1 + (j % 2) * 3, s);
  if (p < 51) return track[outer(s, p)];
  return rotate(7, p - 50, s);
}
function yardOffset(seat: number, pawn: number) {
  let row = pawn < 2 ? 0.5 : -0.5;
  let col = pawn % 2 === 0 ? 0.5 : -0.5;
  for (let i = 0; i < seat; i++) [row, col] = [col, -row];
  return `${col * 100}% ${row * 100}%`;
}
export function PawnIcon({ id, ground = true }: { id: string; ground?: boolean }) {
  const metal = "metal-" + id;
  return (
    <svg viewBox="0 0 80 104" aria-hidden="true">
      <defs>
        <linearGradient id={metal} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset=".42" stopColor="#dce2e6" />
          <stop offset=".72" stopColor="#f8fafb" />
          <stop offset="1" stopColor="#859199" />
        </linearGradient>
      </defs>
      {ground && (
        <ellipse cx="40" cy="84" rx="25" ry="13" fill="none" stroke="#6d1414" strokeWidth="5.5" />
      )}
      <path
        d="M40 90C31 77 12 54 12 34a28 28 0 1 1 56 0C68 54 49 77 40 90Z"
        fill={`url(#${metal})`}
        stroke="#151b22"
        strokeWidth="4"
      />
      <circle cx="40" cy="33" r="17.5" fill="currentColor" stroke="#18222a" strokeWidth="3.2" />
      <path d="M27 26c3-6.5 9-10 16-10" fill="none" stroke="white" strokeWidth="3" opacity=".7" strokeLinecap="round" />
    </svg>
  );
}
function LudoStar() {
  return (
    <svg className="ludo-star" viewBox="0 0 24 24" aria-hidden="true">
      <polygon
        points="12,2.4 14.9,8.3 21.4,9.2 16.7,13.8 17.8,20.3 12,17.2 6.2,20.3 7.3,13.8 2.6,9.2 9.1,8.3"
        fill="#ffffff"
        stroke="#2b2b2b"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}
function LudoArrow({ tone, angle }: { tone: number; angle: number }) {
  return (
    <svg
      className={`ludo-arrow tone${tone}`}
      viewBox="0 0 24 24"
      style={{ rotate: `${angle}deg` }}
      aria-hidden="true"
    >
      <path
        d="M4 12h13.5m0 0-4.8-4.8m4.8 4.8-4.8 4.8"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
function Ludo({ r, me, seats, move, busy }: Props) {
  const turn = !busy && r.turn === me && r.winner === null;
  const count = r.pawns!.length;
  const angle = (3 - corner(me, count)) * 90;
  const tokens = r.pawns!.flatMap((team, s) =>
    team.map((p, j) => ({
      s: corner(s, count),
      j,
      pos: locationOf(corner(s, count), p, j),
      legal:
        turn &&
        s === me &&
        !!r.roll &&
        (p < 0 ? r.roll === 6 : p + r.roll <= 56),
    })),
  );
  return (
    <>
      <div className="race" style={{ transform: `rotate(${angle}deg)` }}>
        {ludoColors.map((color, i) => {
          const seatIdx = seats ? seats.findIndex((_, idx) => corner(idx, count) === i) : -1;
          const pos = (i + 3 - corner(me, count)) % 4;
          const seat = seatIdx >= 0 ? seats![seatIdx] : null;
          const label = seat
            ? seatIdx === me && seat.name.startsWith("Guest")
              ? "You"
              : seat.name
            : null;
          return (
            <div
              key={color}
              className={"yard tone" + i}
              style={{ gridArea: ["1/1", "1/10", "10/10", "10/1"][i] + "/span 6/span 6" }}
            >
              <div className="nest">
                {[0, 1, 2, 3].map((n) => (
                  <i key={n} />
                ))}
              </div>
              {label && (
                <div className="yard-label-wrap" style={{ transform: `rotate(${-angle}deg)` }}>
                  <span className={`yard-label ${pos < 2 ? "is-top" : "is-bottom"}`}>
                    {label}
                  </span>
                </div>
              )}
            </div>
          );
        })}
        <div className="finish">
          <svg className="finish-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <line x1="0" y1="0" x2="100" y2="100" stroke="#181818" strokeWidth="1.8" />
            <line x1="100" y1="0" x2="0" y2="100" stroke="#181818" strokeWidth="1.8" />
          </svg>
        </div>
        {Array.from({ length: 225 }, (_, i) => {
          const ix = track.indexOf(i);
          const home = colors.findIndex((_, s) =>
            [1, 2, 3, 4, 5, 6].some((c) => rotate(7, c, s) === i),
          );
          const here = tokens.filter((t) => t.pos === i);
          const star = ix >= 0 && safe(ix) && ix % 13 !== 0;
          const arrow = ludoColors.findIndex((_, s) => rotate(7, 0, s) === i);
          const tint = ix >= 0 && ix % 13 === 0 ? ix / 13 : home;
          return (
            <div
              key={i}
              style={{
                gridArea: 1 + Math.floor(i / 15) + "/" + ((i % 15) + 1),
              }}
              className={`spot tone${tint} ${ix >= 0 || home >= 0 ? "path" : ""}`}
            >
              {star && <LudoStar />}
              {arrow >= 0 && <LudoArrow tone={arrow} angle={arrow * 90} />}
              {here.length > 0 && (
                <div className={`pawn-group${here.length > 1 ? " multiple" : ""}${here.length > 2 ? " crowded" : ""}`} style={{ rotate: -angle + "deg", translate: ix < 0 && home < 0 ? yardOffset(here[0].s, here[0].j) : undefined }}>
                  {here.map((token) => (
                    <button
                      key={`${token.s}-${token.j}`}
                      disabled={!token.legal}
                      aria-label={ludoColors[token.s] + " pawn " + (token.j + 1)}
                      onClick={() => move(token.j)}
                      className={"pawn tone" + token.s + (ix < 0 && home < 0 ? " in-yard" : "")}
                    >
                      <PawnIcon id={token.s + "-" + token.j} />
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}

const faces = [
  [5],
  [1, 9],
  [1, 5, 9],
  [1, 3, 7, 9],
  [1, 3, 5, 7, 9],
  [1, 3, 4, 6, 7, 9],
];
function RollingDie({ target }: { target: number }) {
  const [pressing, setPressing] = useState(true);
  const [started] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setTimeout(() => setPressing(false), 350);
    return () => window.clearTimeout(timer);
  }, []);
  return <span className="dice-external" aria-hidden><CoinDice pressing={pressing} pressStart={started} holdDuration={0} targetValue={target} /></span>;
}
export function Dice({ r, me, move, rolling, rollingValue, busy, side = "right" }: Props & { rolling: boolean; rollingValue?: number | null; side?: "left" | "right" }) {
  const mine = r.turn === me;
  if (r.winner !== null) return null;
  const die = r.die;
  const value = die?.value ?? 1;
  const canRoll = mine && !rolling && !busy && !r.roll;
  return (
    <div className={`dice-row side-${side}`}>
      <button
        type="button"
        className={`die-box${rolling ? " is-rolling" : ""}`}
        aria-label="Roll dice"
        title={canRoll ? "Roll dice" : "Dice"}
        data-roll-target={rolling ? rollingValue : undefined}
        disabled={!canRoll}
        onClick={() => move("roll")}
      >
        {rolling && rollingValue && <RollingDie target={rollingValue} />}
        <span className={`dice-static${rolling ? " transitioning" : ""}`} aria-hidden>
          {faces[value - 1].map((pos) => <i key={pos} style={{ gridColumn: ((pos - 1) % 3) + 1, gridRow: Math.ceil(pos / 3) }} />)}
        </span>
      </button>
      {canRoll && (
        <span className="ludo-roll-arrow" aria-hidden>
          <svg viewBox="0 0 28 28">
            <path d="M24 9H13V4L2 14l11 10v-5h11V9Z" fill="url(#ludoArrowGrad)" stroke="#4c2300" strokeWidth="1.8" strokeLinejoin="round" />
            <defs>
              <linearGradient id="ludoArrowGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#ffe74c" />
                <stop offset="1" stopColor="#ff8800" />
              </linearGradient>
            </defs>
          </svg>
        </span>
      )}
      <span className="sr-only" role="status">
        {rolling ? "Rolling dice" : die ? `${ludoColors[corner(die.player, r.pawns!.length)]} rolled ${value}${r.note ? ` · ${r.note}` : ""}${r.roll && mine ? ". Select a pawn" : ""}` : ""}
      </span>
    </div>
  );
}
function CardFace({ card }: { card: string }) {
  return (
    <span className={"face tone" + card[0]}>
      <small>{colors[Number(card[0])]}</small>
      <b>{card[1] === "+" ? "+2" : card[1]}</b>
    </span>
  );
}
export function Board(props: Props) {
  const { r, me, move } = props;
  const turn = r.turn === me && r.winner === null;
  if (r.board) return <ChessBoard {...props} />;
  if (r.pawns) return <Ludo {...props} />;
  if (r.cells)
    return (
      <div className="three">
        {r.cells.map((v, i) => (
          <button
            key={i}
            disabled={!turn || !!v}
            aria-label={"Square " + (i + 1) + " " + v}
            className={v + (r.line?.includes(i) ? " won" : "")}
            onClick={() => move(i)}
          >
            {v}
          </button>
        ))}
      </div>
    );
  return <Uno r={r} me={me} move={move} />;
}

function Uno({ r, me, move }: Props) {
  const turn = r.turn === me && r.winner === null;
  const [page, setPage] = useState(0);
  const [wild, choose] = useState<number | null>(null);
  const size = 8;
  const hand = r.hand!;
  const pages = Math.ceil(hand.length / size);
  const current = Math.max(0, Math.min(page, pages - 1));
  const start = current * size;
  const table = useRef<HTMLDivElement>(null);
  const deck = useRef<HTMLButtonElement>(null);
  const discard = useRef<HTMLDivElement>(null);
  const handArea = useRef<HTMLDivElement>(null);
  const selectedCard = useRef<DOMRect | null>(null);
  const lastAnimation = useRef(r.lastAction?.id ?? 0);
  useLayoutEffect(() => {
    const action = r.lastAction;
    if (!action) {
      lastAnimation.current = 0;
      return;
    }
    if (action.id === lastAnimation.current) return;
    lastAnimation.current = action.id;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const scene = table.current?.closest(".uno-scene");
    const player = scene?.querySelector<HTMLElement>(`.uno-player[data-seat="${action.player}"]`);
    const targetCard = discard.current?.querySelector<HTMLElement>(".face");
    const startBox = action.kind === "draw"
      ? deck.current?.getBoundingClientRect()
      : action.player === me && selectedCard.current
        ? selectedCard.current
        : player?.getBoundingClientRect();
    const destination = action.kind === "play"
      ? targetCard
      : action.player === me ? handArea.current : player;
    const endBox = destination?.getBoundingClientRect();
    const card = action.kind === "play" ? targetCard : deck.current;
    selectedCard.current = null;
    if (!startBox || !endBox || !card) return;
    const width = targetCard?.getBoundingClientRect().width ?? startBox.width;
    const flying = document.createElement("div");
    flying.className = "uno-flying-card";
    flying.style.setProperty("--card-width", `${width}px`);
    flying.appendChild(card.cloneNode(true));
    flying.setAttribute("aria-hidden", "true");
    document.body.appendChild(flying);
    const x = (box: DOMRect) => box.left + box.width / 2 - width / 2;
    const y = (box: DOMRect) => box.top + box.height / 2 - width * 0.75;
    const animation = flying.animate([
      { transform: `translate(${x(startBox)}px, ${y(startBox)}px) rotate(-12deg) scale(.82)` },
      { transform: `translate(${(x(startBox) + x(endBox)) / 2}px, ${(y(startBox) + y(endBox)) / 2 - 24}px) rotate(10deg) scale(1.05)` },
      { transform: `translate(${x(endBox)}px, ${y(endBox)}px) rotate(5deg) scale(1)` },
    ], { duration: 580, easing: "cubic-bezier(.2,.65,.25,1)", fill: "forwards" });
    void animation.finished.then(() => flying.remove(), () => flying.remove());
  }, [r.lastAction, me]);
  return (
    <div className="card-table" ref={table}>
      <div className="pile">
        <button
          ref={deck}
          className="face deck"
          disabled={!turn}
          onClick={() => move("draw")}
          aria-label="Draw"
        >
          <span className="deck-logo" aria-hidden>UNO</span><span className="deck-hint">Draw</span>
        </button>
        <div ref={discard} className="uno-discard"><CardFace card={r.top} /></div>
        <div className="uno-action">
          <span>{r.direction === 1 ? "Clockwise" : "Reverse"}</span>
          <button
            disabled={
              !turn ||
              r.called ||
              hand.length !== 2 ||
              !hand.some((c) => matches(c, r.top))
            }
            onClick={() => move("uno")}
          >
            {r.called ? "UNO!" : "Call UNO"}
          </button>
        </div>
      </div>
      {wild !== null && (
        <div className="promotion">
          <strong>Choose a color</strong>
          {colors.map((c, color) => (
            <button
              className={"tool tone" + color}
              key={c}
              onClick={() => {
                move({ index: wild, color });
                choose(null);
              }}
            >
              {c}
            </button>
          ))}
          <button className="tool" onClick={() => choose(null)}>
            Cancel
          </button>
        </div>
      )}
      <div className="hand-label">
        {pages > 1 && (
          <button
            className="tool"
            aria-label="Previous cards"
            disabled={!current}
            onClick={() => setPage(current - 1)}
          >
            <IconArrowLeft />
          </button>
        )}
        <h3>Your hand {pages > 1 && ` · ${current + 1} / ${pages}`}</h3>
        {pages > 1 && (
          <button
            className="tool"
            aria-label="Next cards"
            disabled={current === pages - 1}
            onClick={() => setPage(current + 1)}
          >
            <IconArrowRight />
          </button>
        )}
      </div>
      <div className="hand" ref={handArea}>
        {hand.slice(start, start + size).map((c, i) => (
          <button
            key={i}
            disabled={!turn || !matches(c, r.top)}
            onClick={(event) => {
              selectedCard.current = event.currentTarget.getBoundingClientRect();
              if (c[1] === "★") choose(start + i);
              else move(start + i);
            }}
          >
            <CardFace card={c} />
          </button>
        ))}
      </div>
    </div>
  );
}
