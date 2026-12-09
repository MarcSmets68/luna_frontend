import { PlaatsingDossierEditor } from "@/features/plaatsingen/components/plaatsing-dossier-editor";
import { dossierNumber } from "@/lib/api/dossiers";
import { overviewReturnHref } from "@/lib/overview-navigation";

export default async function NieuwePlaatsing({ searchParams }: { searchParams: Promise<{ klnr?: string; returnTo?: string }> }) {
  const { klnr, returnTo } = await searchParams;
  const nr = dossierNumber(klnr);
  const overviewHref = overviewReturnHref(returnTo, "/plaatsingen");
  const backHref = overviewHref === "/plaatsingen" && nr ? `/plaatsingen?klnr=${nr}` : overviewHref;
  return <PlaatsingDossierEditor klnr={nr} backHref={backHref} />;
}
