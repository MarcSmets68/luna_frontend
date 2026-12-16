import { unstable_rethrow } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { ApiErrorMessage } from "@/components/error/api-error-message";
import { overviewReturnHref } from "@/lib/overview-navigation";
import {
  KlantDetailPage,
  type KlantDossierSectie,
} from "@/features/klanten/components/klant-detail-page";
import { KlantNotFound } from "@/features/klanten/components/klant-not-found";
import {
  getBonnen,
  getFacturen,
  getKlant,
  getKlantAdressen,
  getKlantContacten,
  getKlantKortingen,
  getOffertes,
} from "@/lib/api-client";

const PAGE_SIZE = 25;
const EMPTY_PAGE = { items: [], page: 1, pageSize: PAGE_SIZE, hasMore: false };

function errorMessage(reason: unknown): string {
  return (reason instanceof Error && reason.message) || "Onbekende fout";
}

export default async function KlantDetail({
  params,
  searchParams,
}: {
  params: Promise<{ klnr: string }>;
  searchParams: Promise<{
    offertesPage?: string;
    ordersPage?: string;
    facturenPage?: string;
    returnTo?: string;
  }>;
}) {
  const { klnr: klnrParam } = await params;
  const {
    offertesPage: offertesPageParam,
    ordersPage: ordersPageParam,
    facturenPage: facturenPageParam,
    returnTo,
  } = await searchParams;

  const klnr = Number(klnrParam);
  const offertesPage = Math.max(1, Number(offertesPageParam) || 1);
  const ordersPage = Math.max(1, Number(ordersPageParam) || 1);
  const facturenPage = Math.max(1, Number(facturenPageParam) || 1);

  if (!Number.isInteger(klnr) || klnr <= 0) {
    return (
      <AppShell>
        <KlantNotFound klnr={klnrParam} />
      </AppShell>
    );
  }

  let klant;
  try {
    klant = await getKlant(klnr);
  } catch (error) {
    unstable_rethrow(error);
    return <ApiErrorMessage error={error} pageName="deze klant" />;
  }

  if (!klant) {
    return (
      <AppShell>
        <KlantNotFound klnr={klnrParam} />
      </AppShell>
    );
  }

  // One failing dossier call must not take the whole klantfiche down.
  const results = await Promise.allSettled([
    getOffertes({ klnr, page: offertesPage, pageSize: PAGE_SIZE }),
    getBonnen({ klnr, type: "ORDERBEVESTIGING", page: ordersPage, pageSize: PAGE_SIZE }),
    getKlantAdressen(klnr),
    getKlantContacten(klnr),
    getKlantKortingen(klnr),
    getFacturen({ klnr, page: facturenPage, pageSize: PAGE_SIZE }),
  ]);
  for (const result of results) {
    if (result.status === "rejected") unstable_rethrow(result.reason);
  }

  const loadErrors: Partial<Record<KlantDossierSectie, string>> = {};
  function settled<T>(sectie: KlantDossierSectie, result: PromiseSettledResult<T>, fallback: T): T {
    if (result.status === "fulfilled") return result.value;
    loadErrors[sectie] = errorMessage(result.reason);
    return fallback;
  }
  const [offertesResult, ordersResult, adressenResult, contactenResult, kortingenResult, facturenResult] = results;
  const offertes = settled("offertes", offertesResult, { ...EMPTY_PAGE, page: offertesPage });
  const orders = settled("orders", ordersResult, { ...EMPTY_PAGE, page: ordersPage });
  const adressen = settled("adressen", adressenResult, []);
  const contacten = settled("contacten", contactenResult, []);
  const kortingen = settled("kortingen", kortingenResult, []);
  const facturen = settled("facturen", facturenResult, { ...EMPTY_PAGE, page: facturenPage });

  return (
    <AppShell>
      <KlantDetailPage
        klant={klant}
        backHref={overviewReturnHref(returnTo, "/klanten", [/^\/plaatsingen\/[1-9]\d*$/])}
        offertes={offertes.items}
        offertesPage={offertes.page}
        offertesHasMore={offertes.hasMore}
        orders={orders.items}
        ordersPage={orders.page}
        ordersHasMore={orders.hasMore}
        adressen={adressen}
        contacten={contacten}
        kortingen={kortingen}
        facturen={facturen.items}
        facturenPage={facturen.page}
        facturenHasMore={facturen.hasMore}
        loadErrors={loadErrors}
      />
    </AppShell>
  );
}
