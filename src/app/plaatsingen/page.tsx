import { AppShell } from "@/components/layout/app-shell";
import { PlaatsingenPage } from "@/features/plaatsingen/components/plaatsingen-page";
import { getPlaatsingen } from "@/lib/api-client";
import { overviewReturnHref } from "@/lib/overview-navigation";

const PAGE_SIZE = 25;

export default async function Plaatsingen({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; planr?: string; naam?: string; klnr?: string; returnTo?: string }>;
}) {
  const { page: pageParam, planr, naam, klnr: klnrParam, returnTo } = await searchParams;
  const pageNumber = Number(pageParam);
  const page = Number.isSafeInteger(pageNumber) && pageNumber > 0 ? pageNumber : 1;
  const klantNumber = Number(klnrParam);
  const klnr = Number.isSafeInteger(klantNumber) && klantNumber > 0 ? klantNumber : undefined;
  const { items, hasMore, page: resultPage } = await getPlaatsingen({ page, pageSize: PAGE_SIZE, planr, naam, klnr });
  const sourceHref = overviewReturnHref(returnTo, "/plaatsingen", [/^\/klanten\/[1-9]\d*$/, /^\/orders\/[1-9]\d*$/]);

  return (
    <AppShell>
      <PlaatsingenPage
        items={items}
        page={resultPage}
        hasMore={hasMore}
        planr={planr ?? ""}
        naam={naam ?? ""}
        klnr={klnr}
        sourceHref={sourceHref}
      />
    </AppShell>
  );
}
