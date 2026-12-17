import { AppShell } from "@/components/layout/app-shell";
import { VervaldagbalansPage } from "@/features/vervaldagbalans/components/vervaldagbalans-page";
import { isValidModus } from "@/features/vervaldagbalans/lib/vervaldagbalans-utils";

type SearchParams = {
  modus?: string;
  vervalDatum?: string;
  alleenVoorschot?: string;
  klnr?: string;
};

export default async function VervaldagbalansRoute({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const sp = await searchParams;

  return (
    <AppShell>
      <VervaldagbalansPage
        initialModus={isValidModus(sp.modus) ? sp.modus : undefined}
        initialVervalDatum={sp.vervalDatum}
        initialAlleenVoorschot={sp.alleenVoorschot === "true"}
        initialKlnr={sp.klnr ?? ""}
      />
    </AppShell>
  );
}
