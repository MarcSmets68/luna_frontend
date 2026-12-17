import { pathSegment, request } from "./http";

export const documentSoorten = [
  ["offerte", "Offerte", true],
  ["orderbevestiging", "Orderbevestiging", true],
  ["verzendnota", "Verzendnota", true],
  ["proforma", "Proforma", false],
  ["factuur", "Factuur / creditnota", true],
  ["leveranciersbestelling", "Leveranciersbestelling", true],
  ["aflevernota", "Aflevernota", false],
  ["aanmaning", "Aanmaning", false],
  ["afkeurrapport", "Afkeurrapport", false],
] as const;

export type DocumentSoort = (typeof documentSoorten)[number][0];
export type DocumentSleutel = { soort: DocumentSoort; nummer: number; versie: number };
export type DocumentLayout = { merk: string; taal: string; prijs: string; prijsBasis: string };
export type WerkItem = DocumentSleutel & { code: string; stempel: "O" };
export type DocumentVoorbeeld = DocumentSleutel & {
  titel: string;
  stempel: string;
  datum: string | null;
  merk: string;
  taal: string;
  metPrijs: boolean;
  prijsBasis?: string;
  adres: string[];
  leveradres: string[];
  labels: Record<string, string>;
  info: { labels: string; waarde: string }[];
  regels: {
    type: string;
    lijn: number;
    artikel: string;
    omschrijving: string;
    aantal: number | null;
    prijs?: number | null;
    bedrag?: number | null;
    munt?: string | null;
  }[];
  ontbrekendeV12Layouts: string[];
  bedragen?: { munt: string; netto: number | null; recupel?: number; btw: number | null; inclusiefBtw: number | null; voorschot?: number; teBetalen?: number | null };
};

export type DocumentPdf = { bestandsnaam: string; mediaType: "application/pdf"; base64: string };

function path(sleutel: DocumentSleutel, actie: "preview" | "pdf" | "herdruk", layout: DocumentLayout) {
  const query = new URLSearchParams();
  if (sleutel.soort === "offerte") query.set("versie", String(sleutel.versie));
  for (const [key, value] of Object.entries(layout)) if (value) query.set(key, value);
  return `/documenten/${pathSegment(sleutel.soort)}/${pathSegment(sleutel.nummer)}/${actie}${query.size ? `?${query}` : ""}`;
}

export function getDocumentWerklijst(soort: DocumentSoort, na?: DocumentSleutel) {
  const query = new URLSearchParams({ soort });
  if (na) {
    query.set("naNummer", String(na.nummer));
    query.set("naVersie", String(na.versie));
  }
  return request<{ items: WerkItem[]; hasMore: boolean }>("GET", `/documenten/werklijst?${query}`);
}

export function getDocumentPreview(sleutel: DocumentSleutel, layout: DocumentLayout) {
  return request<DocumentVoorbeeld>("GET", path(sleutel, "preview", layout));
}

export function getDocumentPdf(sleutel: DocumentSleutel, layout: DocumentLayout, herdruk: boolean) {
  return request<DocumentPdf>("GET", path(sleutel, herdruk ? "herdruk" : "pdf", layout));
}

export function finaliseerOrderbevestiging(bonnr: number) {
  return request<{ bonnr: number; stempel: "V" | "B" | "D" }>(
    "POST", `/documenten/orderbevestiging/${pathSegment(bonnr)}/definitief`,
  );
}

export function finaliseerHandelsdocument(soort: "verzendnota" | "factuur", nummer: number) {
  return request<{ stempel: "V" | "B" | "D" }>(
    "POST", `/documenten/${soort}/${pathSegment(nummer)}/definitief`,
  );
}

export type AanmaningBron = { facnr: number; niveau: 1 | 2 };
export type Opvolglijst = "bellijst" | "afhaallijst";
export type OpvolgRij = {
  nummer: number;
  klnr: number;
  naam: string;
  bedrag: number | null;
  datum: string | null;
  swProforma?: boolean;
  saldo?: number | null;
  plaatsing?: boolean;
};

export function getDocumentenConfig() {
  return request<{ aanmaningWritesEnabled: boolean }>("GET", "/documenten/config");
}

export function getOpvolglijst(soort: Opvolglijst, fase: number, filter?: boolean, na?: OpvolgRij) {
  const query = new URLSearchParams({ fase: String(fase) });
  if (filter !== undefined) query.set(soort === "bellijst" ? "alles" : "plaatsing", String(filter));
  if (na) {
    query.set("naNummer", String(na.nummer));
    if (soort === "bellijst") query.set("naProforma", String(na.swProforma === true));
  }
  return request<{ items: OpvolgRij[]; hasMore: boolean }>("GET", `/documenten/${soort}?${query}`);
}

export function getAanmaningSelectie(klnr: number, { facnr, niveau }: AanmaningBron) {
  const query = new URLSearchParams({ facnr: String(facnr), niveau: String(niveau) });
  return request<{ selectie: string }>("GET", `/documenten/aanmaning/${pathSegment(klnr)}/registratie?${query}`);
}

export function registreerAanmaning(klnr: number, bron: AanmaningBron, selectie: string) {
  return request<{ klnr: number; niveau: 1 | 2; bijgewerkt: number }>(
    "POST", `/documenten/aanmaning/${pathSegment(klnr)}/registreren`, {
      body: { ...bron, selectie, dispatchBevestigd: true },
    },
  );
}
