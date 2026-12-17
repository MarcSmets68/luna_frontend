"use client";

import { useState } from "react";
import { FileSpreadsheet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getKlantorderOverzicht, type KlantorderFilters, type KlantorderLijst } from "@/lib/api/rapportage";
import { downloadBlob } from "@/lib/export/download";
import { maakCsv } from "./klantorder-overzicht";

export function KlantorderCsvKnop({ lijst, filters, leeg }: {
  lijst: KlantorderLijst;
  filters: KlantorderFilters;
  leeg: boolean;
}) {
  const [bezig, setBezig] = useState(false);
  const [fout, setFout] = useState(false);

  async function download() {
    setBezig(true);
    setFout(false);
    try {
      const resultaat = await getKlantorderOverzicht(lijst, filters, { alles: true });
      if (resultaat.hasMore || resultaat.items.length !== resultaat.aantal) throw new Error("Onvolledige export");
      const csv = maakCsv(lijst, resultaat);
      downloadBlob(new Blob([csv], { type: "text/csv;charset=utf-8;" }), `klantorders-${lijst}.csv`);
    } catch {
      setFout(true);
    } finally {
      setBezig(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {fout && <span role="alert" className="text-sm text-destructive">CSV kon niet worden gedownload.</span>}
      <Button type="button" variant="outline" size="sm" disabled={leeg || bezig} onClick={download}>
        <FileSpreadsheet aria-hidden="true" /> {bezig ? "CSV voorbereiden…" : "Exporteer CSV"}
      </Button>
    </div>
  );
}
