import Link from "next/link";
import { IconArrowUpRight as ArrowUpRight, IconCheck as Check, IconArrowUpRight as MoveUpRight } from "@tabler/icons-react";
import { ArenaHeader, ArenaFooter } from "@/components/arena-shell";
import { BoardPreview } from "@/components/board-preview";
import { LiveStats } from "@/components/live-stats";
import { Button } from "@/components/ui/button";
import { Spotlight } from "@/components/ui/spotlight";

export default function HomePage() {
  return (
    <div className="arena-page">
      <ArenaHeader />
      <main id="main-content" className="arena-container">
        <section className="landing-hero" aria-labelledby="hero-title">
          <div className="hero-copy">
            <p className="eyebrow hero-eyebrow"><span className="status-dot" />Your friend. Your next rival.</p>
            <h1 id="hero-title">Small grid.<br />Big <span>rivalry.</span></h1>
            <p className="hero-description">Nine squares. Two players.<br className="sm:hidden" /> One good excuse for a rematch.</p>
            <p className="hero-secondary">Pick a name and invite a friend. No account needed.</p>
            <div className="hero-actions">
              <Button asChild size="lg"><Link href="/lobby">Create room <ArrowUpRight aria-hidden="true" /></Link></Button>
              <Button asChild size="lg" variant="outline"><Link href="/lobby?mode=join">Join a room</Link></Button>
            </div>
            <ul className="hero-promises" aria-label="Play your way">
              {["No signup", "Private rooms", "Live moves"].map((label) => <li key={label}><Check aria-hidden="true" />{label}</li>)}
            </ul>
          </div>
          <div className="hero-board-region">
            <div className="hero-spotlight" aria-hidden="true"><Spotlight fill="var(--primary)" className="top-0 left-1/2" /></div>
            <BoardPreview />
          </div>
        </section>
        <LiveStats />
        <section id="how-to-play" className="how-to-play" aria-labelledby="how-title">
          <div className="flex items-end justify-between gap-4 mb-9">
            <h2 id="how-title">Less setup.<br className="sm:hidden" /> More play.</h2>
            <MoveUpRight aria-hidden="true" className="text-primary size-8 hidden sm:block" />
          </div>
          <ol className="play-steps">
            {[
              { title: "Pick a name", text: "Be yourself. Or your competitive alter ego. No passwords, no profiles." },
              { title: "Send an invite", text: "Save the second seat for a friend. Share your link or six-digit code." },
              { title: "Make your move", text: "Get three in a row, enjoy your moment, and run it back." },
            ].map((step, index) => <li key={step.title}>
              <h3><span>0{index + 1}</span>{step.title}</h3><p>{step.text}</p>
            </li>)}
          </ol>
        </section>
      </main>
      <ArenaFooter />
    </div>
  );
}
