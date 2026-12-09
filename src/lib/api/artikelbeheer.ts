import { request } from "./http";

const pad = "/artikelbeheer";

export type ArtikelStamvelden = Partial<Record<
  "x-ref" | "merk" | "type" | "omschr-n" | "omschr-f" | "groep" | "magazijn" | "pickingkode" |
  "pickingkleur" | "barcode" | "omschr-off" | "tekst" | "info" | "levnr" | "doos" |
  "minv" | "maxv" | "verpakking" | "nomaverpakking" | "gewicht",
  string | number | null
>>;

export type ArtikelStamdata = {
  artnr: string;
  nummer: number;
  revision: string;
  velden: ArtikelStamvelden;
};

function artikelPad(artnr: string) {
  return `${pad}?artnr=${encodeURIComponent(artnr)}`;
}

export async function isArtikelBeheerEnabled() {
  try {
    const config = await request<{ writesEnabled: boolean }>("GET", `${pad}/config`);
    return config.writesEnabled === true;
  } catch {
    return false;
  }
}

export function getArtikelStamdata(artnr: string) {
  return request<ArtikelStamdata>("GET", artikelPad(artnr), { nullOn404: true });
}

export function maakArtikel(artnr: string, velden: ArtikelStamvelden) {
  return request<ArtikelStamdata>("POST", pad, { body: { artnr, velden } });
}

export function kopieerArtikel(artnr: string, bron: ArtikelStamdata, velden: ArtikelStamvelden) {
  return request<ArtikelStamdata>("POST", `${pad}/kopie`, {
    body: { artnr, bronArtnr: bron.artnr, revision: bron.revision, velden },
  });
}

export function wijzigArtikel(bron: ArtikelStamdata, velden: ArtikelStamvelden) {
  return request<ArtikelStamdata>("PUT", artikelPad(bron.artnr), {
    body: { revision: bron.revision, velden },
  });
}
