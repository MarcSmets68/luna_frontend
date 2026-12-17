"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { getOpvolglijst, type AanmaningBron, type Opvolglijst, type OpvolgRij } from "@/lib/api/documenten";

const fases = {
  bellijst: ["Eerste contact", "Tweede contact", "Derde contact", "Aanmaning 1", "Aanmaning 2", "Na aanmaning 2", "Advocaat"],
  afhaallijst: ["Eerste contact", "Tweede contact", "Derde contact"],
};
const namen = { bellijst: "Bellijst", afhaallijst: "Afhaallijst" };
const bedragen = new Intl.NumberFormat("nl-BE", { maximumFractionDigits: 2 });

function filterLabel(soort: Opvolglijst, fase: number) {
  if (soort === "afhaallijst") return fase < 3 ? "Plaatsingen" : undefined;
  return fase === 1 ? "Al gebeld" : "Ook geplande opvolging";
}

export function OpvolglijstView({ soort, revisie, openen }: {
  soort: Opvolglijst;
  revisie: number;
  openen: (klnr: number, bron: AanmaningBron) => void;
}) {
  const [fase, setFase] = useState(soort === "bellijst" ? 4 : 1);
  const [filter, setFilter] = useState(false);
  const [na, setNa] = useState<OpvolgRij>();
  const [resultaat, setResultaat] = useState<{ items: OpvolgRij[]; hasMore: boolean }>();
  const [error, setError] = useState("");
  const label = filterLabel(soort, fase);
  const actiefFilter = label ? filter : undefined;

  useEffect(() => {
    let active = true;
    getOpvolglijst(soort, fase, actiefFilter, na).then(
      (result) => { if (active) setResultaat(result); },
      (err: unknown) => { if (active) setError(err instanceof Error ? err.message : "Lijst kon niet worden geladen."); },
    );
    return () => { active = false; };
  }, [soort, fase, actiefFilter, na, revisie]);

  function vernieuw(cursor?: OpvolgRij) {
    setResultaat(undefined);
    setError("");
    setNa(cursor);
  }

  return (
    <section id={soort} className="space-y-3 rounded-xl border bg-card p-5" aria-labelledby={`${soort}-titel`}>
      <h2 id={`${soort}-titel`} className="text-lg font-semibold">{namen[soort]}</h2>
      <div className="flex flex-wrap items-end gap-4">
        <label className="grid gap-1 text-sm">Fase
          <select className="h-9 rounded-md border bg-background px-2" value={fase} onChange={(e) => {
            const volgendeFase = Number(e.target.value);
            if (filterLabel(soort, volgendeFase) !== label) setFilter(false);
            vernieuw();
            setFase(volgendeFase);
          }}>
            {fases[soort].map((label, index) => <option key={label} value={index + 1}>{label}</option>)}
          </select>
        </label>
        {label && (
          <label className="flex items-center gap-2 py-2 text-sm">
            <input type="checkbox" checked={filter} onChange={(e) => { vernieuw(); setFilter(e.target.checked); }} />
            {label}
          </label>
        )}
      </div>
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p>
        : !resultaat ? <p role="status" className="text-sm">Lijst laden…</p>
          : resultaat.items.length === 0 ? <p className="text-sm">Geen resultaten voor deze fase.</p>
            : <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="border-b">
                  <tr><th className="p-2">Document</th><th className="p-2">Klant</th><th className="p-2">Datum</th>
                    <th className="p-2 text-right">{soort === "bellijst" ? "Saldo" : "Bedrag"}</th>
                    {soort === "bellijst" && (fase === 4 || fase === 5) && <th className="p-2">Aanmaning</th>}
                  </tr>
                </thead>
                <tbody>
                  {resultaat.items.map((rij) => {
                    const bedrag = soort === "bellijst" ? rij.saldo : rij.bedrag;
                    return (
                      <tr className="border-b" key={`${rij.swProforma === true}-${rij.nummer}`}>
                        <td className="p-2">{soort === "afhaallijst" ? "Pakbon" : rij.swProforma ? "Proforma" : "Factuur"} {rij.nummer}</td>
                        <td className="p-2">{rij.naam} ({rij.klnr})</td>
                        <td className="p-2">{rij.datum ?? "—"}</td>
                        <td className="p-2 text-right">{bedrag == null ? "—" : bedragen.format(bedrag)}</td>
                        {soort === "bellijst" && (fase === 4 || fase === 5) && <td className="p-2">
                          {rij.kanRegistrerenAanmaning === true && rij.klnr > 0 && (
                            <Button variant="outline" size="sm" onClick={() => openen(rij.klnr, {
                              facnr: rij.nummer, niveau: fase === 4 ? 1 : 2,
                            })}>Voorbeeld bekijken</Button>
                          )}
                        </td>}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>}
      {na && <Button variant="outline" onClick={() => vernieuw()}>Eerste pagina</Button>}
      {resultaat?.hasMore && <Button variant="outline" onClick={() => vernieuw(resultaat.items.at(-1))}>Volgende pagina</Button>}
    </section>
  );
}
