import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { formatBedrag, formatDatum } from "@/lib/format";
import { drawNomaledHeader } from "@/lib/export/pdf-header";
import type { FactuurItem } from "@/lib/api/facturatie";
import type { Aflevernota, FactuurAfdrukRegel } from "@/lib/api/pakbon-factuur";

export function maakFactuurPdf(factuur: FactuurItem, regels: FactuurAfdrukRegel[], nomaled: boolean, metReferte: boolean, aflevernota?: Aflevernota) {
  const doc = new jsPDF();
  const nummer = String(aflevernota?.nummer ?? factuur.facnr).padStart(7, "0");
  const documentType = aflevernota ? "Aflevernota" : "Factuur";
  const titel = `${documentType} ${nummer}`;
  const ontvanger = aflevernota ?? factuur;
  const adres = [
    ontvanger.naam, ...(aflevernota?.naam1 ? [aflevernota.naam1] : []),
    ontvanger.adres, `${ontvanger.postnr} ${ontvanger.stad}`,
    `Datum: ${formatDatum(ontvanger.datum)}  ·  Klant: ${factuur.klnr}`,
    ...(metReferte && factuur.uRef ? [`Uw referentie: ${factuur.uRef}`] : []),
  ];
  doc.setFontSize(10);
  const start = nomaled ? drawNomaledHeader(doc, titel, adres, "") : Math.max(54, 32 + adres.length * 4);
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
  return { doc, bestandsnaam: `${documentType}-${nummer}.pdf` };
}
