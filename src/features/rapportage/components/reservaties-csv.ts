import type { ReservatiesResponse } from "@/lib/api/rapportage";
import { csvGetal, csvTekst, downloadVoorraadCsv, voorraadCsv } from "./voorraad-overzicht-csv";

export function buildReservatiesCsv(report: ReservatiesResponse): string {
  return voorraadCsv([
    ["Type", "Artnr", "Omschrijving", "Groep", "Voorraad", "Artikel gereserveerd", "Bonlijnen gereserveerd",
      "Verschil", "Aantal bonregels", "Bonnr", "Lijnnr", "Bon datum", "Klantnr", "Klant", "Regel gereserveerd", "Aantal artikels"],
    ...report.artikels.flatMap((row) => [
      ["Artikel", csvTekst(row.artnr), csvTekst(row.omschrijving), csvTekst(row.groep), csvGetal(row.voorraad),
        csvGetal(row.gereserveerd), csvGetal(row.bonlijnGereserveerd), csvGetal(row.verschil), csvGetal(row.aantalRegels),
        "", "", "", "", "", "", ""],
      ...row.regels.map((line) => [
        "Bonregel", csvTekst(row.artnr), "", "", "", "", "", "", "", csvGetal(line.bonnr), csvGetal(line.lijnnr),
        csvTekst(line.bonDatum), csvGetal(line.klnr), csvTekst(line.klantNaam), csvGetal(line.gereserveerd), "",
      ]),
    ]),
    ["Totaal", "", "", "", "", csvGetal(report.totalen.artikelGereserveerd), csvGetal(report.totalen.bonlijnGereserveerd),
      csvGetal(report.totalen.verschil), csvGetal(report.aantalRegels), "", "", "", "", "", "", csvGetal(report.aantalArtikels)],
  ]);
}

export function downloadReservatiesCsv(report: ReservatiesResponse, filename: string) {
  downloadVoorraadCsv(buildReservatiesCsv(report), filename);
}
