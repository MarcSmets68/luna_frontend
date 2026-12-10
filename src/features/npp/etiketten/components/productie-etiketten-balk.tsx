"use client";

import { useState } from "react";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getProductieEtiket, type ProductieEtiketSoort } from "@/lib/api/npp-etiketten";

export const etiketKnopLabels: Record<ProductieEtiketSoort, string> = {
  led: "LED-label",
  ce: "CE-label",
  "spot-ce": "Spot-CE",
  qc: "QC-label",
  sikta: "Sikta-etiket",
  box: "Boxlabel",
  "spot-box": "Spot-boxlabel",
  tekening: "Tekeninglabel",
  preproductie: "Préproductie",
  zaagbon: "Zaagbon",
  montagebon: "Montagebon",
};

interface ProductieEtikettenBalkProps {
  bonnr: number;
  groepnr: number;
  lijnnr?: number;
  spotType?: string;
  soorten: ProductieEtiketSoort[];
  titel?: string;
}

export function ProductieEtikettenBalk({
  bonnr,
  groepnr,
  lijnnr,
  spotType,
  soorten,
  titel = "Etiketten en productiebonnen (alleen lezen PDF)",
}: ProductieEtikettenBalkProps) {
  const [bezig, setBezig] = useState<ProductieEtiketSoort | null>(null);
  const [fout, setFout] = useState("");
  const [melding, setMelding] = useState("");

  async function download(soort: ProductieEtiketSoort) {
    if (bezig) return;
    setBezig(soort);
    setFout("");
    setMelding("");
    try {
      const data = await getProductieEtiket(soort, bonnr, groepnr, {
        lijnnr,
        spotType,
      });
      const { genereerProductieEtiketPdf } = await import("../lib/productie-etiket-pdf");
      const { doc, bestandsnaam } = genereerProductieEtiketPdf(data);
      doc.save(bestandsnaam);
      if (data.soort === "montagebon") {
        setMelding(data.v12Afwijking);
      }
    } catch (err) {
      setFout(err instanceof Error ? err.message : "PDF aanmaken is mislukt.");
    } finally {
      setBezig(null);
    }
  }

  return (
    <section aria-label={titel} className="flex flex-col gap-3 rounded-xl border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-foreground">{titel}</p>
        <span className="text-xs text-muted-foreground">Geen database-wijziging</span>
      </div>
      <div className="flex flex-wrap gap-2">
        {soorten.map((soort) => (
          <Button
            key={soort}
            type="button"
            variant="outline"
            size="sm"
            className="min-h-10"
            disabled={bezig !== null}
            onClick={() => void download(soort)}
          >
            <Printer className="size-4" aria-hidden />
            {bezig === soort ? "PDF maken…" : etiketKnopLabels[soort]}
          </Button>
        ))}
      </div>
      {melding && (
        <p role="status" className="text-xs text-muted-foreground">
          {melding}
        </p>
      )}
      {fout && (
        <p role="alert" className="text-sm text-destructive">
          {fout}
        </p>
      )}
    </section>
  );
}
