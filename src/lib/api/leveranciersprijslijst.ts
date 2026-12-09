import { request } from "./http";

export type PrijslijstConfig = { writesEnabled: boolean; canCommit: boolean };

export type PrijslijstVoorzetsel = {
  levnr: number;
  voorzetsel: string;
  naam: string | null;
  omschrijving: string | null;
};

type VoorzetselsPage = { items: PrijslijstVoorzetsel[]; nextAfter: string };
type VoorzetselsFilter = { levnr?: number; q?: string; after?: string };

export type PrijslijstInvoer = {
  levnr: number;
  voorzetsel: string;
  csv: string;
  regels?: number[];
};

export type PrijslijstVelden = Partial<{
  leveranciersartikel: string;
  "omschr-n": string;
  "omschr-f": string;
  "omschr-e": string;
  "omschr-d": string;
  vprijs: number | null;
  "recup-categorie": string;
  aprijs: number | null;
  barcode: string | null;
  verpakking: number | null;
  url: string;
  recupel: number;
  groep: string;
  "btw-kode": string;
  levnr: number;
  munt: string;
  stock: boolean;
  "vprijs-in": number;
  "vprijs-in-recupel": number;
}>;

export type PrijslijstRegel = {
  regel: number;
  artnr: string;
  geselecteerd: boolean;
  actie: "create" | "update" | "unchanged" | "error";
  bron: PrijslijstVelden;
  voor: PrijslijstVelden;
  na: PrijslijstVelden;
  fout?: string;
  geblokkeerd?: boolean | null;
  uitverkoop?: boolean | null;
  manueel?: boolean | null;
  bestaandLeverancier?: number | null;
  bestaandeMunt?: string | null;
  bestaandNummer?: number | null;
};

export type PrijslijstPreview = {
  previewToken: string;
  items: PrijslijstRegel[];
  fouten: number;
  wijzigingen: number;
  geselecteerd: number;
  maxCommitRegels: number;
  kanBevestigen: boolean;
};

export type PrijslijstBevestiging = PrijslijstInvoer & { previewToken: string };
type PrijslijstResultaat = { verwerkt: number };

const base = "/leveranciersprijslijst";

export const getPrijslijstConfig = () => request<PrijslijstConfig>("GET", `${base}/config`);

export function getPrijslijstVoorzetsels({ levnr, q, after }: VoorzetselsFilter = {}) {
  const query = [
    levnr === undefined ? "" : `levnr=${encodeURIComponent(levnr)}`,
    q ? `q=${encodeURIComponent(q)}` : "",
    after ? `after=${encodeURIComponent(after)}` : "",
  ].filter(Boolean).join("&");
  return request<VoorzetselsPage>("GET", `${base}/voorzetsels${query ? `?${query}` : ""}`);
}

export const previewPrijslijst = (body: PrijslijstInvoer) =>
  request<PrijslijstPreview>("POST", `${base}/preview`, { body });

export const commitPrijslijst = (body: PrijslijstBevestiging) =>
  request<PrijslijstResultaat>("POST", `${base}/commit`, { body });
