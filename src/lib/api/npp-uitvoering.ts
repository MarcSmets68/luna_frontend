import { pathSegment, request } from "./http";

export const taakModes = {
  zagen: "Zagen",
  assemblage: "Assemblage",
  sikta: "Sikta-assemblage",
  fur: "FUR-assemblage",
  verpakking: "Verpakking",
} as const;

export type TaakMode = keyof typeof taakModes;
export type TaakActie = "start" | "pauze" | "stop" | "afwerken";
export type TaakStatus = "open" | "actief" | "gepauzeerd" | "gestopt" | "afgewerkt";

export interface TaakKey {
  mode: TaakMode;
  bonnr: number;
  groepnr: number;
  lijnnr: number;
}

export interface Taak extends TaakKey {
  klant: string | null;
  artnr: string;
  omschrijving: string | null;
  aantal: number;
  gereserveerd: number;
  effectiefGereserveerd: number;
  levDatum: string | null;
}

export interface TaakDetail extends Taak {
  status: TaakStatus;
  operator: string | null;
  writesEnabled: boolean;
  beschikbaar: boolean;
  alleenStoppen?: boolean;
  onderdelen: {
    lijnnr: number;
    configuratie?: number;
    artnr: string | null;
    omschrijving: string | null;
    aantal?: number;
  }[];
}

export function isTaakMode(mode: string): mode is TaakMode {
  return Object.hasOwn(taakModes, mode);
}

function taakPath({ mode, bonnr, groepnr, lijnnr }: TaakKey) {
  return [mode, bonnr, groepnr, lijnnr].map(pathSegment).join("/");
}

export function taakHref(taak: TaakKey) {
  return `/npp/uitvoering/${taakPath(taak)}`;
}

export function getTaken(mode: TaakMode) {
  return request<{ items: Taak[]; writesEnabled: boolean }>("GET", `/npp/taken/${pathSegment(mode)}`);
}

export function getTaak(taak: TaakKey) {
  return request<TaakDetail>("GET", `/npp/taken/${taakPath(taak)}`);
}

export function boekTaakActie(taak: TaakKey, actie: TaakActie, locatie?: string) {
  return request<TaakDetail>("POST", `/npp/taken/${taakPath(taak)}/${pathSegment(actie)}`, {
    body: locatie ? { locatie } : {},
  });
}
