import { AppShell } from "@/components/layout/app-shell";
import { InventarisWerkblad } from "@/features/voorraad/components/inventaris-werkblad";

export default async function InventarisRoute({ searchParams }: {
  searchParams: Promise<{ artnr?: string }>;
}) {
  const { artnr } = await searchParams;
  return <AppShell><InventarisWerkblad key={artnr} defaultArtnr={artnr} /></AppShell>;
}
