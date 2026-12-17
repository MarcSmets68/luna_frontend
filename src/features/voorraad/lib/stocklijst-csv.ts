import { getInventarisLijst, type LijstArtikel } from "@/lib/api/inventaris";
import { CSV_BOM, CSV_DELIMITER, escapeCsvField } from "@/lib/export/csv";

const HEADERS = ["Artikelnr", "Omschrijving", "Groep", "Magazijn", "Totale voorraad"];

function csvRow({ artnr, omschrijving, groep, magazijn, lijstAantal }: LijstArtikel): string | undefined {
  if (lijstAantal === null || !Number.isFinite(lijstAantal) || lijstAantal <= 0) return;
  return [
    ...[artnr, omschrijving, groep, magazijn].map((value) => escapeCsvField(value ?? "")),
    escapeCsvField(String(lijstAantal).replace(".", ","), { numeric: true }),
  ].join(CSV_DELIMITER);
}

export async function laadStocklijstCsv(onProgress: (loaded: number) => void): Promise<string> {
  const lines = [HEADERS.join(CSV_DELIMITER)];
  const cursors = new Set<string>();
  let loaded = 0;
  let after: string | undefined;

  while (true) {
    const { items, nextAfter } = await getInventarisLijst({ mode: "stock", groep: "", prefix: "", after });
    for (const item of items) {
      const row = csvRow(item);
      if (row !== undefined) lines.push(row);
    }
    loaded += items.length;
    onProgress(loaded);
    if (nextAfter === "") return CSV_BOM + lines.join("\r\n");
    if (typeof nextAfter !== "string" || cursors.has(nextAfter)) {
      throw new Error("De stocklijst kon niet volledig worden geladen.");
    }
    cursors.add(nextAfter);
    after = nextAfter;
  }
}
