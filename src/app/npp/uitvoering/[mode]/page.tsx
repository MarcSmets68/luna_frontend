import { notFound } from "next/navigation";
import { TakenLijst } from "@/features/npp/uitvoering/taken-lijst";
import { isTaakMode } from "@/lib/api/npp-uitvoering";

export default async function TakenPage({ params }: { params: Promise<{ mode: string }> }) {
  const { mode } = await params;
  if (!isTaakMode(mode)) notFound();
  return <TakenLijst key={mode} mode={mode} />;
}
