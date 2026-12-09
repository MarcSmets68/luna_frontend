import { AppShell } from "@/components/layout/app-shell";
import { VoorraadCorrectie } from "@/features/voorraad/components/voorraad-correctie";

export default async function VoorraadCorrectieRoute({ searchParams }: {
  searchParams: Promise<{ artnr?: string }>;
}) {
  const { artnr } = await searchParams;
  return <AppShell><VoorraadCorrectie key={artnr} defaultArtnr={artnr} /></AppShell>;
}
