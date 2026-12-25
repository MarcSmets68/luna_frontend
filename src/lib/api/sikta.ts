import { pathSegment, request } from "./http";

export type SiktaDocument =
  | { type: "offerte"; offnr: number; versie: number }
  | { type: "bon"; bonnr: number };

export const SIKTA_FIELDS = [
  "type", "ip", "led", "bundel", "body", "hinge", "skirt", "coat",
  "montage", "monKleur", "monExtra", "filter", "driver",
] as const;
export type SiktaField = (typeof SIKTA_FIELDS)[number];
export type SiktaChoice = Partial<Record<SiktaField, string>>;
export type SiktaColorPart = "hinge" | "skirt" | "coat";
export type SiktaColor = { soort: string; kode: string; afwerking: string; techniek: string };
export type SiktaOption = { code: string; label: string };

export type SiktaColorOptions = {
  soorten: SiktaOption[];
  afwerkingen: (SiktaOption & { soort: string })[];
  technieken: (SiktaOption & { afwerking: string; soorten: string })[];
  specialPowder: (SiktaOption & { hex: string })[];
  specialCustom: SiktaOption[];
};

export type SiktaInput = {
  choice: SiktaChoice;
  colors: Partial<Record<SiktaColorPart, SiktaColor>>;
  kleurTbd: boolean;
  aantal: number;
  korting?: number;
  lijnnr?: number;
};

export type SiktaArticle = { artnr: string; omschrijving: string; aantal: number };

export type SiktaPreview = {
  options: Record<SiktaField, SiktaOption[]>;
  choice: Record<SiktaField, string>;
  cleared: SiktaField[];
  errors: { code: string; field: string; message: string }[];
  colorParts: SiktaColorPart[];
  colorOptions: SiktaColorOptions;
  teVerwijderen: { lijnnr: number; artnr: string }[];
  kleurTbd: boolean;
  artnr: string;
  omschrijving: string;
  aantal: number;
  korting: number;
  voorgesteldeKorting: number;
  lines: (SiktaArticle & { rol: string; verkoopprijs: number; korting: number; bedrag: number })[];
  stuklijst: SiktaArticle[];
  token: string;
};

export type SiktaConfiguration = {
  lijnnr: number;
  artnr: string;
  maatwerkArtikel: boolean;
  aantal: number;
  korting: number;
  choice: SiktaChoice;
  colors: Partial<Record<SiktaColorPart, SiktaColor>>;
  kleurTbd: boolean;
  onbekendeLijnen: string[];
};

export type SiktaResult = { artnr: string; subgroepnr: number; lijnnrs: number[] };

function basePath(document: SiktaDocument): string {
  return document.type === "offerte"
    ? `/offerte/${pathSegment(document.offnr)}/${pathSegment(document.versie)}/sikta`
    : `/bon/${pathSegment(document.bonnr)}/sikta`;
}

export function previewSikta(document: SiktaDocument, input: SiktaInput): Promise<SiktaPreview> {
  return request<SiktaPreview>("POST", `${basePath(document)}/preview`, { body: input });
}

export function confirmSikta(document: SiktaDocument, input: SiktaInput, token: string): Promise<SiktaResult> {
  return request<SiktaResult>("POST", basePath(document), { body: { ...input, token } });
}

export function getSiktaConfiguration(document: SiktaDocument, lijnnr: number): Promise<SiktaConfiguration> {
  return request<SiktaConfiguration>("GET", `${basePath(document)}/${pathSegment(lijnnr)}`);
}
