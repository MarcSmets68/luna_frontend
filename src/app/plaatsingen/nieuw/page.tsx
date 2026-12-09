import { PlaatsingDossierEditor } from "@/features/plaatsingen/components/plaatsing-dossier-editor";
import { dossierNumber } from "@/lib/api/dossiers";

export default async function NieuwePlaatsing({ searchParams }: { searchParams: Promise<{ klnr?: string }> }) {
  const { klnr } = await searchParams;
  const nr = dossierNumber(klnr);
  return <PlaatsingDossierEditor klnr={nr} backHref={nr ? `/plaatsingen?klnr=${nr}` : "/plaatsingen"} />;
}
