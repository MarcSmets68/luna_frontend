import { AppShell } from "@/components/layout/app-shell";
import { OfferteCreatePage } from "@/features/offertes/components/offerte-create-page";
import { KlantKiezer } from "@/features/klanten/components/klant-kiezer";
import { KlantNotFound } from "@/features/klanten/components/klant-not-found";
import { getKlant, getKlanten } from "@/lib/api-client";

const KLANT_KIEZER_PAGE_SIZE = 25;

export default async function OfferteNieuw({
  searchParams,
}: {
  searchParams: Promise<{ klnr?: string; naam?: string }>;
}) {
  const { klnr: klnrParam, naam: naamParam } = await searchParams;

  if (!klnrParam) {
    const naam = naamParam?.trim() ?? "";
    const { items, hasMore } = naam
      ? await getKlanten({ naam, pageSize: KLANT_KIEZER_PAGE_SIZE })
      : { items: [], hasMore: false };
    return (
      <AppShell>
        <KlantKiezer
          section="Offertes"
          title="Nieuwe offerte"
          createPath="/offertes/nieuw"
          naam={naam}
          items={items}
          hasMore={hasMore}
        />
      </AppShell>
    );
  }

  const klnr = Number(klnrParam);

  if (!Number.isInteger(klnr) || klnr <= 0) {
    return (
      <AppShell>
        <KlantNotFound klnr={klnrParam ?? ""} />
      </AppShell>
    );
  }

  const klant = await getKlant(klnr);

  if (!klant) {
    return (
      <AppShell>
        <KlantNotFound klnr={klnrParam ?? ""} />
      </AppShell>
    );
  }

  return (
    <AppShell>
      <OfferteCreatePage klant={klant} />
    </AppShell>
  );
}
