import { CSV_BOM, CSV_DELIMITER, escapeCsvField } from "@/lib/export/csv";
import { downloadBlob } from "@/lib/export/download";

export function csvTekst(value: string | null) {
  return escapeCsvField(value ?? "");
}

export function csvGetal(value: string | number | null) {
  return value === null ? "" : escapeCsvField(String(value), { numeric: true });
}

export function voorraadCsv(lines: string[][]) {
  return CSV_BOM + lines.map((line) => line.join(CSV_DELIMITER)).join("\r\n");
}

export function downloadVoorraadCsv(csv: string, filename: string) {
  downloadBlob(new Blob([csv], { type: "text/csv;charset=utf-8" }), filename);
}
