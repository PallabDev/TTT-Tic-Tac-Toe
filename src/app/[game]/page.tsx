import { notFound } from "next/navigation";
import Arcade from "@/components/arcade";
import { games } from "../../../arcade/catalog.mjs";

const kinds = Object.keys(games) as (keyof typeof games)[];
export function generateStaticParams() {
  return [
    ...kinds.map((kind) => ({ game: games[kind].slug })),
    { game: "ludo" },
  ];
}

export default async function GamePage({
  params,
}: {
  params: Promise<{ game: string }>;
}) {
  const { game } = await params;
  const kind = kinds.find(
    (k) => games[k].slug === game || (game === "ludo" && k === "ludo"),
  );
  if (!kind) notFound();
  return <Arcade key={kind} kind={kind} />;
}
