import type { InkoopLeverancier, InkoopMode } from "@/lib/api/open-inkoop";
import { CSV_BOM, CSV_DELIMITER, escapeCsvField } from "@/lib/export/csv";

export function openInkoopCsv(mode: InkoopMode, leveranciers: InkoopLeverancier[]) {
  const open = mode === "open";
  const lines = [[
    "Soort", "Leveranciersnr.", "Leverancier", "Bestelling", "Regel",
    "Artikelnr.", "Omschrijving", "Besteldatum", "Leverdatum (registratie)", "Te leveren",
    ...(open ? ["Stukprijs", "Bedrag (V12)", "Munt"] : []),
  ].join(CSV_DELIMITER)];
  const cell = (value: string | number | null | undefined) =>
    escapeCsvField(String(value ?? ""), { numeric: typeof value === "number" });

  for (const leverancier of leveranciers) {
    const supplier = [leverancier.levnr, leverancier.naam];
    for (const regel of leverancier.regels) {
      lines.push([
        "Regel", ...supplier, regel.ordnr, regel.lijnnr, regel.artnr,
        regel.omschrijving, regel.besteldatum, regel.leverdatum, regel.teLeveren,
        ...(open ? [regel.prijs, regel.bedrag, regel.munt] : []),
      ].map(cell).join(CSV_DELIMITER));
    }
    if (open) {
      lines.push([
        "Subtotaal", ...supplier, "", "", "", "", "", "", "", "", leverancier.totaal,
        leverancier.gemengdeMunt ? "Gemengde munten (niet omgerekend)" : leverancier.munt,
      ].map(cell).join(CSV_DELIMITER));
    }
  }
  return CSV_BOM + lines.join("\r\n");
}
