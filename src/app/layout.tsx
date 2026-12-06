import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { GuestProvider } from "@/lib/guest-context";
import { TooltipProvider } from "@/components/ui/tooltip";

const geist = localFont({
  src: "../../node_modules/@fontsource-variable/geist/files/geist-latin-wght-normal.woff2",
  variable: "--font-arena",
  weight: "100 900",
  display: "swap",
});

export const metadata: Metadata = {
  title: "T3 Arena - Realtime Tic Tac Toe",
  description: "Enter your name, invite a friend, and play live two-player tic-tac-toe. No account needed.",
};
export const viewport: Viewport = { themeColor: "#0b0e11" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`dark ${geist.variable}`}>
      <body className="antialiased">
        <a className="skip-link" href="#main-content">Skip to content</a>
        <GuestProvider><TooltipProvider delayDuration={350}>{children}</TooltipProvider></GuestProvider>
      </body>
    </html>
  );
}
