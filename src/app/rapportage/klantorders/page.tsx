import { unstable_rethrow } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { KlantorderOverzichtPage } from "@/features/klantorder-overzicht/klantorder-overzicht-page";
import { leesSelectie } from "@/features/klantorder-overzicht/klantorder-overzicht";
import { ApiError, getKlantorderOverzicht, type KlantorderOverzicht } from "@/lib/api-client";

export default async function Klantorders({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { lijst, filters, page } = leesSelectie(await searchParams);
  let resultaat: KlantorderOverzicht | undefined;
  let fout: string | undefined;
  try {
    resultaat = await getKlantorderOverzicht(lijst, filters, { page });
  } catch (error) {
    unstable_rethrow(error);
    fout = error instanceof ApiError && error.status === 400 && error.backendMessage
      ? error.backendMessage
      : "De lijst kon niet worden geladen. Probeer opnieuw.";
  }
  return (
    <AppShell>
      <KlantorderOverzichtPage lijst={lijst} filters={filters} page={page} resultaat={resultaat} fout={fout} />
    </AppShell>
  );
}
