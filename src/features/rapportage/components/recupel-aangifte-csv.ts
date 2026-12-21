import type { RecupelAangifteResponse, RecupelSectie } from "@/lib/api/rapportage";
import { CSV_BOM, CSV_DELIMITER, escapeCsvField } from "@/lib/export/csv";

const HEADER = [
  "Richting",
  "Categorie",
  "Categorie-omschrijving",
  "Artikel",
  "Omschrijving",
  "Document",
  "Factuurnr",
  "Factuurdatum",
  "Land",
  "Klantnr",
  "Klant",
  "Valuta",
  "Aantal",
  "Recupel",
];

export function buildRecupelAangifteCsv(report: RecupelAangifteResponse): string {
  if (!report.exactTotaal) {
    throw new Error("Een onvolledig rapport kan niet worden geëxporteerd.");
  }

  const text = (value: string | null | undefined) => escapeCsvField(value ?? "");
  const numeric = (value: string | number) => escapeCsvField(String(value), { numeric: true });
  const munt = text(report.munt);
  const lines: string[][] = [HEADER];

  const appendSection = (label: string, section: RecupelSectie) => {
    for (const row of section.regels) {
      lines.push([
        label,
        text(row.categorie),
        text(row.categorieOmschrijving),
        text(row.artnr),
        text(row.omschrijving),
        row.creditnota ? "Creditnota" : "Factuur",
        numeric(row.facnr),
        text(row.datum),
        text(row.land),
        row.klnr === null ? "" : numeric(row.klnr),
        text(row.naam),
        munt,
        numeric(row.aantal),
        numeric(row.recupel),
      ]);
    }
    for (const cat of section.categorieen) {
      lines.push([
        `Subtotaal ${label}`,
        text(cat.categorie),
        text(cat.omschrijving),
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        munt,
        numeric(cat.aantal),
        numeric(cat.recupel),
      ]);
    }
    lines.push([
      `Totaal ${label}`,
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      munt,
      numeric(section.totaal.aantal),
      numeric(section.totaal.recupel),
    ]);
  };

  appendSection("Te storten", report.storten);
  appendSection("Terug te vorderen", report.vorderen);
  lines.push([
    "Netto te storten (storten - vorderen)",
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    munt,
    "",
    numeric(report.nettoTeStorten),
  ]);

  return CSV_BOM + lines.map((line) => line.join(CSV_DELIMITER)).join("\r\n");
}

export function downloadRecupelAangifteCsv(report: RecupelAangifteResponse, filename: string) {
  const url = URL.createObjectURL(
    new Blob([buildRecupelAangifteCsv(report)], { type: "text/csv;charset=utf-8" }),
  );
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
