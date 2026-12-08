import { request, pathSegment } from "./http";

/** PlaatsingBE read-only contract; project is a legacy text code, not an ID. */
export type PlaatsingItem = {
  planr: number;
  datum: string | null;
  klnr: number;
  klantNaam: string;
  vrtgw: string;
  vrtgwNaam: string;
  project: string | null;
  bonnr: number | null;
  factuur: boolean | null;
  datumAfsluiting: string | null;

  /** Factuuradres - snapshot fields stored on `plaatsing` itself, land is a live join to `klant`. */
  naam: string;
  naam1: string;
  adres: string;
  postnr: string;
  stad: string;
  land: string;

  /** Plaatsingsadres (site address) - can differ from the factuuradres above. */
  lnaam: string;
  lnaam1: string;
  ladres: string;
  lpostnr: string;
  lstad: string;

  telefoon: string;
  gsm: string;
  gsm2: string;
  email: string;
  email2: string;

  plaatsingswijze: string;
  plaatsingsdatum: string | null;
  prijs: number | null;
  locatie: string;

  swVoorbereiding: boolean | null;
  voorbereiding: string;
  swOpvolging: boolean | null;
  opvolging: string;

  opm: string;
  facturatie: string;

  klassementmap: string;
  werkbonmap: string;
};

export type PlaatsingenResponse = {
  items: PlaatsingItem[];
  page: number;
  pageSize: number;
  hasMore: boolean;
};

/** GET /web/plaatsing; naam matches klant.naam OR the address snapshot. */
export function getPlaatsingen({ page = 1, pageSize = 25, planr, naam, klnr }: {
  page?: number;
  pageSize?: number;
  planr?: string;
  naam?: string;
  klnr?: number;
} = {}): Promise<PlaatsingenResponse> {
  const query = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
  if (planr) query.set("planr", planr);
  if (naam) query.set("naam", naam);
  if (klnr) query.set("klnr", String(klnr));
  return request("GET", `/plaatsing?${query}`);
}

/** Only a genuine 404 is missing; auth/network/server errors propagate. */
export function getPlaatsing(planr: number): Promise<PlaatsingItem | null> {
  return request("GET", `/plaatsing/${pathSegment(planr)}`, { nullOn404: true });
}
