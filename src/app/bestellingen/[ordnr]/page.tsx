import { AppShell } from "@/components/layout/app-shell";
import { BestellingDetailPage } from "@/features/bestellingen/components/bestelling-detail-page";
import { BestellingNotFound } from "@/features/bestellingen/components/bestelling-not-found";
import { getBestelorder, getBestelorderLijnen } from "@/lib/api-client";
import { isBestelorderWritesEnabled } from "@/lib/bestelorder-writes";
import { overviewReturnHref } from "@/lib/overview-navigation";

export default async function BestellingDetail({
  params,
  searchParams,
}: {
  params: Promise<{ ordnr: string }>;
  searchParams: Promise<{ returnTo?: string }>;
}) {
  const [{ ordnr: ordnrParam }, { returnTo }] = await Promise.all([params, searchParams]);
  const returnHref = overviewReturnHref(returnTo, "/bestellingen");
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

  const [lijnen, writesEnabled] = await Promise.all([
    getBestelorderLijnen(ordnr),
    isBestelorderWritesEnabled(),
  ]);

  return (
    <AppShell>
      <BestellingDetailPage
        bestelling={bestelling}
        lijnen={lijnen}
        returnHref={returnHref}
        writesEnabled={writesEnabled}
      />
    </AppShell>
  );
}
