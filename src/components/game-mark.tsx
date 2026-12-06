import { cn } from "@/lib/utils";

export function GameMark({ symbol, className }: { symbol: string; className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true" className={cn("game-mark", className)}>
      {symbol === "X"
        ? <path d="M16 16 48 48M48 16 16 48" stroke="currentColor" strokeWidth="7" strokeLinecap="round" />
        : <circle cx="32" cy="32" r="22" stroke="currentColor" strokeWidth="7" />}
    </svg>
  );
}
