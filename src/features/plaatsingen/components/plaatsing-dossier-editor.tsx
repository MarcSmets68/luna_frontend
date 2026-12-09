import Link from "next/link";
import { AppShell } from "@/components/layout/app-shell";
import { buttonVariants } from "@/components/ui/button";
import { DossierForm } from "@/features/dossiers/dossier-form";
import { getDossier, getDossierConfig } from "@/lib/api/dossiers";

export async function PlaatsingDossierEditor({ nr, klnr, backHref }: { nr?: number; klnr?: number; backHref: string }) {
  const [config, dossier] = await Promise.all([getDossierConfig("plaatsing"), nr === undefined ? null : getDossier("plaatsing", nr)]);
  return (
    <AppShell>
      <div className="space-y-5">
        <Link href={backHref} className={buttonVariants({ variant: "ghost" })}>Terug naar plaatsing{nr ? "" : "en"}</Link>
        <h1 className="text-[26px] font-bold">{nr === undefined ? "Nieuwe plaatsing" : `Plaatsing ${nr} bewerken`}</h1>
        {!config?.writesEnabled ? <p>Plaatsingswrites zijn uitgeschakeld.</p> : nr !== undefined && !dossier ? <p>Plaatsing niet gevonden.</p> :
          <DossierForm kind="plaatsing" nr={nr} initial={dossier ?? { kop: klnr ? { klnr } : {} }}
            backHref={backHref} klantContactEnabled={false} />}
      </div>
    </AppShell>
  );
}
