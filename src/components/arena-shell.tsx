import Link from "next/link";
import { IconArrowUpRight as ArrowUpRight } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";

export function ArenaHeader({ compact = false }: { compact?: boolean }) {
  return (
    <header className="arena-header">
      <div className="arena-container header-inner">
        <Link href="/" className="brand" aria-label="T3 Arena home">
          <span className="brand-mark" aria-hidden="true">XO</span>
          <span translate="no">T3 <span className="font-normal text-muted-foreground">ARENA</span></span>
        </Link>
        <nav aria-label="Main navigation" className="flex items-center gap-2 sm:gap-6">
          {!compact && <Link href="/#how-to-play" className="nav-link nav-how-link">How to play</Link>}
          <Link href="/lobby?mode=join" className="nav-link">Join a room</Link>
          {!compact && <Button asChild className="header-cta"><Link href="/lobby">Create room <ArrowUpRight aria-hidden="true" /></Link></Button>}
        </nav>
      </div>
    </header>
  );
}

export function ArenaFooter() {
  return (
    <footer className="arena-container arena-footer">
      <span>T3 Arena <span aria-hidden="true">/</span> A little friendly competition.</span>
      <span>Made for your next rematch.</span>
    </footer>
  );
}
