import { request } from "./http";

export type Kortingstype = "K1" | "K2" | "K3" | "K4" | "K5";

export type PrijsContext = {
  document: "offerte" | "bon";
  klnr?: number;
  typeKorting?: Kortingstype;
  korting?: number;
  kortBedrag?: number;
  soort?: string;
  btwReg?: number;
  kortKont?: number;
  kortingsregel?: boolean;
  munt?: string;
};

export type Prijsregel = {
  artnr: string;
  aantal: number;
  vprijs: number;
  aprijs?: number;
  korting: number;
  btwKode: string;
  meerMin?: number;
  recupel?: number;
  totaalRecupel?: number;
  bedrag?: number;
  vastBedrag?: boolean;
  herprijs?: boolean;
  groep?: boolean;
  groepLid?: boolean;
  groepnr?: number;
  subtotaal?: boolean;
  handmatigeKorting?: boolean;
  kolomtitel?: boolean;
  infolijn?: boolean;
  titel?: boolean;
  variante?: boolean;
  prijsInclusiefBtw?: boolean;
};

export type Prijsresultaat = {
  regels: (Required<Pick<Prijsregel, "vprijs" | "aprijs" | "korting" | "btwKode" | "bedrag" | "recupel" | "totaalRecupel">> & {
    artnr?: string;
    aantal?: number;
    kortingsregel?: boolean;
    bedragRecupel: number;
  })[];
  btwGroepen: { btwKode: string; percentage: number; basis: number; btwBedrag: number }[];
  netto: number;
  kortingBedrag: number;
  recupel: number;
  btw: number;
  inclBtw: number;
  kvk: number;
  aankoop: number;
  marge: number | null;
  margeKleur: 0 | 9 | 12;
  besteldInBasismunt?: number;
};

export function berekenFormulier(context: PrijsContext, regels: Prijsregel[]) {
  return request<Prijsresultaat>("POST", "/pricing/formulier", { body: { ...context, regels } });
}
