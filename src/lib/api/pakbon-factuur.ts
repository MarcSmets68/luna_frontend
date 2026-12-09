import { pathSegment, request } from "./http";

export type PakbonFactuurConfig = { writesEnabled: boolean; proformaEnabled: boolean };
export type PakbonFactuurRegel = {
  lijnnr: number;
  artnr: string;
  omschrijving: string;
  bonnr: number;
  blijnnr: number;
  groepnr: number;
  restant: number;
  maximum: number;
  structuur: boolean;
  prijs: number;
  korting: number;
};
export type PakbonFactuurBron = {
  paknr: number;
  datum: string | null;
  stempel: string;
  munt: string;
  btwRegime: number;
  vperiode: string;
  vrtgw: string;
  project: string;
  referte: string;
  opmerking: string;
  leverNaam: string;
  leverAdres: string;
  leverPostnr: string;
  leverStad: string;
  regels: PakbonFactuurRegel[];
};
export type ProformaBron = { facnr: number; datum: string | null; referte: string; totaal: number; munt: string };
export type FactuurBronSelectie = { paknr: number; lijnnr: number; restant: number; aantal: number };
export type Aflevernota = {
  nummer: number;
  datum: string;
  naam: string;
  naam1: string;
  adres: string;
  postnr: string;
  stad: string;
};
export type PakbonFactuurResultaat = {
  facnr: number;
  stempel: string;
  proforma: boolean;
  leveringnr?: number;
  aflevernota?: Aflevernota;
};
export type PakbonFactuurStand = {
  pakbonFactuur: boolean;
  writesEnabled: boolean;
  aflevernotaBeschikbaar: boolean;
  saldo: number | null;
};
export type FactuurAfdrukRegel = {
  lijnnr: number;
  artnr: string;
  omschrijving: string;
  aantal: number;
  bedrag: number;
  verkoopprijs: number;
  korting: number;
  btwKode: string;
  paknr: number;
  bonnr: number;
  blijnnr?: number;
  subtotaal: boolean;
  kolomtitel: boolean;
  infolijn: boolean;
};
export type PakbonFactuurActie = "verwerken" | "betalen" | "aflevernota" | "annuleer-betaling" | "annuleer-verwerking" | "verwijderen";

const base = "/factuur/pakbon";
const detail = (facnr: number) => `/factuur/${pathSegment(facnr)}/pakbon`;

export function getPakbonFactuurConfig() {
  return request<PakbonFactuurConfig>("GET", `${base}/config`);
}

export function getPakbonFactuurBronnen(klnr: number) {
  return request<{ items: PakbonFactuurBron[] }>("GET", `${base}/bronnen?klnr=${pathSegment(klnr)}`);
}

export function getPakbonProformas(klnr: number) {
  return request<{ items: ProformaBron[] }>("GET", `${base}/proformas?klnr=${pathSegment(klnr)}`);
}

export function maakPakbonFactuur(
  body: { klnr: number; regels: FactuurBronSelectie[]; referte: string; zonderRegelreferte: boolean; verwerken: boolean },
  proforma = false,
) {
  return request<PakbonFactuurResultaat>("POST", `${base}/${proforma ? "proformas" : "factuur"}`, { body });
}

export function converteerPakbonProforma(proformanr: number) {
  return request<PakbonFactuurResultaat>("POST", `${base}/converteer`, { body: { proformanr } });
}

export function getPakbonFactuurStand(facnr: number) {
  return request<PakbonFactuurStand>("GET", `${detail(facnr)}/stand`);
}

export function getFactuurAfdrukRegels(facnr: number) {
  return request<{ items: FactuurAfdrukRegel[] }>("GET", `/factuur/${pathSegment(facnr)}/lijn`);
}

export function voerPakbonFactuurActieUit(facnr: number, actie: PakbonFactuurActie, body: unknown = {}) {
  return request<PakbonFactuurResultaat>("POST", `${detail(facnr)}/${pathSegment(actie)}`, { body });
}
