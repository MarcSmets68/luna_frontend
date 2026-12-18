import { ApiError } from "@/lib/api/http";
import { getInventarisLijst, getStocklijst, type StocklijstArtikel } from "@/lib/api/inventaris";
import { CSV_BOM, CSV_DELIMITER, escapeCsvField } from "@/lib/export/csv";

const HEADERS = ["Artikelnr", "Omschrijving", "Groep", "Magazijn", "Totale voorraad", "Telstock", "Picking", "Kleur", "Externe stock", "Winkel"];

function csvNumber(value: number | null | undefined): string {
  return value == null ? "" : escapeCsvField(String(value).replace(".", ","), { numeric: true });
}

function csvRow({
  artnr, omschrijving, groep, magazijn, lijstAantal, telstock, pickingkode, pickingkleur, extern, winkel,
}: StocklijstArtikel): string | undefined {
  if (lijstAantal === null || !Number.isFinite(lijstAantal) || lijstAantal <= 0) return;
  return [
    ...[artnr, omschrijving, groep, magazijn].map((value) => escapeCsvField(value ?? "")),
    csvNumber(lijstAantal),
    csvNumber(telstock),
    escapeCsvField(pickingkode ?? ""),
    escapeCsvField(pickingkleur ?? ""),
    csvNumber(extern),
    csvNumber(winkel),
  ].join(CSV_DELIMITER);
}

export async function laadStocklijstCsv(onProgress: (loaded: number) => void): Promise<{ csv: string; rowCount: number }> {
  const lines = [HEADERS.join(CSV_DELIMITER)];
  let stocklijst;
  try {
    stocklijst = await getStocklijst();
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 404) throw error;
    await laadStocklijstPerPagina(lines, onProgress);
    return { csv: CSV_BOM + lines.join("\r\n"), rowCount: lines.length - 1 };
  }

  const items = stocklijst?.items;
  if (!Array.isArray(items) || items.some((item) =>
    !item || typeof item.artnr !== "string" ||
    [item.omschrijving, item.groep, item.magazijn].some((value) => value !== null && typeof value !== "string") ||
    (item.lijstAantal !== null && !Number.isFinite(item.lijstAantal)) ||
    [item.pickingkode, item.pickingkleur].some((value) => value != null && typeof value !== "string") ||
    [item.telstock, item.extern, item.winkel].some((value) => value != null && !Number.isFinite(value))
  )) {
    throw new Error("De stocklijst kon niet volledig worden geladen.");
  }
  voegRegelsToe(lines, items);
  return { csv: CSV_BOM + lines.join("\r\n"), rowCount: lines.length - 1 };
}

function voegRegelsToe(lines: string[], items: StocklijstArtikel[]) {
  for (const item of items) {
    const row = csvRow(item);
    if (row !== undefined) lines.push(row);
  }
}

async function laadStocklijstPerPagina(lines: string[], onProgress: (loaded: number) => void) {
  const cursors = new Set<string>();
  let loaded = 0;
  let after: string | undefined;

  while (true) {
    const { items, nextAfter } = await getInventarisLijst({ mode: "stock", groep: "", prefix: "", after });
    voegRegelsToe(lines, items);
    loaded += items.length;
    onProgress(loaded);
    if (nextAfter === "") return;
    if (typeof nextAfter !== "string" || cursors.has(nextAfter)) {
      throw new Error("De stocklijst kon niet volledig worden geladen.");
    }
    cursors.add(nextAfter);
    after = nextAfter;
  }
}
