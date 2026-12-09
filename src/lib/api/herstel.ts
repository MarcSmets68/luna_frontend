import { pathSegment, request } from "./http";

export type HerstelConfig = {
  writesEnabled: boolean;
  capabilities: {
    herstelRapportWrite: boolean;
    herstelRapportStockWrite: boolean;
    herstelBonWrite: boolean;
    herstelRmaWrite: boolean;
  };
};

export type HerstelPage<T> = { items: T[]; limit: number; offset: number; hasMore: boolean };
export type HerstelStatus = {
  stempel: string;
  controletijd: number;
  swVast: boolean;
  swMagazijn: boolean;
  swTerPlaatse: boolean;
  volgnr: number;
};

export type HerstelWerkbon = {
  bonnr: number;
  klnr: number;
  klantNaam: string;
  artnr: string;
  omschr: string;
  probleem: string;
  stempel: string | null;
  locatie: string;
  datum: string | null;
  herstelDatum: string | null;
  herstelLocatieDatum: string | null;
  technieker: string;
  prior: boolean;
  garantie: boolean;
  bestek: boolean;
  rapnr: number;
  facnr: number;
  ordnr: number;
};

export type HerstelRapport = {
  rapnr: number;
  datum: string | null;
  stempel: string | null;
  naam: string;
  land: string;
  netFax: string;
  fax: string;
  benaming: string;
  artnr: string;
  omschr: string;
  lot: string;
  levDatum: string;
  verzendnota: string;
  aantal: number | null;
  probleem: string;
  actie: boolean;
  actieOpm: string;
  maatregelen: boolean;
  nummer: number;
  opgesteld: string;
  goedgekeurd: string;
  datumAfsluiting: string | null;
  afsluitOpm: string;
  stock: boolean;
  klassementmap: string;
  klnr: number;
};

export type HerstelRapportVelden = Omit<HerstelRapport, "rapnr" | "stempel" | "datumAfsluiting" | "afsluitOpm">;
export type HerstelRapportAfsluiting = { datumAfsluiting?: string; afsluitOpm?: string };

type LijstParams = { stempel?: string; artnr?: string; klnr?: number; q?: string; limit?: number; offset?: number };
export type HerstelBonnenParams = LijstParams & { locatie?: string; technieker?: string };
export type HerstelRapportenParams = LijstParams & { vanDatum?: string; totDatum?: string };

const base = "/herstel";
const rapporten = `${base}/rapporten`;
const rapport = (rapnr: number) => `${rapporten}/${pathSegment(rapnr)}`;

function withQuery(path: string, values: Record<string, string | number | undefined>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  const query = params.toString();
  return query ? `${path}?${query}` : path;
}

export const getHerstelConfig = () => request<HerstelConfig>("GET", `${base}/config`);
export const getHerstelStatussen = () => request<HerstelPage<HerstelStatus>>("GET", `${base}/statussen`);
export const getHerstelBonnen = (params: HerstelBonnenParams = {}) =>
  request<HerstelPage<HerstelWerkbon>>("GET", withQuery(`${base}/bonnen`, params));
export const getHerstelRapporten = (params: HerstelRapportenParams = {}) =>
  request<HerstelPage<HerstelRapport>>("GET", withQuery(rapporten, params));
export const getHerstelRapport = (rapnr: number) => request<HerstelRapport>("GET", rapport(rapnr));
export const getHerstelRapportPreview = (rapnr: number) =>
  request<HerstelRapport>("GET", `${rapport(rapnr)}/preview`);
export const createHerstelRapport = (body: Partial<HerstelRapportVelden> & { naam: string }) =>
  request<HerstelRapport>("POST", rapporten, { body });
export const updateHerstelRapport = (rapnr: number, body: Partial<HerstelRapportVelden>) =>
  request<HerstelRapport>("PUT", rapport(rapnr), { body });

function rapportActie(rapnr: number, actie: string, body: HerstelRapportAfsluiting = {}) {
  return request<HerstelRapport>("POST", `${rapport(rapnr)}/${actie}`, { body });
}

export const vrijgevenHerstelRapport = (rapnr: number) => rapportActie(rapnr, "vrijgeven");
export const annulerenHerstelRapport = (rapnr: number) => rapportActie(rapnr, "annuleren");
export const sluitenHerstelRapport = (rapnr: number, body: HerstelRapportAfsluiting = {}) =>
  rapportActie(rapnr, "sluiten", body);
export const heropenenHerstelRapport = (rapnr: number) => rapportActie(rapnr, "heropenen");
export const deleteHerstelRapport = (rapnr: number) => request<void>("DELETE", rapport(rapnr));
