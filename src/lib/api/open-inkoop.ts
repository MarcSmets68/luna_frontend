import { request } from "./http";

export type InkoopMode = "open" | "overtijd" | "leverancier";

export type InkoopFilters = {
  mode: InkoopMode;
  levnr?: string;
  datumVan?: string;
  datumTot?: string;
  artnr?: string;
};

export type InkoopRegel = {
  ordnr: number;
  lijnnr: number;
  artnr: string;
  omschrijving: string | null;
  besteldatum: string | null;
  leverdatum: string | null;
  teLeveren: number | null;
  prijs?: number | null;
  korting?: number | null;
  bedrag?: number | null;
  munt?: string | null;
};

export type InkoopLeverancier = {
  levnr: number | null;
  naam: string | null;
  totaal?: number | null;
  munt?: string | null;
  gemengdeMunt?: boolean;
  regels: InkoopRegel[];
};

export function inkoopQuery({ mode, levnr, datumVan, datumTot, artnr }: InkoopFilters) {
  const query = new URLSearchParams({ mode });
  if (levnr?.trim()) query.set("levnr", levnr.trim());
  if (mode !== "open") {
    if (datumVan) query.set("datumVan", datumVan);
    if (datumTot) query.set("datumTot", datumTot);
  }
  if (mode === "leverancier" && artnr?.trim()) query.set("artnr", artnr.trim());
  return query.toString();
}

export async function getOpenInkoop(filters: InkoopFilters) {
  return request<{ leveranciers: InkoopLeverancier[] }>(
    "GET",
    `/rapportage/open-inkoop?${inkoopQuery(filters)}`,
  );
}
