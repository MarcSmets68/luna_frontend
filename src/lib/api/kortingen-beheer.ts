import { pathSegment, request } from "./http";

export type BeheerLijst<T> = { items: T[]; total: number; canWrite: boolean };
export type BasisKorting = { kode: string; korting: number; lijnen: string[] };
export type BasisKortingInvoer = Pick<BasisKorting, "korting" | "lijnen">;
export type Actie = {
  artnr: string;
  omschr: string;
  basisVprijs: number | null;
  vprijs: number;
  vdatum: string | null;
  tdatum: string | null;
  actief: boolean;
};
export type ActieInvoer = { vprijs: number; vdatum: string; tdatum: string };
export type GlobaleKorting = {
  klnr: string; klantNaam: string; artnr: string; artikelOmschr: string; korting: number; swGroep: boolean;
};
export type GlobaleKortingen = BeheerLijst<GlobaleKorting> & { limit: number; offset: number };
export type KortingFilters = {
  klnr?: string; artnr?: string; q?: string; swGroep?: string; limit?: number; offset?: number;
};
export type ToepassenResultaat = { kode: string; klnr: number; klantNaam: string; korting: number; total: number } & (
  { confirmed: false; toCreate: number; toSkip: number } |
  { confirmed: true; createdCount: number; skippedCount: number }
);
export type KopieResultaat = { vanKlnr: number; vanNaam: string; naarKlnr: number; naarNaam: string } & (
  { confirmed: false; bronAantal: number; doelAantal: number } |
  { confirmed: true; deletedCount: number; copiedCount: number }
);

const basis = "/korting/basis";
const acties = "/actie";

function itemPath(base: string, field: string, key: string, suffix = "") {
  const encoded = pathSegment(key);
  const hasAsciiControl = [...key].some((char) => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127);
  return key === "." || key === ".." || /[/\\;]/.test(key) || hasAsciiControl
    ? `${base}${suffix}?${field}=${encoded}`
    : `${base}/${encoded}${suffix}`;
}

function listPath(path: string, params: Record<string, string | number | boolean | undefined> = {}) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") query.set(key, String(value));
  }
  return query.size ? `${path}?${query}` : path;
}

export function getBasisKortingen() {
  return request<BeheerLijst<BasisKorting>>("GET", basis);
}
export function createBasisKorting(body: { kode: string } & Partial<BasisKortingInvoer>) {
  return request<BasisKorting>("POST", basis, { body });
}
export function updateBasisKorting(kode: string, body: BasisKortingInvoer) {
  return request<BasisKorting>("PUT", itemPath(basis, "kode", kode), { body });
}
export function deleteBasisKorting(kode: string) {
  return request<{ deleted: boolean }>("DELETE", itemPath(basis, "kode", kode));
}
export function applyBasisKorting(kode: string, body: { klnr: number; confirm?: boolean }) {
  return request<ToepassenResultaat>("POST", itemPath(basis, "kode", kode, "/toepassen"), { body });
}
export function getActies(params?: { q?: string; alleenActief?: boolean }) {
  return request<BeheerLijst<Actie>>("GET", listPath(acties, params));
}
export function createActie(body: { artnr: string } & ActieInvoer) {
  return request<Actie>("POST", acties, { body });
}
export function updateActie(artnr: string, body: ActieInvoer) {
  return request<Actie>("PUT", itemPath(acties, "artnr", artnr), { body });
}
export function deleteActie(artnr: string) {
  return request<{ deleted: boolean }>("DELETE", itemPath(acties, "artnr", artnr));
}
export function getGlobaalKortingen(params?: KortingFilters) {
  return request<GlobaleKortingen>("GET", listPath("/korting", params));
}
export function copyKortingen(body: { vanKlnr: number; naarKlnr: number; confirm?: boolean }) {
  return request<KopieResultaat>("POST", "/korting/kopieer", { body });
}
