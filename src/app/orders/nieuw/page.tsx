import { AppShell } from "@/components/layout/app-shell";
import { OrderCreatePage } from "@/features/orders/components/order-create-page";
import { KlantKiezer } from "@/features/klanten/components/klant-kiezer";
import { KlantNotFound } from "@/features/klanten/components/klant-not-found";
import { getKlant, getKlanten } from "@/lib/api-client";

const KLANT_KIEZER_PAGE_SIZE = 25;

export default async function OrderNieuw({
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
          section="Orders & Productie"
          title="Nieuwe order"
          createPath="/orders/nieuw"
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
      <OrderCreatePage klant={klant} />
    </AppShell>
  );
}
