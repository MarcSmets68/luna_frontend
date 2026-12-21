import type { InventarisverschillenResponse, InventarisverschillenTotalen } from "@/lib/api/rapportage";
import { csvGetal, csvTekst, downloadVoorraadCsv, voorraadCsv } from "./voorraad-overzicht-csv";

export const INVENTARIS_TOTALEN = [
  ["voorraad", "Voorraad"],
  ["geteld", "Geteld"],
  ["verschil", "Verschil"],
  ["waardeVerschil", "Waarde verschil"],
] as const satisfies ReadonlyArray<readonly [keyof InventarisverschillenTotalen, string]>;

export function buildInventarisverschillenCsv(report: InventarisverschillenResponse): string {
  const bedragen = (row: InventarisverschillenTotalen) => INVENTARIS_TOTALEN.map(([key]) => csvGetal(row[key]));
  return voorraadCsv([
    ["Groep", "Artnr", "Omschrijving", ...INVENTARIS_TOTALEN.map(([, label]) => label), "% Aantal", "% Waarde", "Tellers", "Aantal lijnen"],
    ...report.regels.map((row) => [
      csvTekst(row.groep), csvTekst(row.artnr), csvTekst(row.omschrijving), ...bedragen(row),
      csvGetal(row.percAantal), csvGetal(row.percWaarde), csvTekst(row.tellers), "",
    ]),
    ["", "", "Totaal", ...bedragen(report.totalen), "", "", "", csvGetal(report.aantalLijnen)],
  ]);
}

export function downloadInventarisverschillenCsv(report: InventarisverschillenResponse, filename: string) {
  downloadVoorraadCsv(buildInventarisverschillenCsv(report), filename);
}
