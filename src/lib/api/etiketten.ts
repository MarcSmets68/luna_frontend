import { pathSegment, request } from "./http";

export type ArtikelEtiket = {
  artnr: string;
  nummer: number | null;
  levnr: number | null;
  xRef: string | null;
  omschrijving: string | null;
  magazijn: string | null;
  dozen: number | null;
  pickingKode: string | null;
  pickingKleur: string | null;
  barcodeType: string | null;
  prijsType: number | null;
  recupelIncl: number | null;
  totaalIncl: number | null;
};

export type BestelregelEtiket = {
  ordnr: number;
  lijnnr: number;
  bonnr: number | null;
  groep: number | null;
  klantnaam: string | null;
  leverancier: string | null;
  referentie: string | null;
  subreferentie: string | null;
  locatie: string | null;
};

export function getArtikelEtiket(artnr: string) {
  return request<ArtikelEtiket>("GET", `/artikel?mode=etiket&artnr=${encodeURIComponent(artnr)}`);
}

export function getBestelregelEtiket(ordnr: number, lijnnr: number) {
  return request<BestelregelEtiket>("GET", `/bestelorder/${pathSegment(ordnr)}/lijn/${pathSegment(lijnnr)}/etiket`);
}
