import type { OmzetMargeBedragen, OmzetMargeResponse } from "@/lib/api/rapportage";
import { CSV_BOM, CSV_DELIMITER, escapeCsvField } from "@/lib/export/csv";

export const BEDRAG_KOLOMMEN = [
  ["aantal", "Aantal"],
  ["omzet", "Omzet excl. btw"],
  ["kost", "Kost"],
  ["marge", "Marge"],
  ["margePct", "Marge %"],
] as const satisfies ReadonlyArray<readonly [keyof OmzetMargeBedragen, string]>;

export function formatExactDecimaal(value: string) {
  const [whole, decimals = ""] = value.split(".");
  const significant = decimals.replace(/0+$/, "").padEnd(2, "0");
  return `${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ".")},${significant}`;
}

export function buildOmzetMargeCsv(report: OmzetMargeResponse, margeOpAankoop: boolean): string {
  if (!report.exactTotaal) throw new Error("Een onvolledig rapport kan niet worden geëxporteerd.");
  const text = (value: string | null) => escapeCsvField(value ?? "");
  const numeric = (value: string | number) => escapeCsvField(String(value), { numeric: true });
  const formatBedragen = (row: OmzetMargeBedragen) =>
    BEDRAG_KOLOMMEN.map(([key]) => numeric(row[key]));
  const lines = [
    ["Datum", "Document", "Factuurnr", "Regelnr", "Klantnr", "Klant", "Vertegenwoordiger", "Artikel",
      "Omschrijving", "Groep", "Valuta", ...BEDRAG_KOLOMMEN.map(([key, label]) =>
        key === "margePct" ? `${label} per regel (op ${margeOpAankoop ? "kost" : "omzet"})` : label)],
    ...report.regels.map((row) => [
      text(row.datum), row.creditnota ? "Creditnota" : "Factuur", numeric(row.facnr), numeric(row.lijnnr),
      row.klnr === null ? "" : numeric(row.klnr), text(row.naam), text(row.vrtgw), text(row.artnr),
      text(row.omschrijving), text(row.groep), text(report.munt), ...formatBedragen(row),
    ]),
    ["", "Totaal (marge op kost)", "", "", "", "", "", "", "", "", text(report.munt),
      ...formatBedragen(report.totalen)],
  ];
  return CSV_BOM + lines.map((line) => line.join(CSV_DELIMITER)).join("\r\n");
}

export function downloadOmzetMargeCsv(report: OmzetMargeResponse, filename: string, margeOpAankoop: boolean) {
  const url = URL.createObjectURL(new Blob([buildOmzetMargeCsv(report, margeOpAankoop)], { type: "text/csv;charset=utf-8" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  try {
    anchor.click();
  } finally {
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
}
