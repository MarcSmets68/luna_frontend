import { AppShell } from "@/components/layout/app-shell";
import { overviewReturnHref } from "@/lib/overview-navigation";
import { PlaatsingDetailPage } from "@/features/plaatsingen/components/plaatsing-detail-page";
import { PlaatsingNotFound } from "@/features/plaatsingen/components/plaatsing-not-found";
import { getPlaatsing } from "@/lib/api-client";

export default async function PlaatsingDetail({
  params,
  searchParams,
}: {
  params: Promise<{ planr: string }>;
  searchParams?: Promise<{ returnTo?: string }>;
}) {
  const query = await searchParams;
  const backHref = overviewReturnHref(query?.returnTo, "/plaatsingen", [/^\/planning$/]);
  const { planr: planrParam } = await params;
  const planr = Number(planrParam);

  if (!Number.isSafeInteger(planr) || planr <= 0) {
    return (
      <AppShell>
        <PlaatsingNotFound planr={planrParam} backHref={backHref} />
      </AppShell>
    );
  }

  const plaatsing = await getPlaatsing(planr);

  if (!plaatsing) {
    return (
      <AppShell>
        <PlaatsingNotFound planr={planrParam} backHref={backHref} />
      </AppShell>
    );
  }

  return (
    <AppShell>
      <PlaatsingDetailPage plaatsing={plaatsing} backHref={backHref} />
    </AppShell>
  );
}
