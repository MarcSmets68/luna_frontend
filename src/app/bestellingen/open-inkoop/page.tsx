import { AppShell } from "@/components/layout/app-shell";
import { OpenInkoopPage } from "@/features/bestellingen/components/open-inkoop-page";
import { ApiError } from "@/lib/api/http";
import { getOpenInkoop, inkoopQuery, type InkoopFilters } from "@/lib/api/open-inkoop";

export default async function OpenInkoop({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const value = (key: string) => typeof query[key] === "string" ? query[key] : undefined;
  const mode = value("mode");
  const filters: InkoopFilters = {
    mode: mode === "overtijd" || mode === "leverancier" ? mode : "open",
    levnr: value("levnr"),
    datumVan: value("datumVan"),
    datumTot: value("datumTot"),
    artnr: value("artnr"),
  };
  const result = await getOpenInkoop(filters).catch((error: unknown) => {
    if (error instanceof ApiError && error.status === 400) {
      return { leveranciers: [], error: error.backendMessage ?? "Controleer de filters." };
    }
    throw error;
  });

  return (
    <AppShell>
      <OpenInkoopPage key={inkoopQuery(filters)} {...result} filters={filters} />
    </AppShell>
  );
}
