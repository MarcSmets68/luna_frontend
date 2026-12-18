import { unstable_rethrow } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { FactuurDetailPage } from "@/features/facturatie/components/factuur-detail-page";
import { FactuurNotFound } from "@/features/facturatie/components/factuur-not-found";
import { getFactuur, getFactuurLijnen } from "@/lib/api-client";

export default async function FactuurDetail({
  params,
}: {
  params: Promise<{ facnr: string }>;
}) {
  const { facnr: facnrParam } = await params;
  const facnr = Number(facnrParam);

  if (!Number.isInteger(facnr) || facnr <= 0) {
    return (
      <AppShell>
        <FactuurNotFound facnr={facnrParam} />
      </AppShell>
    );
  }

  const factuur = await getFactuur(facnr);

  if (!factuur) {
    return (
      <AppShell>
        <FactuurNotFound facnr={facnrParam} />
      </AppShell>
    );
  }

  const lijnen = await getFactuurLijnen(facnr).then(({ items }) => items).catch((error: unknown) => {
    unstable_rethrow(error);
    return null;
  });

  return (
    <AppShell>
      <FactuurDetailPage factuur={factuur} lijnen={lijnen} />
    </AppShell>
  );
}
