import Link from "next/link";
import { AppShell } from "@/components/layout/app-shell";
import { ArtikelBeheerFormulier } from "@/features/voorraad/components/artikel-beheer-formulier";
import { getArtikelStamdata, isArtikelBeheerEnabled } from "@/lib/api/artikelbeheer";
import { overviewReturnHref, withOverviewContext } from "@/lib/overview-navigation";

export default async function ArtikelBeheerRoute({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; artnr?: string; returnTo?: string }>;
}) {
  const query = await searchParams;
  const mode = query.mode === "nieuw" || query.mode === "kopie" ? query.mode : "wijzigen";
  const artnr = typeof query.artnr === "string" ? query.artnr : "";
  const overzicht = overviewReturnHref(query.returnTo, "/voorraad");
  const backHref = mode === "nieuw" || !artnr
    ? overzicht
    : withOverviewContext(`/voorraad/${encodeURIComponent(artnr)}`, overzicht, "/voorraad");
  const [writesEnabled, bron] = await Promise.all([
    isArtikelBeheerEnabled(),
    mode !== "nieuw" && artnr ? getArtikelStamdata(artnr) : null,
  ]);

  return (
    <AppShell>
      {mode !== "nieuw" && !bron ? (
        <div>
          <p role="status">Artikel niet gevonden.</p>
          <Link href={overzicht}>Terug naar voorraad</Link>
        </div>
      ) : (
        <ArtikelBeheerFormulier
          key={`${mode}:${bron?.artnr ?? ""}:${bron?.revision ?? ""}`}
          mode={mode}
          writesEnabled={writesEnabled}
          bron={bron}
          overzicht={overzicht}
          backHref={backHref}
        />
      )}
    </AppShell>
  );
}
