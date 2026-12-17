import type { KlantorderFilters, KlantorderLijst, KlantorderOverzicht, KlantorderRij } from "@/lib/api/rapportage";
import { CSV_BOM, CSV_DELIMITER, escapeCsvField } from "@/lib/export/csv";

export const overzichtPad = "/rapportage/klantorders";

export const lijsten = {
  open: { label: "Open klantorders", filters: ["plaatsingWijze", "voorzetsel"] },
  levertijden: { label: "Levertijden", filters: ["plaatsingWijze", "datumTot"] },
  "nog-af-te-halen": { label: "Nog af te halen", filters: ["datumVan", "datumTot"] },
  "te-factureren": { label: "Te factureren", filters: ["datumVan", "datumTot", "gevalideerd"] },
} satisfies Record<KlantorderLijst, { label: string; filters: (keyof KlantorderFilters)[] }>;

type Search = Record<string, string | string[] | undefined>;

export function leesSelectie(search: Search) {
  const lijst = typeof search.lijst === "string" && Object.hasOwn(lijsten, search.lijst)
    ? search.lijst as KlantorderLijst
    : "open";
  const filters: KlantorderFilters = {};
  for (const key of ["klnr", ...lijsten[lijst].filters] as const) {
    const value = search[key];
    if (typeof value === "string" && value.trim()) filters[key] = value.trim();
  }
  const page = typeof search.page === "string" && /^[1-9]\d{0,8}$/.test(search.page)
    ? Number(search.page)
    : 1;
  return { lijst, filters, page };
}

export function overzichtHref(lijst: KlantorderLijst, filters: KlantorderFilters, page = 1) {
  const query = new URLSearchParams({ lijst });
  for (const key of ["klnr", ...lijsten[lijst].filters] as const) {
    const value = filters[key];
    if (value) query.set(key, value);
  }
  if (page > 1) query.set("page", String(page));
  return `${overzichtPad}?${query}`;
}

type Veld = keyof KlantorderRij;
type Kolom = { veld: Veld; label: string; numeric?: boolean };

const klant: Kolom = { veld: "naam", label: "Klant" };
const klantnummer: Kolom = { veld: "klnr", label: "Klantnr.", numeric: true };
const order: Kolom = { veld: "bonnr", label: "Order", numeric: true };
const pakbon: Kolom = { veld: "paknr", label: "Pakbon", numeric: true };
const bestelling: Kolom = { veld: "ordnr", label: "Bestelling", numeric: true };
const datum: Kolom = { veld: "datum", label: "Datum" };
const levertijd: Kolom = { veld: "levDatum", label: "Leverdatum" };
const artikel: Kolom = { veld: "artnr", label: "Artikel" };
const omschrijving: Kolom = { veld: "omschrijving", label: "Omschrijving" };
const teLeveren: Kolom = { veld: "teLeveren", label: "Te leveren", numeric: true };
const prijs: Kolom = { veld: "prijs", label: "Prijs", numeric: true };
const bedrag: Kolom = { veld: "bedrag", label: "Bedrag", numeric: true };
const referentie: Kolom = { veld: "referentie", label: "Referentie" };

export const kolommen: Record<KlantorderLijst, Kolom[]> = {
  open: [klant, order, artikel, omschrijving, teLeveren, levertijd, prijs, bedrag, bestelling, referentie],
  levertijden: [klant, order, artikel, omschrijving, teLeveren, { veld: "besteld", label: "Besteld", numeric: true },
    levertijd, { veld: "levnr", label: "Leverancier", numeric: true }, bestelling, referentie,
    { veld: "opvolging", label: "Opvolging" }],
  "nog-af-te-halen": [klant, pakbon, datum, referentie, { veld: "bonnrs", label: "Orders" }, bedrag],
  "te-factureren": [klant, pakbon, order, datum, artikel, omschrijving, teLeveren, prijs, bedrag],
};

export function maakCsv(lijst: KlantorderLijst, resultaat: KlantorderOverzicht): string {
  const velden = [klantnummer, ...kolommen[lijst]];
  const escape = (value: unknown, numeric = false) =>
    escapeCsvField(value == null ? "" : Array.isArray(value) ? value.join(", ") : String(value), { numeric });
  const lijnen = [
    ["Type", "Groep", ...velden.map(({ label }) => label)].map((s) => escape(s)).join(CSV_DELIMITER),
    ...resultaat.items.map((rij) => [
      "Regel", escape(rij.groep), ...velden.map(({ veld, numeric }) => escape(rij[veld], numeric)),
    ].join(CSV_DELIMITER)),
  ];
  if (lijst !== "levertijden") {
    const totaalRij = (label: string, groep: string, totaal: number | null) =>
      [label, escape(groep), ...velden.map(({ veld }) => veld === "bedrag" ? escape(totaal, true) : "")]
        .join(CSV_DELIMITER);
    for (const groep of resultaat.groepen) lijnen.push(totaalRij("Subtotaal", groep.groep, groep.totaal));
    lijnen.push(totaalRij("Totaal", "", resultaat.totaal));
  }
  return CSV_BOM + lijnen.join("\r\n") + "\r\n";
}
