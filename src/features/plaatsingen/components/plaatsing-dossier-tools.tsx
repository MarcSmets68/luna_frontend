"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { buttonVariants } from "@/components/ui/button";
import { getDossier, getDossierConfig, type Dossier } from "@/lib/api/dossiers";
import { formatDatum } from "@/lib/format";
import { withOverviewContext } from "@/lib/overview-navigation";
import { PlaatsingenReadOnlyNotice } from "./plaatsingen-read-only-notice";

export function PlaatsingDossierTools({ planr, backHref = "/plaatsingen", klnr }: {
  planr?: number; backHref?: string; klnr?: number;
}) {
  const [writesEnabled, setWritesEnabled] = useState(false);
  const [dossier, setDossier] = useState<Dossier | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  useEffect(() => {
    let active = true;
    void getDossierConfig("plaatsing").then((config) => { if (active) setWritesEnabled(config?.writesEnabled === true); }).catch(() => {});
    if (planr !== undefined) {
      void getDossier("plaatsing", planr).then((value) => { if (active) setDossier(value); })
        .catch(() => { if (active) setUnavailable(true); });
    }
    return () => { active = false; };
  }, [planr]);
  const editHref = planr === undefined
    ? withOverviewContext(`/plaatsingen/nieuw${klnr ? `?klnr=${klnr}` : ""}`, backHref, "/plaatsingen")
    : withOverviewContext(`/plaatsingen/${planr}/bewerken`, backHref, "/plaatsingen");
  return (
    <>
      {writesEnabled ? <Link href={editHref} className={buttonVariants({ className: "mb-4" })}>{planr === undefined ? "Nieuwe plaatsing" : "Bewerken"}</Link>
        : <PlaatsingenReadOnlyNotice />}
      {unavailable && <p role="status" className="mb-4 text-sm">Contactnotities konden niet worden geladen.</p>}
      {dossier && <section className="mb-6 rounded-lg border bg-card p-4">
        <h2 className="font-semibold">Contactnotities</h2>
        <p className="my-1 text-sm text-muted-foreground">Laatste contact: {formatDatum(typeof dossier.kop.contact === "string" ? dossier.kop.contact : null) || "—"}</p>
        {dossier.notities?.length ? <ul className="space-y-2">
          {dossier.notities.map((row) => <li key={String(row.lijnnr)} className="border-t pt-2 text-sm">
            <p className="text-muted-foreground">{formatDatum(typeof row.datum === "string" ? row.datum : null)} · {row.id}</p>
            <p className="whitespace-pre-line">{row.opm}</p>
          </li>)}
        </ul> : <p className="text-sm">Geen contactnotities.</p>}
      </section>}
    </>
  );
}
