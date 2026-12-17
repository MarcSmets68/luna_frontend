import type { VervaldagbalansItem, VervaldagbalansModus } from "@/lib/api-client";
import { CSV_BOM, CSV_DELIMITER, escapeCsvField } from "@/lib/export/csv";
import { BUCKET_LABELS } from "./vervaldagbalans-utils";

export const VERVALDAGBALANS_CSV_HEADERS = [
  "Klantnr",
  "Klant",
  "Telefoon",
  "Factuurnr",
  "Stempel",
  "Type",
  "Factuurdatum",
  "Vervaldatum",
  "Termijn (d)",
  "Dagen vervallen",
  "Status",
  "Ouderdom",
  "Bedrag",
  "Saldo",
  "Valuta",
  "Voorschot",
];

type CsvCell = { value: string; numeric?: boolean };

function formatRow(cells: CsvCell[]): string {
  return cells
    .map((cell) => escapeCsvField(cell.value, { numeric: cell.numeric }))
    .join(CSV_DELIMITER);
}

export function buildVervaldagbalansCsv(items: VervaldagbalansItem[]): string {
  const headerLine = formatRow(VERVALDAGBALANS_CSV_HEADERS.map((h) => ({ value: h })));
  const dataLines = items.map((item) =>
    formatRow([
      { value: String(item.klnr), numeric: true },
      { value: item.klantNaam },
      { value: item.telefoon },
      { value: String(item.facnr), numeric: true },
      { value: item.stempel ?? "" },
      { value: item.type },
      { value: item.factuurDatum ?? "" },
      { value: item.vervalDatum ?? "" },
      { value: item.termijnDagen !== null ? String(item.termijnDagen) : "", numeric: true },
      { value: item.dagenVervallen !== null ? String(item.dagenVervallen) : "", numeric: true },
      { value: item.vervallen ? "Vervallen" : "Openstaand" },
      { value: BUCKET_LABELS[item.bucket] },
      { value: item.bedrag.toFixed(2), numeric: true },
      { value: item.saldo.toFixed(2), numeric: true },
      { value: item.munt },
      { value: item.voorschot ? "Ja" : "Nee" },
    ])
  );
  return CSV_BOM + [headerLine, ...dataLines].join("\r\n");
}

export function vervaldagbalansCsvFilename(modus: VervaldagbalansModus, peildatum: string): string {
  const safeDate = peildatum || "vandaag";
  return `vervaldagbalans-${modus}-${safeDate}.csv`;
}

export function exportVervaldagbalansCsv(
  items: VervaldagbalansItem[],
  modus: VervaldagbalansModus,
  peildatum: string
): void {
  const csv = buildVervaldagbalansCsv(items);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = vervaldagbalansCsvFilename(modus, peildatum);
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
