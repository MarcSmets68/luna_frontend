import type {
  KantoorplanningInkoopItem,
  KantoorplanningKlantorderItem,
  KantoorplanningLeveringItem,
  KantoorplanningOverzicht,
  KantoorplanningPlaatsingItem,
  KantoorplanningProductieItem,
  LakproductieItem,
  PlanningQueueItem,
} from "@/lib/api-client";

export type Afdeling =
  | "led-montage"
  | "lak"
  | "klantorder"
  | "inkoop"
  | "productie"
  | "levering"
  | "plaatsing";

export const AFDELING_ORDER: Afdeling[] = [
  "led-montage",
  "lak",
  "klantorder",
  "inkoop",
  "productie",
  "levering",
  "plaatsing",
];

export const AFDELING_LABELS: Record<Afdeling, string> = {
  "led-montage": "LED-montage",
  lak: "Lak",
  klantorder: "Klantorders",
  inkoop: "Inkoop",
  productie: "Productie",
  levering: "Leveringen",
  plaatsing: "Plaatsingen",
};

export const DATUM_SOORT_LABELS: Record<string, string> = {
  leverdatum: "Bel. leverdatum",
  "gewenste-deadline": "Gewenste deadline",
  "inkoop-leverdatum": "Inkoop leverdatum",
  "productie-leverdatum": "Productie leverdatum",
  "lak-deadline": "Lak deadline",
  "verzending-datum": "Verzenddatum",
  "pakbon-datum": "Pakbondatum",
  "afleveringsnota-datum": "Afleverdatum",
  plaatsingsdatum: "Plaatsingsdatum",
  "plaatsing-dossierdatum": "Dossierdatum",
  "te-plaatsen-bondatum": "Bondatum (te plaatsen)",
};

export type PlanningLabel = {
  text: string;
  tone?: "default" | "warning" | "muted";
};

export type PlanningEntry = {
  key: string;
  afdeling: Afdeling;
  bonnr: number | null;
  groepnr: number | null;
  klant: string;
  artnr: string;
  omschrijving: string;
  aantal: number | null;
  /** "YYYY-MM-DD" or null. Always paired with datumSoort so date kinds never merge. */
  datum: string | null;
  datumSoort?: string | null;
  /** Direct link target (order, purchase, delivery or placement). */
  href?: string | null;
  referentieLabel?: string | null;
  /** Optional second link (e.g. linked customer order on an overdue purchase line). */
  secondaryLink?: { label: string; href: string } | null;
  /** Read-only condition labels (drawing approval, overdue purchase, lacquer impact, etc.). */
  labels?: PlanningLabel[];
  /** Lak only: kleur/behandeling and status. */
  kleur: string | null;
  status: string | null;
};

export type PlanningWeekGroup = {
  key: string;
  label: string;
  /** "dd/mm - dd/mm" for real weeks, null for overdue/no-date groups. */
  range: string | null;
  tone: "overdue" | "current" | "normal" | "none";
  entries: PlanningEntry[];
};

export function datumSoortLabel(datumSoort: string | null | undefined): string | null {
  if (!datumSoort) return null;
  return DATUM_SOORT_LABELS[datumSoort] ?? datumSoort;
}

/** Parses "YYYY-MM-DD" as a LOCAL date (new Date(iso) would be UTC -> off-by-one). */
function parseLocalDate(iso: string): Date {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function startOfIsoWeek(date: Date): Date {
  const day = startOfDay(date);
  const offset = (day.getDay() + 6) % 7;
  return new Date(day.getFullYear(), day.getMonth(), day.getDate() - offset);
}

export function isoWeekNumber(date: Date): number {
  const thursday = startOfIsoWeek(date);
  thursday.setDate(thursday.getDate() + 3);
  const firstThursday = new Date(thursday.getFullYear(), 0, 4);
  const firstWeekStart = startOfIsoWeek(firstThursday);
  return 1 + Math.round((thursday.getTime() - firstWeekStart.getTime()) / (7 * 86_400_000));
}

function toIso(date: Date): string {
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${m}-${d}`;
}

function formatDayMonth(date: Date): string {
  return `${String(date.getDate()).padStart(2, "0")}/${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export function fromLedMontage(items: PlanningQueueItem[]): PlanningEntry[] {
  return items.map((item) => ({
    key: `led-montage|${item.bonnr}|${item.groepnr}|${item.lijnnr}`,
    afdeling: "led-montage",
    bonnr: item.bonnr,
    groepnr: item.groepnr,
    klant: item.klant,
    artnr: item.artnr.trim(),
    omschrijving: item.omschrijving.trim(),
    aantal: item.aantal,
    datum: item.levDatum,
    datumSoort: "leverdatum",
    href: `/orders/${item.bonnr}`,
    referentieLabel: item.groepnr ? `${item.bonnr} / ${item.groepnr}` : `${item.bonnr}`,
    kleur: null,
    status: null,
  }));
}

/** Only order-bound lak lines (min-max-voorraad rows have no bon/deadline). */
export function fromLak(items: LakproductieItem[]): PlanningEntry[] {
  return items
    .filter((item) => item.bron !== "min-max-voorraad" && item.bonnr !== null)
    .map((item) => ({
      key: ["lak", item.bron, item.bonnr, item.lijnnr ?? "", item.prodLijnnr ?? "", item.artnr].join("|"),
      afdeling: "lak",
      bonnr: item.bonnr as number,
      groepnr: item.groepnr,
      klant: item.klant ?? "",
      artnr: item.artnr.trim(),
      omschrijving: item.omschrijving.trim(),
      aantal: item.aantal,
      datum: item.deadline,
      datumSoort: "lak-deadline",
      href: `/orders/${item.bonnr}`,
      referentieLabel: item.groepnr ? `${item.bonnr} / ${item.groepnr}` : `${item.bonnr}`,
      kleur: item.groepeerKleur || item.behandeling || null,
      status: item.status,
    }));
}

function mapKlantorder(item: KantoorplanningKlantorderItem): PlanningEntry {
  const labels: PlanningLabel[] = [];
  if (item.tekeningStatus) {
    labels.push({
      text: item.tekeningStatus,
      tone: item.tekeningAkkoord ? "default" : "warning",
    });
  }
  if (item.overtijdInkoopRegels > 0) {
    labels.push({
      text: `${item.overtijdInkoopRegels} inkoop te laat`,
      tone: "warning",
    });
  }
  return {
    key: `klantorder|${item.bonnr}|${item.groepnr ?? ""}|${item.datumSoort}`,
    afdeling: "klantorder",
    bonnr: item.bonnr,
    groepnr: item.groepnr,
    klant: item.klant,
    artnr: item.referentie || `Bon ${item.bonnr}`,
    omschrijving:
      item.datumSoort === "gewenste-deadline" && item.levDatum
        ? `Beloofde leverdatum: ${item.levDatum}`
        : item.gewensteDeadline && item.gewensteDeadline !== item.datum
          ? `Gewenste deadline: ${item.gewensteDeadline}`
          : "",
    aantal: null,
    datum: item.datum,
    datumSoort: item.datumSoort,
    href: `/orders/${item.bonnr}`,
    referentieLabel: item.groepnr ? `Bon ${item.bonnr} / ${item.groepnr}` : `Bon ${item.bonnr}`,
    labels,
    kleur: null,
    status: null,
  };
}

function mapInkoop(item: KantoorplanningInkoopItem): PlanningEntry {
  const labels: PlanningLabel[] = [];
  if (item.overtijd) {
    labels.push({ text: "Te laat", tone: "warning" });
  }
  if (item.overschrijdtProject) {
    labels.push({ text: "Impact op order", tone: "warning" });
  }
  if (item.lakImpact) {
    labels.push({
      text: item.lakBehandeling ? `Impact op lak (${item.lakBehandeling})` : "Impact op lak",
      tone: "warning",
    });
  }
  if (item.ambigueKoppeling) {
    labels.push({ text: "Ambigue koppeling", tone: "muted" });
  }
  return {
    key: `inkoop|${item.ordnr}|${item.lijnnr}`,
    afdeling: "inkoop",
    bonnr: item.bonnr,
    groepnr: null,
    klant: item.leverancier || item.klant,
    artnr: item.artnr,
    omschrijving: item.klant ? `${item.omschrijving} · Klant: ${item.klant}` : item.omschrijving,
    aantal: item.teLeveren ?? null,
    datum: item.datum,
    datumSoort: item.datumSoort,
    href: `/bestellingen/${item.ordnr}`,
    referentieLabel: `Best. ${item.ordnr}/${item.lijnnr}`,
    secondaryLink: item.bonnr ? { label: `Bon ${item.bonnr}`, href: `/orders/${item.bonnr}` } : null,
    labels,
    kleur: null,
    status: null,
  };
}

function mapProductie(item: KantoorplanningProductieItem): PlanningEntry {
  const labels: PlanningLabel[] = [];
  if (item.voorbewerking) {
    labels.push({ text: "Voorbewerking", tone: "muted" });
  }
  if (item.lockId) {
    labels.push({ text: `Lock: ${item.lockId}`, tone: "warning" });
  }
  return {
    key: `productie|${item.bonnr}|${item.lijnnr}`,
    afdeling: "productie",
    bonnr: item.bonnr,
    groepnr: item.groepnr ?? null,
    klant: item.klant,
    artnr: item.artnr,
    omschrijving: item.omschrijving,
    aantal: item.teLeveren ?? null,
    datum: item.datum,
    datumSoort: item.datumSoort,
    href: `/orders/${item.bonnr}`,
    referentieLabel: `Bon ${item.bonnr}/${item.lijnnr}`,
    labels,
    kleur: null,
    status: null,
  };
}

function mapLevering(item: KantoorplanningLeveringItem): PlanningEntry {
  const labels: PlanningLabel[] = [];
  labels.push({
    text: item.subBron === "pakbon" ? "Pakbon" : "Afleveringsnota",
    tone: "muted",
  });
  if (item.validatie) labels.push({ text: "Gevalideerd", tone: "default" });
  if (item.afgehaald) labels.push({ text: "Afgehaald", tone: "default" });
  if (item.compleet) labels.push({ text: "Compleet", tone: "muted" });

  const href =
    item.subBron === "pakbon" && item.paknr
      ? `/pakbonnen/${item.paknr}`
      : item.bonnr
        ? `/orders/${item.bonnr}`
        : null;
  const referentieLabel =
    item.subBron === "pakbon" && item.paknr
      ? `Pakbon ${item.paknr}`
      : item.leveringNr
        ? `Lev. ${item.leveringNr}`
        : item.bonnr
          ? `Bon ${item.bonnr}`
          : "Levering";

  return {
    key: `levering|${item.subBron}|${item.paknr ?? item.leveringNr ?? item.bonnr ?? ""}`,
    afdeling: "levering",
    bonnr: item.bonnr,
    groepnr: null,
    klant: item.klant,
    artnr: item.referentie || referentieLabel,
    omschrijving: item.stempel ? `Stempel: ${item.stempel}` : "",
    aantal: null,
    datum: item.datum,
    datumSoort: item.datumSoort,
    href,
    referentieLabel,
    secondaryLink:
      item.subBron === "pakbon" && item.bonnr
        ? { label: `Bon ${item.bonnr}`, href: `/orders/${item.bonnr}` }
        : null,
    labels,
    kleur: null,
    status: null,
  };
}

function mapPlaatsing(item: KantoorplanningPlaatsingItem): PlanningEntry {
  const labels: PlanningLabel[] = [];
  if (item.subBron === "te-plaatsen") {
    labels.push({ text: "Te plaatsen", tone: "warning" });
  } else {
    labels.push({
      text: item.afgesloten ? "Afgesloten" : "Open dossier",
      tone: item.afgesloten ? "muted" : "default",
    });
  }
  const href =
    item.subBron === "dossier" && item.planr
      ? `/plaatsingen/${item.planr}`
      : item.bonnr
        ? `/orders/${item.bonnr}`
        : null;
  const referentieLabel =
    item.subBron === "dossier" && item.planr
      ? `Plaatsing ${item.planr}`
      : item.bonnr
        ? `Bon ${item.bonnr}`
        : "Plaatsing";

  return {
    key: `plaatsing|${item.subBron}|${item.planr ?? item.bonnr ?? ""}`,
    afdeling: "plaatsing",
    bonnr: item.bonnr,
    groepnr: null,
    klant: item.klant,
    artnr: item.referentie || referentieLabel,
    omschrijving: item.plaatsingswijze ?? "",
    aantal: null,
    datum: item.datum,
    datumSoort: item.datumSoort,
    href,
    referentieLabel,
    secondaryLink:
      item.subBron === "dossier" && item.bonnr
        ? { label: `Bon ${item.bonnr}`, href: `/orders/${item.bonnr}` }
        : null,
    labels,
    kleur: null,
    status: null,
  };
}

export function fromKantoorplanning(data: KantoorplanningOverzicht): PlanningEntry[] {
  return [
    ...data.klantorders.map(mapKlantorder),
    ...data.inkoop.map(mapInkoop),
    ...data.productie.map(mapProductie),
    ...data.leveringen.map(mapLevering),
    ...data.plaatsingen.map(mapPlaatsing),
  ];
}

function compareEntries(a: PlanningEntry, b: PlanningEntry): number {
  if (a.datum !== b.datum) {
    if (a.datum === null) return 1;
    if (b.datum === null) return -1;
    return a.datum < b.datum ? -1 : 1;
  }
  const aBon = a.bonnr ?? Number.MAX_SAFE_INTEGER;
  const bBon = b.bonnr ?? Number.MAX_SAFE_INTEGER;
  if (aBon !== bBon) return aBon - bBon;
  if (a.afdeling !== b.afdeling) return a.afdeling < b.afdeling ? -1 : 1;
  return a.key < b.key ? -1 : a.key > b.key ? 1 : 0;
}

/**
 * Groups entries per ISO week (Monday start). Everything before today is
 * one "Achterstallig" group (first), undated entries are last.
 */
export function groupByWeek(entries: PlanningEntry[], today: Date): PlanningWeekGroup[] {
  const todayIso = toIso(startOfDay(today));
  const currentWeekStart = startOfIsoWeek(today).getTime();
  const nextWeekStart = currentWeekStart + 7 * 86_400_000;

  const overdue: PlanningEntry[] = [];
  const noDate: PlanningEntry[] = [];
  const weeks = new Map<string, PlanningWeekGroup>();

  for (const entry of [...entries].sort(compareEntries)) {
    if (entry.datum === null) {
      noDate.push(entry);
      continue;
    }
    if (entry.datum < todayIso) {
      overdue.push(entry);
      continue;
    }

    const weekStart = startOfIsoWeek(parseLocalDate(entry.datum));
    const key = toIso(weekStart);
    let group = weeks.get(key);
    if (!group) {
      const weekEnd = new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + 6);
      const weekNr = isoWeekNumber(weekStart);
      const time = weekStart.getTime();
      const label =
        time === currentWeekStart
          ? `Deze week (week ${weekNr})`
          : time === nextWeekStart
            ? `Volgende week (week ${weekNr})`
            : `Week ${weekNr}`;
      group = {
        key,
        label,
        range: `${formatDayMonth(weekStart)} - ${formatDayMonth(weekEnd)}`,
        tone: time === currentWeekStart ? "current" : "normal",
        entries: [],
      };
      weeks.set(key, group);
    }
    group.entries.push(entry);
  }

  const groups: PlanningWeekGroup[] = [];
  if (overdue.length > 0) {
    groups.push({ key: "overdue", label: "Achterstallig", range: null, tone: "overdue", entries: overdue });
  }
  groups.push(...weeks.values());
  if (noDate.length > 0) {
    groups.push({ key: "no-date", label: "Geen datum", range: null, tone: "none", entries: noDate });
  }
  return groups;
}
