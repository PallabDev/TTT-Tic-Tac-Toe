import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { CoinDice } from "dice-flip";
import "dice-flip/dist/index.css";
import {
  IconArrowLeft,
  IconArrowRight,
  IconStarFilled,
  IconChessKingFilled,
  IconChessQueenFilled,
  IconChessBishopFilled,
  IconChessKnightFilled,
  IconChessRookFilled,
  IconChessFilled,
} from "@tabler/icons-react";
import { matches, outer, safe, colors, corner } from "../../arcade/catalog.mjs";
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
function Pawn({ id }: { id: string }) {
  const body = "paint-" + id,
    head = "head-" + id;
  return (
    <svg viewBox="0 0 80 104" aria-hidden="true">
      <defs>
        <linearGradient id={body} x2="1" y2=".1">
          <stop stopColor="var(--shadow-tone)" />
          <stop offset=".16" stopColor="currentColor" />
          <stop offset=".34" stopColor="var(--shine-tone)" />
          <stop offset=".46" stopColor="currentColor" />
          <stop offset=".84" stopColor="var(--shadow-tone)" />
          <stop offset="1" stopColor="currentColor" />
        </linearGradient>
        <radialGradient id={head} cx=".28" cy=".22" r=".83">
          <stop stopColor="var(--shine-tone)" />
          <stop offset=".35" stopColor="currentColor" />
          <stop offset=".87" stopColor="var(--shadow-tone)" />
          <stop offset="1" stopColor="currentColor" />
        </radialGradient>
      </defs>
      <ellipse cx="40" cy="93" rx="36" ry="10" fill="black" opacity=".32" />
      <g fill={`url(#${body})`} stroke="var(--shadow-tone)" strokeWidth="1.4">
        <path d="M5 84Q5 73 40 73T75 84V89C74 105 6 105 5 89Z" />
        <path d="M7 83C8 74 27 65 24 40H56C53 65 72 74 73 83C69 96 11 96 7 83Z" />
        <ellipse cx="40" cy="43" rx="20" ry="6" />
        <circle cx="40" cy="26" r="24" fill={`url(#${head})`} />
      </g>
      <ellipse
        cx="30"
        cy="15"
        rx="8"
        ry="4"
        fill="white"
        opacity=".66"
        transform="rotate(-39 30 15)"
      />
      <path
        d="M31 53Q29 69 19 79M12 87Q20 92 42 92"
        stroke="white"
        opacity=".45"
        strokeWidth="3"
        fill="none"
      />
    </svg>
  );
}
function Ludo({ r, me, move, busy }: Props) {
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
        {colors.map((color, i) => (
          <div
            key={color}
            className={"yard tone" + i}
            style={{ gridArea: ["1/1", "1/10", "10/10", "10/1"][i]+"/span 6/span 6" }}
          >
            <div className="nest">
              {[0, 1, 2, 3].map((n) => (
                <i key={n} />
              ))}
            </div>
          </div>
        ))}
        <div className="finish" />
        {Array.from({ length: 225 }, (_, i) => {
          const ix = track.indexOf(i);
          const home = colors.findIndex((_, s) =>
            [1, 2, 3, 4, 5, 6].some((c) => rotate(7, c, s) === i),
          );
          const here = tokens.filter((t) => t.pos === i);
          const star = ix >= 0 && safe(ix);
          const tint = ix >= 0 && ix % 13 === 0 ? ix / 13 : home;
          return (
            <div
              key={i}
              style={{
                gridArea: 1 + Math.floor(i / 15) + "/" + ((i % 15) + 1),
              }}
              className={`spot tone${tint} ${ix >= 0 || home >= 0 ? "path" : ""}`}
            >
              {star && <IconStarFilled size="66%" aria-hidden />}
              {here.length > 0 && (
                <div className={`pawn-group${here.length > 1 ? " multiple" : ""}`} style={{ rotate: -angle + "deg" }}>
                  {here.map((token) => (
                    <button
                      key={`${token.s}-${token.j}`}
                      disabled={!token.legal}
                      aria-label={colors[token.s] + " pawn " + (token.j + 1)}
                      onClick={() => move(token.j)}
                      className={"pawn tone" + token.s + (ix < 0 && home < 0 ? " in-yard" : "")}
                    >
                      <Pawn id={token.s + "-" + token.j} />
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
export function Dice({ r, me, move, rolling, rollingValue, busy }: Props & { rolling: boolean; rollingValue?: number | null }) {
  const mine = r.turn === me;
  if (r.winner !== null) return null;
  const die = r.die;
  const value = die?.value ?? 1;
  const canRoll = mine && !rolling && !busy && !r.roll;
  return (
    <div className="dice-row">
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
      <span className="sr-only" role="status">
        {rolling ? "Rolling dice" : die ? `${colors[corner(die.player, r.pawns!.length)]} rolled ${value}${r.note ? ` · ${r.note}` : ""}${r.roll && mine ? ". Select a pawn" : ""}` : ""}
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
