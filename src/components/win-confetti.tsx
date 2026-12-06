"use client";

import { useEffect, useState, type CSSProperties } from "react";

export function WinConfetti() {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const timeout = setTimeout(() => setVisible(false), 4500);
    return () => clearTimeout(timeout);
  }, []);
  if (!visible) return null;
  return (
    <div className="confetti-layer" aria-hidden="true" data-testid="win-confetti">
      {Array.from({ length: 72 }, (_, index) => (
        <i key={index} className="confetti-piece" style={{
          "--left": `${(index * 37) % 100}%`,
          "--delay": `${(index % 12) * 0.06}s`,
          "--duration": `${2.5 + (index % 7) * 0.18}s`,
          "--drift": `${((index * 23) % 240) - 120}px`,
          "--spin": `${(index % 2 ? 1 : -1) * (360 + (index % 5) * 180)}deg`,
          backgroundColor: ["#3ec3ad", "#b5a3d9", "#f5b341", "#ff7c91", "#85cfff"][index % 5],
          borderRadius: index % 3 ? "2px" : "50%",
        } as CSSProperties} />
      ))}
    </div>
  );
}
