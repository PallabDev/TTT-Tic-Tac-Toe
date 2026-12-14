import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { GuestProvider } from "@/lib/guest-context";
import { TooltipProvider } from "@/components/ui/tooltip";

const workSans = localFont({
  src: "../../node_modules/@fontsource-variable/work-sans/files/work-sans-latin-wght-normal.woff2",
  variable: "--work-sans",
  weight: "100 900",
  display: "swap",
});
const fugaz = localFont({
  src: "../../node_modules/@fontsource/fugaz-one/files/fugaz-one-latin-400-normal.woff2",
  variable: "--fugaz",
  weight: "400",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Crown Arcade",
  description: "Play UNO house rules, Ludo, Tic Tac Toe and Chess with friends in private rooms.",
};
export const viewport: Viewport = { themeColor: "#0d060f" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`dark ${workSans.variable} ${fugaz.variable}`}>
      <body className="antialiased">
        <a className="skip-link" href="#main-content">Skip to content</a>
        <GuestProvider><TooltipProvider delayDuration={350}>{children}</TooltipProvider></GuestProvider>
      </body>
    </html>
  );
}
