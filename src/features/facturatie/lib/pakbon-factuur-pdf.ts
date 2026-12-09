import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { formatBedrag, formatDatum } from "@/lib/format";
import { drawNomaledHeader } from "@/lib/export/pdf-header";
import type { FactuurItem } from "@/lib/api/facturatie";
import type { FactuurAfdrukRegel } from "@/lib/api/pakbon-factuur";

export function maakFactuurPdf(factuur: FactuurItem, regels: FactuurAfdrukRegel[], nomaled: boolean, metReferte: boolean, leveringnr?: number) {
  const doc = new jsPDF();
  const nummer = String(leveringnr ?? factuur.facnr).padStart(7, "0");
  const titel = leveringnr ? `Aflevernota ${nummer}` : `Factuur ${nummer}`;
  const adres = [
    factuur.naam, factuur.adres, `${factuur.postnr} ${factuur.stad}`,
    `Datum: ${formatDatum(factuur.datum)}  ·  Klant: ${factuur.klnr}`,
    ...(metReferte && factuur.uRef ? [`Uw referentie: ${factuur.uRef}`] : []),
  ];
  doc.setFontSize(10);
  const start = nomaled ? drawNomaledHeader(doc, titel, adres, "") : 54;
  if (!nomaled) {
    doc.setFontSize(16);
    doc.text(titel, 14, 18);
    doc.setFontSize(10);
    doc.text(adres, 14, 28);
  }
  const gezien = new Set<string>();
  autoTable(doc, {
    startY: start,
    head: [["Artikel", "Omschrijving", "Pakbon", "Aantal", "Bedrag"]],
    body: regels.flatMap((regel) => {
      const structuur = regel.kolomtitel || regel.infolijn;
      const sleutel = regel.blijnnr
        ? `${regel.bonnr}/${regel.blijnnr}`
        : `${regel.bonnr}/${regel.artnr}/${regel.omschrijving}`;
      if (structuur && regel.bedrag === 0 && gezien.has(sleutel)) return [];
      if (structuur && regel.bedrag === 0) gezien.add(sleutel);
      return [[regel.artnr, regel.omschrijving, String(regel.paknr || ""), structuur ? "" : String(regel.aantal), formatBedrag(regel.bedrag)]];
    }),
    foot: [
      ["", "", "", "BTW", `${formatBedrag(factuur.totBtw)} ${factuur.munt}`],
      ["", "", "", "Voorschot", `${formatBedrag(factuur.voorschot)} ${factuur.munt}`],
      ["", "", "", "Totaal", `${formatBedrag(factuur.totaal)} ${factuur.munt}`],
    ],
    showFoot: "lastPage",
  });
  return { doc, bestandsnaam: `${leveringnr ? "Aflevernota" : "Factuur"}-${nummer}.pdf` };
}
