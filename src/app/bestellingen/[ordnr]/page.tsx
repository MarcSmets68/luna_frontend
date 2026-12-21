import { AppShell } from "@/components/layout/app-shell";
import { BestellingDetailPage } from "@/features/bestellingen/components/bestelling-detail-page";
import { BestellingNotFound } from "@/features/bestellingen/components/bestelling-not-found";
import { getBestelorder, getBestelorderLijnen } from "@/lib/api-client";
import { isOntvangstPickEnabled } from "@/lib/api/ontvangst-pick";
import { isBestelorderWritesEnabled } from "@/lib/bestelorder-writes";
import { overviewReturnHref } from "@/lib/overview-navigation";

export default async function BestellingDetail({
  params,
  searchParams,
}: {
  params: Promise<{ ordnr: string }>;
  searchParams?: Promise<{ returnTo?: string }>;
}) {
  const query = await searchParams;
  const { ordnr: ordnrParam } = await params;
  const backHref = overviewReturnHref(query?.returnTo, "/bestellingen", [/^\/bestellingen\/open-inkoop$/, /^\/planning$/]);
  const ordnr = Number(ordnrParam);

  if (!Number.isInteger(ordnr) || ordnr <= 0) {
    return (
      <AppShell>
        <BestellingNotFound ordnr={ordnrParam} />
      </AppShell>
    );
  }

  const bestelling = await getBestelorder(ordnr);

  if (!bestelling) {
    return (
      <AppShell>
        <BestellingNotFound ordnr={ordnrParam} />
      </AppShell>
    );
  }

  const [lijnen, writesEnabled, ontvangstEnabled] = await Promise.all([
    getBestelorderLijnen(ordnr),
    isBestelorderWritesEnabled(),
    isOntvangstPickEnabled(),
  ]);

  return (
    <AppShell>
      <BestellingDetailPage
        bestelling={bestelling}
        lijnen={lijnen}
        backHref={backHref}
        writesEnabled={writesEnabled}
        ontvangstEnabled={ontvangstEnabled}
      />
    </AppShell>
  );
}
