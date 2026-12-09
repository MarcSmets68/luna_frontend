import { AppShell } from "@/components/layout/app-shell";
import { HerstelOverzichtPage } from "@/features/herstel/herstel-overzicht-page";

export default async function HerstelRoute({ searchParams }: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tab } = await searchParams;
  return <AppShell><HerstelOverzichtPage initialTab={tab === "rapporten" ? "rapporten" : "bonnen"} /></AppShell>;
}
