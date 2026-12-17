import { request } from "./http";

export type InventarisConfig = {
  writesEnabled: boolean;
  canTellen: boolean;
  canHertellen: boolean;
  canVerwerken: boolean;
  canCorrigeren: boolean;
};

export type InventarisArtikel = {
  artnr: string;
  omschrijving: string;
  groep: string;
  magazijn: string;
  vrij: number | null;
  gereserveerd: number | null;
  winkel: number | null;
  extern: number | null;
  totaalStock: number | null;
  aprijs: number | null;
  munt: string;
  oud: boolean;
  laatsteLijnnr: number;
  version: string;
};

export type Telregel = { aantal: number } & ({ artnr: string } | { scan: string });
export type Telpreview = {
  items: (Pick<InventarisArtikel, "artnr" | "omschrijving" | "version"> &
    { aantal: number; huidig: number | null; nieuw: number | null })[];
  fouten: { regel: number; message: string }[];
};
export type Vergelijking = InventarisArtikel & {
  tellers: { teller: string; aantal: number | null }[];
  geteld: number | null;
  verschil: number | null;
  aantalPerc: number | null;
  waardePerc: number | null;
  review: boolean;
};
export type LijstArtikel = Omit<InventarisArtikel, "version"> & {
  lijstAantal: number | null;
  lijstWaarde: number | null;
};
export type StocklijstArtikel = Pick<LijstArtikel, "artnr" | "omschrijving" | "groep" | "magazijn" | "lijstAantal"> &
  Partial<Pick<LijstArtikel, "extern" | "winkel"> & { telstock: number | null; pickingkode: string | null; pickingkleur: string | null }>;
export type InventarisPage<T> = { items: T[]; nextAfter: string };
type Filters = { groep: string; prefix: string; after?: string };
type Confirmed = Pick<InventarisArtikel, "artnr" | "version">;

const base = "/inventaris";

function query(values: Record<string, string | undefined>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) if (value) params.set(key, value);
  return params.toString();
}

export const getInventarisConfig = () => request<InventarisConfig>("GET", `${base}/config`);
export const getInventarisArtikel = (selector: { artnr: string } | { scan: string }) =>
  request<InventarisArtikel>("GET", `${base}/artikel?${query(selector)}`);
export const getVergelijking = (filters: Filters & { aantalPerc: string; waardePerc: string }) =>
  request<InventarisPage<Vergelijking>>("GET", `${base}/vergelijking?${query(filters)}`);
export const getInventarisLijst = (filters: Filters & { mode: "stock" | "winkel" }) =>
  request<InventarisPage<LijstArtikel>>("GET", `${base}/lijst?${query(filters)}`);
export const getStocklijst = () => request<{ items: StocklijstArtikel[] }>("GET", `${base}/stocklijst`);
export const previewTelling = (teller: string, regels: Telregel[]) =>
  request<Telpreview>("POST", `${base}/telpreview`, { body: { teller, regels } });
export const registreerTelling = (teller: string, regels: (Confirmed & { aantal: number })[]) =>
  request<{ opgeslagen: number }>("POST", `${base}/tellen`, { body: { teller, regels } });
export const hertel = (body: Confirmed & { aantal: number }) =>
  request<{ geteld: number }>("POST", `${base}/hertellen`, { body });
export const verwerkTelling = (body: Confirmed) =>
  request<{ delta: number }>("POST", `${base}/verwerken`, { body });
export const corrigeerVoorraad = (body: Confirmed & {
  type: "+" | "-" | "="; aantal: number; opm: string; magazijn?: string;
}) => request<InventarisArtikel & { delta: number }>("POST", `${base}/correctie`, { body });
