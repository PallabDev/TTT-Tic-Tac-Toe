import { games } from "../../arcade/catalog.mjs";

export type Kind = keyof typeof games;
const hues = [
  "var(--ludo-blue)",
  "var(--ludo-yellow)",
  "var(--ludo-green)",
  "var(--ludo-red)",
  "var(--ttt-x)",
  "var(--ttt-o)",
  "var(--gold)",
  "var(--ludo-board)",
];

export function GameArt({ kind }: { kind: Kind }) {
  const paint = (i: number) => "url(#" + kind + i + ")";
  return (
    <svg className="game-art" viewBox="0 0 260 200" aria-hidden="true">
      <defs>
        {hues.map((h, i) => (
          <linearGradient
            key={h}
            id={kind + i}
            x1="0"
            x2=".8"
            y2="1"
            style={{ color: h }}
          >
            <stop stopColor="color-mix(in srgb,currentColor,white 62%)" />
            <stop offset=".35" stopColor="currentColor" />
            <stop
              offset=".78"
              stopColor="color-mix(in srgb,currentColor,black 26%)"
            />
            <stop offset="1" stopColor="currentColor" />
          </linearGradient>
        ))}
      </defs>
      {Array.from({ length: 32 }, (_, i) => (
        <circle
          key={i}
          cx={12 + ((i * 101) % 238)}
          cy={18 + ((i * i * 29) % 164)}
          r={i % 3 === 0 ? 1.2 : 0.65}
          fill="var(--gold-soft)"
          opacity=".5"
        />
      ))}
      {[
        [36, 72],
        [211, 35],
        [228, 131],
        [53, 158],
      ].map(([x, y], i) => (
        <path
          key={i}
          transform={`translate(${x} ${y}) scale(${i % 2 ? 0.65 : 1})`}
          d="M0 -10Q1 0 8 0Q0 0 0 10Q-1 0 -8 0Q0 0 0 -10"
          fill="var(--gold-soft)"
        />
      ))}
      <ellipse cx="130" cy="175" rx="78" ry="8" opacity=".34" />
      <g className="art-object">
        {kind === "uno" &&
          [0, 1, 3].map((c, i) => (
            <g
              key={i}
              transform={`translate(${90 + i * 39},${i === 1 ? 91 : 106}) rotate(${-25 + i * 24})`}
            >
              <rect
                x="-41"
                y="-59"
                width="82"
                height="124"
                rx="0"
                fill="var(--bg)"
                stroke="var(--gold-deep)"
                strokeWidth="3"
              />
              <rect
                x="-42"
                y="-62"
                width="84"
                height="124"
                rx="0"
                fill={paint(c)}
                stroke="var(--ludo-board)"
                strokeWidth="4"
              />
              <rect
                x="-35"
                y="-55"
                width="70"
                height="110"
                rx="0"
                stroke="white"
                opacity=".52"
                fill="none"
              />
              {[0, 180].map((r) => (
                <text
                  key={r}
                  transform={`rotate(${r})`}
                  x="-30"
                  y="-34"
                  fontSize="19"
                  fontWeight="800"
                  fill="white"
                >
                  {[3, 5, 7][i]}
                </text>
              ))}
              <ellipse rx="29" ry="46" transform="rotate(32)" fill="var(--bg)" stroke="white" strokeWidth="2" />
              <text
                y="19"
                textAnchor="middle"
                fontSize="56"
                fontWeight="900"
                fill="white"
              >
                {[3, 5, 7][i]}
              </text>
            </g>
          ))}
        {kind === "ludo" && (
          <>
            {[
              [90, 87, 0, 1.1],
              [166, 86, 1, 1.2],
              [183, 112, 2, 0.97],
              [72, 119, 3, 0.94],
            ].map(([x, y, i, s]) => (
              <g
                key={i}
                transform={`translate(${x},${y}) scale(${s})`}
                stroke="var(--bg)"
                strokeWidth=".7"
              >
                <ellipse cy="48" rx="29" ry="12" fill={paint(i)} />
                <path
                  d="M-28 43Q-9 20 -12 0H12Q9 20 28 43C28 57 -28 57 -28 43"
                  fill={paint(i)}
                />
                <ellipse rx="16" ry="5" fill={paint(i)} />
                <circle cy="-21" r="21" fill={paint(i)} />
                <ellipse
                  cx="-8"
                  cy="-30"
                  rx="6"
                  ry="4"
                  fill="white"
                  opacity=".6"
                />
              </g>
            ))}
            <g transform="translate(125 139) rotate(-13)">
              <path
                d="M-34 -20L0 -39L34 -20V21L0 40L-34 21Z"
                fill={paint(7)}
                stroke="var(--walnut-light)"
                strokeWidth="3"
                strokeLinejoin="round"
              />
              <path d="M-34 -20L0 -39L34 -20L0 0Z" fill="white" />
              <path d="M0 0L34 -20V21L0 40Z" opacity=".22" />
              {[
                [0, -20],
                [-25, -5],
                [-10, 22],
                [-17, 9],
                [10, 6],
                [24, -2],
                [10, 23],
                [24, 15],
              ].map(([x, y], i) => (
                <circle key={i} cx={x} cy={y} r="4.7" fill="var(--bg)" />
              ))}
            </g>
          </>
        )}
        {kind === "grid" && (
          <g transform="rotate(-12 130 100)" strokeLinecap="round" fill="none">
            {[7, 0].map((y) => (
              <g key={y} transform={`translate(0 ${y})`} strokeWidth="23">
                <path
                  d="M61 46L130 131M131 49L61 130"
                  stroke={y ? "var(--ludo-red)" : paint(4)}
                />
                <circle
                  cx="169"
                  cy="116"
                  r="42"
                  stroke={y ? "var(--ludo-green)" : paint(5)}
                />
              </g>
            ))}
            <path
              d="M55 44L75 69M125 44L99 73M130 98Q139 73 168 72"
              strokeWidth="3"
              opacity=".65"
              stroke="white"
            />
          </g>
        )}
        {kind === "chess" && (
          <g strokeLinejoin="round" stroke="var(--gold-deep)" strokeWidth="1.5">
            <g transform="translate(82 83) scale(.78)" fill={paint(7)}>
              <path d="M-35 84Q-6 58 -14 10L-26 -22Q0 -35 26 -22L14 10Q6 58 35 84Z" />
              <path
                d="M0 -51V-24M-11 -41H11"
                stroke="var(--ludo-board)"
                strokeWidth="9"
              />
              {[10, 78, 89].map((y, i) => (
                <rect
                  key={y}
                  x={-22 - i * 10}
                  width={44 + i * 20}
                  y={y}
                  height="12"
                  rx="5"
                />
              ))}
            </g>
            <g transform="translate(151 0)" fill={paint(6)}>
              <path d="M-42 148Q-41 121 -18 104Q1 89 0 74L-33 94Q-42 101 -51 86L-32 51L-22 43L-22 21L-6 33Q47 31 47 99L37 148Z" />
              <path
                d="M-3 36Q36 49 25 92L14 132L41 131Q66 47 -3 36"
                fill={paint(6)}
              />
              <path d="M-30 52L-17 49L-25 57Z" fill="var(--bg)" />
              <path
                d="M-39 84L-34 78M-4 100Q-29 124 -26 139"
                stroke="var(--gold-soft)"
                strokeWidth="4"
              />
              {[139, 149, 162].map((y, i) => (
                <rect
                  key={y}
                  y={y}
                  x={-43 - i * 5}
                  width={86 + i * 10}
                  height="13"
                  rx="6"
                />
              ))}
            </g>
          </g>
        )}
      </g>
    </svg>
  );
}
