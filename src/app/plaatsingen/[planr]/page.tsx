import { AppShell } from "@/components/layout/app-shell";
import { overviewReturnHref } from "@/lib/overview-navigation";
import { PlaatsingDetailPage } from "@/features/plaatsingen/components/plaatsing-detail-page";
import { PlaatsingNotFound } from "@/features/plaatsingen/components/plaatsing-not-found";
import { getMockPlaatsing } from "@/features/plaatsingen/data/mock-plaatsingen";

export default async function PlaatsingDetail({
  params,
  searchParams,
}: {
  params: Promise<{ planr: string }>;
  searchParams?: Promise<{ returnTo?: string }>;
}) {
  const query = await searchParams;
  const { planr: planrParam } = await params;
  const planr = Number(planrParam);

  if (!Number.isInteger(planr) || planr <= 0) {
    return (
      <AppShell>
        <PlaatsingNotFound planr={planrParam} />
      </AppShell>
    );
  }

  const plaatsing = await getMockPlaatsing(planr);

  if (!plaatsing) {
    return (
      <AppShell>
        <PlaatsingNotFound planr={planrParam} />
      </AppShell>
    );
  }

  return (
    <AppShell>
      <PlaatsingDetailPage plaatsing={plaatsing} backHref={overviewReturnHref(query?.returnTo, "/plaatsingen")} />
    </AppShell>
  );
}
