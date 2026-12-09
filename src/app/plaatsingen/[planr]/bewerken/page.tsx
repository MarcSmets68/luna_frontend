import { notFound } from "next/navigation";
import { PlaatsingDossierEditor } from "@/features/plaatsingen/components/plaatsing-dossier-editor";
import { dossierNumber } from "@/lib/api/dossiers";
import { overviewReturnHref, withOverviewContext } from "@/lib/overview-navigation";

export default async function PlaatsingBewerken({ params, searchParams }: {
  params: Promise<{ planr: string }>; searchParams: Promise<{ returnTo?: string }>;
}) {
  const [{ planr }, { returnTo }] = await Promise.all([params, searchParams]);
  const nr = dossierNumber(planr);
  if (nr === undefined) notFound();
  const backHref = withOverviewContext(`/plaatsingen/${nr}`, overviewReturnHref(returnTo, "/plaatsingen"), "/plaatsingen");
  return <PlaatsingDossierEditor nr={nr} backHref={backHref} />;
}
