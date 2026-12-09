import type { LijstArtikel, Telregel } from "@/lib/api/inventaris";

export function leesAantal(value: string) {
  const normalized = value.trim().replace(",", ".");
  if (!/^\d+(?:\.\d{1,3})?$/.test(normalized) || Number(normalized) > 999_999_999) {
    throw new Error("Geef een aantal vanaf nul met maximaal drie decimalen.");
  }
  return Number(normalized);
}

export function leesScannerbestand(raw: string): Telregel[] {
  const rows = raw.replace(/^\uFEFF/, "").split(/\r\n|\n|\r/).filter((line) => line.trim());
  if (!rows.length || rows.length > 500) throw new Error("Gebruik een bestand met 1 tot 500 regels.");
  return rows.map((line, index) => {
    const [code, quantity, ...extra] = line.split(";");
    const scan = code.trim().replace(/^"([^"]*)"$/, "$1");
    if (!scan || scan.length > 100 || scan.toUpperCase() === "DELETE" || quantity === undefined || extra.length) {
      throw new Error(`Regel ${index + 1}: verwacht scan;aantal, geen DELETE-markering.`);
    }
    try {
      return { scan, aantal: leesAantal(quantity.trim().replace(/^"([^"]*)"$/, "$1")) };
    } catch {
      throw new Error(`Regel ${index + 1}: ongeldig aantal.`);
    }
  });
}

export function voorraadwaarden(items: LijstArtikel[]) {
  const currencies = new Map<string, number>();
  for (const row of items) {
    if (row.lijstWaarde === null) continue;
    currencies.set(row.munt, (currencies.get(row.munt) ?? 0) + row.lijstWaarde);
  }
  return [...currencies.entries()];
}
