import { GameMark } from "@/components/game-mark";
import { IconArrowUpRight } from "@tabler/icons-react";
import { Badge } from "@/components/ui/badge";

export function BoardPreview({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`board-preview ${compact ? "board-preview-compact" : ""}`}>
      <div className="flex items-center justify-between gap-4 mb-6">
        <span className="eyebrow">Board preview</span>
        <div className="flex gap-2" aria-hidden="true">
          <Badge variant="outline" className="text-primary border-primary/25">X</Badge>
          <Badge variant="outline" className="text-player-o border-player-o/25">O</Badge>
        </div>
      </div>
      <div className="game-board preview-grid" role="img" aria-label="Example tic-tac-toe board with three Xs in a row">
        {["X", "X", "X", "", "O", "", "O", "X", "O"].map((symbol, index) => (
          <div key={index} className={`preview-cell ${symbol === "O" ? "text-player-o" : "text-primary"}`}>
            {symbol && <GameMark symbol={symbol} />}
          </div>
        ))}
        <svg className="preview-winning-line" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <line x1="8" y1="15.6667" x2="92" y2="15.6667" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </div>
      <p className="preview-caption">Your next match starts here <IconArrowUpRight size={16} aria-hidden="true" /></p>
    </div>
  );
}
