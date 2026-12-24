import { request } from "./http";

export type OmzetMargeFilters = {
  datumVan: string;
  datumTot: string;
  klnr?: string;
  vrtgw?: string;
  voorzetsel?: string;
  groepen?: string;
  margeOpAankoop?: boolean;
};

export type OmzetMargeBedragen = {
  aantal: string;
  omzet: string;
  kost: string;
  marge: string;
  margePct: string;
};

export type OmzetMargeRegel = OmzetMargeBedragen & {
  facnr: number;
  lijnnr: number;
  datum: string;
  creditnota: boolean;
  klnr: number | null;
  naam: string | null;
  vrtgw: string | null;
  artnr: string;
  omschrijving: string | null;
  groep: string;
};

export type OmzetMargeResponse =
  | { exactTotaal: true; totalen: OmzetMargeBedragen; munt: string; regels: OmzetMargeRegel[]; waarschuwingen: [] }
  | { exactTotaal: false; totalen: null; munt: null; regels: []; waarschuwingen: string[] };

export function getOmzetMarge(filters: OmzetMargeFilters): Promise<OmzetMargeResponse> {
  const query = new URLSearchParams({ datumVan: filters.datumVan, datumTot: filters.datumTot });
  for (const key of ["klnr", "vrtgw", "voorzetsel", "groepen"] as const) {
    const value = filters[key]?.trim();
    if (value) query.set(key, value);
  }
  if (filters.margeOpAankoop) query.set("margeOpAankoop", "true");
  return request<OmzetMargeResponse>("GET", `/rapportage/omzet-marge?${query}`);
}

export type ReservatiesFilters = {
  artnr?: string;
  groep?: string;
  klnr?: string;
  bonnr?: string;
};

type DecimalText = string | null;

export type ReservatieRegel = {
  bonnr: number | null;
  lijnnr: number | null;
  bonDatum: string | null;
  klnr: number | null;
  klantNaam: string | null;
  gereserveerd: DecimalText;
};

export type ReservatieArtikel = {
  artnr: string | null;
  omschrijving: string | null;
  groep: string | null;
  voorraad: DecimalText;
  gereserveerd: DecimalText;
  bonlijnGereserveerd: DecimalText;
  verschil: DecimalText;
  aantalRegels: number;
  regels: ReservatieRegel[];
};

export type ReservatiesResponse = {
  aantalArtikels: number;
  aantalRegels: number;
  totalen: { artikelGereserveerd: DecimalText; bonlijnGereserveerd: DecimalText; verschil: DecimalText };
  artikels: ReservatieArtikel[];
};

export function getReservaties(filters: ReservatiesFilters): Promise<ReservatiesResponse> {
  const query = new URLSearchParams();
  for (const key of ["artnr", "groep", "klnr", "bonnr"] as const) {
    const value = filters[key]?.trim();
    if (value) query.set(key, value);
  }
  return request<ReservatiesResponse>("GET", `/rapportage/reservaties${query.size ? `?${query}` : ""}`);
}

export type InventarisverschillenFilters = {
  artnr?: string;
  groep?: string;
  minPercAantal?: string;
  minPercWaarde?: string;
  alleenVerschillen?: boolean;
};

export type InventarisverschillenTotalen = {
  voorraad: DecimalText;
  geteld: DecimalText;
  verschil: DecimalText;
  waardeVerschil: DecimalText;
};

export type InventarisverschilRegel = InventarisverschillenTotalen & {
  groep: string | null;
  artnr: string | null;
  omschrijving: string | null;
  aprijs: DecimalText;
  percAantal: DecimalText;
  percWaarde: DecimalText;
  tellers: string | null;
};

export type InventarisverschillenResponse = {
  aantalLijnen: number;
  totalen: InventarisverschillenTotalen;
  regels: InventarisverschilRegel[];
};

export function getInventarisverschillen(filters: InventarisverschillenFilters): Promise<InventarisverschillenResponse> {
  const query = new URLSearchParams();
  for (const key of ["artnr", "groep", "minPercAantal", "minPercWaarde"] as const) {
    const value = filters[key]?.trim();
    if (value) query.set(key, value);
  }
  if (filters.alleenVerschillen) query.set("alleenVerschillen", "true");
  return request<InventarisverschillenResponse>("GET", `/rapportage/inventarisverschillen${query.size ? `?${query}` : ""}`);
}

export type RecupelRichting = "alle" | "storten" | "vorderen";

export type RecupelAangifteFilters = {
  datumVan: string;
  datumTot: string;
  richting?: RecupelRichting;
  categorie?: string;
  artnr?: string;
  land?: string;
};

export type RecupelCategorieTotaal = {
  categorie: string;
  omschrijving: string;
  regels: number;
  aantal: string;
  recupel: string;
};

export type RecupelAangifteRegel = {
  richting: "storten" | "vorderen";
  categorie: string;
  categorieOmschrijving: string;
  artnr: string;
  omschrijving: string;
  facnr: number;
  datum: string;
  land: string;
  creditnota: boolean;
  klnr: number | null;
  naam: string | null;
  aantal: string;
  recupel: string;
};

export type RecupelSectie = {
  categorieen: RecupelCategorieTotaal[];
  regels: RecupelAangifteRegel[];
  totaal: {
    regels: number;
    aantal: string;
    recupel: string;
  };
};

export type RecupelAangifteResponse =
  | {
      exactTotaal: true;
      waarschuwingen: string[];
      munt: string;
      storten: RecupelSectie;
      vorderen: RecupelSectie;
      nettoTeStorten: string;
    }
  | {
      exactTotaal: false;
      waarschuwingen: string[];
      munt: null;
      storten: null;
      vorderen: null;
      nettoTeStorten: null;
    };

export function getRecupelAangifte(filters: RecupelAangifteFilters): Promise<RecupelAangifteResponse> {
  const query = new URLSearchParams({ datumVan: filters.datumVan, datumTot: filters.datumTot });
  if (filters.richting && filters.richting !== "alle") query.set("richting", filters.richting);
  for (const key of ["categorie", "artnr", "land"] as const) {
    const value = filters[key]?.trim();
    if (value) query.set(key, value);
  }
  return request<RecupelAangifteResponse>("GET", `/rapportage/recupel-aangifte?${query}`);
}

export type VerkoopFurItem = {
  klnr: number;
  naam: string;
  aantalFurOrders: number;
  totaalAantalStuks: number;
  laatsteBesteldatum: string; // ISO date "YYYY-MM-DD"
};

export type VerkoopFurResponse = {
  items: VerkoopFurItem[];
  periodeVan: string; // ISO date
  periodeTot: string; // ISO date
  generatedAt: string; // ISO datetime
};

/**
 * Rolling-12-months overzicht van dealers met NOMALED.FUR*-orderregels,
 * gesorteerd server-side descending op totaalAantalStuks (Marc-bevestigd,
 * zie docs/architecture/verkoop-fur-ontwerp.md Open flags #3) - geen
 * query-params, geen paginatie (dealer-lijst is klein).
 * Backend: GET /web/rapportage/verkoop-fur (Luna.Web.RapportageHandler +
 * Luna.BusinessLogic.VerkoopFurBE).
 */
export async function getVerkoopFurOverzicht(): Promise<VerkoopFurResponse> {
  return request<VerkoopFurResponse>("GET", "/rapportage/verkoop-fur");
}

export type OmzetPeriode = {
  qtyLos: number | null;
  qtyProductie: number | null;
  aantalOrders: number | null;
  omzetLos: number | null;
  omzetProductie: number | null;
  omzetTotaal: number | null;
  groeiQtyLos: number | null;
  groeiQtyProductie: number | null;
  groeiAantalOrders: number | null;
  groeiOmzetLos: number | null;
  groeiOmzetProductie: number | null;
  groeiOmzetTotaal: number | null;
};

export type OmzetRij = {
  artnr: string;
  /** artikel.omschr-n for exact-match rows; absent/null on older backends and
      for swBegins prefix rows and the Nomacurve spec. */
  omschrijving?: string | null;
  swBegins: boolean;
  eenheid: "m" | "st" | null;
  perioden: OmzetPeriode[];
};

export type OmzetCategorie = {
  categorie: string;
  gemengdeEenheden: boolean;
  rijen: OmzetRij[];
  totalen: OmzetPeriode[];
};

export type OmzetMeters = { ledstripNomatrack: number[]; coverLicht: number[] };

export type OmzetSectie = {
  dealerKlnr: number | null;
  dealerNaam: string | null;
  categorieen: OmzetCategorie[];
  omzet: OmzetPeriode[];
  meters: OmzetMeters;
};

export type OmzetanalyseFilters = {
  datumVan: string | null;
  datumTot: string | null;
  klnr: number | null;
  klantNaam: string | null;
  soort: string | null;
  soortOmschr: string | null;
  perDealer: boolean;
  leegRijen: boolean;
  /** Absent on backends predating the dashboard-gaps branch. */
  inclusiefZonderOmzet?: boolean;
};

export type OmzetanalyseResponse = {
  modus: "JAREN" | "PERIODE";
  filters: OmzetanalyseFilters;
  kolommen: { key: string; label: string }[];
  secties: OmzetSectie[];
  generatedAt: string;
};

export type SoortItem = { kode: string; omschr: string };

export type OmzetanalyseParams = {
  datumVan?: string;
  datumTot?: string;
  klnr?: number;
  soort?: string;
  perDealer?: boolean;
  inclusiefZonderOmzet?: boolean;
};

/**
 * Omzetanalyse dealers (Rapportage). Optional filters are omitted when
 * empty. `leegRijen` is derived: always `false` in per-dealer mode, else
 * `true`. Cached for 5min (`next.revalidate`): the backend query takes
 * ~20s, and the analysis only changes when orders are booked - repeat
 * visits should be instant. The rapportage landing page warms this cache.
 * Backend: GET /web/rapportage/omzetanalyse-dealers.
 */
export async function getOmzetanalyseDealers(
  params: OmzetanalyseParams = {}
): Promise<OmzetanalyseResponse> {
  const { datumVan, datumTot, klnr, soort, perDealer = false, inclusiefZonderOmzet = false } = params;
  const query = new URLSearchParams();
  // Backwards compatibility: the backend query parser only treats "&" as a
  // separator when followed by a KNOWN param name (QueryParamHelper anchors).
  // Backends predating inclusiefZonderOmzet would otherwise glue it onto the
  // previous value and return 400 - as the FIRST param it is simply ignored.
  if (inclusiefZonderOmzet) query.set("inclusiefZonderOmzet", "true");
  if (datumVan) query.set("datumVan", datumVan);
  if (datumTot) query.set("datumTot", datumTot);
  if (klnr !== undefined) query.set("klnr", String(klnr));
  if (soort) query.set("soort", soort);
  if (perDealer) query.set("perDealer", "true");
  query.set("leegRijen", String(!perDealer));
  const path = `/rapportage/omzetanalyse-dealers?${query.toString()}`;

  return request<OmzetanalyseResponse>("GET", path, { next: { revalidate: 300 } });
}

/** Soort-dropdown items for the Omzetanalyse dealers filter form. */
export async function getOmzetanalyseSoorten(): Promise<{ items: SoortItem[] }> {
  return request<{ items: SoortItem[] }>("GET", "/rapportage/omzetanalyse-dealers/soorten");
}

export type KlantorderLijst = "open" | "levertijden" | "nog-af-te-halen" | "te-factureren";

export type KlantorderFilters = {
  klnr?: string;
  plaatsingWijze?: string;
  voorzetsel?: string;
  datumVan?: string;
  datumTot?: string;
  gevalideerd?: string;
};

export type KlantorderRij = {
  groep: string;
  klnr: number | null;
  naam: string | null;
  bonnr?: number;
  bonnrs?: number[];
  paknr?: number;
  ordnr?: number;
  lijnnr?: number;
  levnr?: number;
  datum?: string | null;
  levDatum?: string | null;
  artnr?: string | null;
  omschrijving?: string | null;
  teLeveren?: number | null;
  prijs?: number | null;
  besteld?: number | null;
  bedrag?: number | null;
  referentie?: string | null;
  opvolging?: boolean | null;
};

export type KlantorderOverzicht = {
  items: KlantorderRij[];
  groepen: { groep: string; totaal: number | null }[];
  aantal: number;
  totaal: number | null;
  hasMore: boolean;
};

export async function getKlantorderOverzicht(
  lijst: KlantorderLijst,
  filters: KlantorderFilters,
  options: { page?: number; alles?: boolean } = {},
): Promise<KlantorderOverzicht> {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value) query.set(key, value);
  }
  if (options.alles) query.set("alles", "true");
  else if (options.page) query.set("page", String(options.page));
  return request<KlantorderOverzicht>("GET", `/rapportage/klantorders/${lijst}?${query}`);
}

export type VervaldagbalansModus =
  | "openstaand-vervallen"
  | "vervallen"
  | "vervallen-op-datum"
  | "30-60"
  | "60-90"
  | "90-plus";

export type VervaldagbalansBucket = "tot30" | "d30_60" | "d60_90" | "d90Plus" | "onbekend";

export type VervaldagbalansItem = {
  klnr: number;
  klantNaam: string;
  telefoon: string;
  facnr: number;
  stempel: string | null;
  type: "FAC" | "CRE";
  factuurDatum: string | null;
  vervalDatum: string | null;
  termijnDagen: number | null;
  dagenVervallen: number | null;
  vervallen: boolean;
  bucket: VervaldagbalansBucket;
  bedrag: number;
  saldo: number;
  munt: string;
  voorschot: boolean;
};

export type VervaldagbalansBucketTotalen = {
  totaal: number;
  tot30: number;
  d30_60: number;
  d60_90: number;
  d90Plus: number;
};

export type VervaldagbalansTotalen = {
  vervallen: VervaldagbalansBucketTotalen;
  openstaand: VervaldagbalansBucketTotalen;
  totaal: VervaldagbalansBucketTotalen;
};

export type VervaldagbalansFilters = {
  modus: VervaldagbalansModus;
  vervalDatum: string | null;
  alleenVoorschot: boolean;
  klnr: number | null;
};

export type VervaldagbalansResponse = {
  peildatum: string;
  generatedAt: string;
  filters: VervaldagbalansFilters;
  exactTotaal: boolean;
  waarschuwingen: string[];
  valutas: string[];
  aantalFacturen: number;
  aantalKlanten: number;
  totalen: VervaldagbalansTotalen;
  items: VervaldagbalansItem[];
};

export type VervaldagbalansParams = {
  modus?: VervaldagbalansModus;
  vervalDatum?: string;
  alleenVoorschot?: boolean;
  klnr?: number;
};

/**
 * Vervaldagbalans (Week 52 actie 52-3, V12 Lijst/LstOpen.w equivalent).
 * Altijd live, read-only, zonder cache (cache: "no-store").
 * Backend: GET /web/rapportage/vervaldagbalans (Luna.Web.RapportageHandler +
 * Luna.BusinessLogic.VervaldagbalansBE).
 */
export async function getVervaldagbalans(
  params: VervaldagbalansParams = {}
): Promise<VervaldagbalansResponse> {
  const query = new URLSearchParams();
  if (params.modus) query.set("modus", params.modus);
  if (params.vervalDatum) query.set("vervalDatum", params.vervalDatum);
  if (params.alleenVoorschot) query.set("alleenVoorschot", "true");
  if (params.klnr !== undefined) query.set("klnr", String(params.klnr));
  const qs = query.toString();
  const path = qs ? `/rapportage/vervaldagbalans?${qs}` : "/rapportage/vervaldagbalans";

  return request<VervaldagbalansResponse>("GET", path);
}

export type KantoorplanningKlantorderItem = {
  bonnr: number;
  groepnr: number | null;
  klnr: number | null;
  klant: string;
  referentie: string;
  stempel: string;
  datum: string | null;
  datumSoort: "leverdatum" | "gewenste-deadline" | string;
  leverdatum: string | null;
  gewensteDatum: string | null;
  tekeningStatus: string | null;
  tekeningAkkoord: boolean;
  tekeningVerstuurd: string | null;
  overtijdInkoopRegels: number;
};

export type KantoorplanningInkoopItem = {
  ordnr: number;
  lijnnr: number;
  levnr: number | null;
  leverancier: string;
  artnr: string;
  omschrijving: string;
  teLeveren: number | null;
  datum: string | null;
  datumSoort: "inkoop-leverdatum" | string;
  gewijzigd: boolean;
  overtijd: boolean;
  bonnr: number | null;
  blijnnr: number | null;
  klant: string;
  projectDatum: string | null;
  overschrijdtProject: boolean;
  ambigueKoppeling: boolean;
  lakImpact: boolean;
  lakBehandeling: string | null;
};

export type KantoorplanningProductieItem = {
  bonnr: number;
  lijnnr: number;
  groepnr: number | null;
  klnr: number | null;
  klant: string;
  artnr: string;
  omschrijving: string;
  teLeveren: number | null;
  datum: string | null;
  datumSoort: "productie-leverdatum" | string;
  stempel: string;
  lockId: string;
  voorbewerking: boolean;
};

export type KantoorplanningLeveringItem = {
  subBron: "pakbon" | "afleveringsnota" | string;
  paknr: number | null;
  leveringNr: number | null;
  bonnr: number | null;
  klnr: number | null;
  klant: string;
  referentie: string;
  datum: string | null;
  datumSoort: "verzending-datum" | "pakbon-datum" | "afleveringsnota-datum" | string;
  stempel: string;
  validatie: boolean;
  afgehaald: boolean;
  afgehaaldDatum: string | null;
  compleet: boolean;
  plaatsingWijze: string | null;
  opm: string;
};

export type KantoorplanningPlaatsingItem = {
  subBron: "dossier" | "te-plaatsen" | string;
  planr: number | null;
  bonnr: number | null;
  klnr: number | null;
  klant: string;
  referentie: string;
  datum: string | null;
  datumSoort: "plaatsingsdatum" | "plaatsing-dossierdatum" | "te-plaatsen-bondatum" | string;
  plaatsingswijze: string | null;
  vrtgw: string;
  medewerker: string;
  afgesloten: boolean;
};

export type KantoorplanningOverzicht = {
  datumVan: string | null;
  datumTot: string | null;
  klantorders: KantoorplanningKlantorderItem[];
  inkoop: KantoorplanningInkoopItem[];
  productie: KantoorplanningProductieItem[];
  leveringen: KantoorplanningLeveringItem[];
  plaatsingen: KantoorplanningPlaatsingItem[];
};

export type KantoorplanningParams = {
  datumVan?: string;
  datumTot?: string;
};

/**
 * Week 3 kantoorplanning (read-only aggregatie uit LunaV12-bronnen).
 * Backend: GET /web/rapportage/kantoorplanning.
 */
export async function getKantoorplanning(
  params: KantoorplanningParams = {}
): Promise<KantoorplanningOverzicht> {
  const query = new URLSearchParams();
  if (params.datumVan) query.set("datumVan", params.datumVan);
  if (params.datumTot) query.set("datumTot", params.datumTot);
  const qs = query.toString();
  const path = qs ? `/rapportage/kantoorplanning?${qs}` : "/rapportage/kantoorplanning";

  return request<KantoorplanningOverzicht>("GET", path);
}
