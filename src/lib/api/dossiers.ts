import { pathSegment, request } from "./http";

export type DossierKind = "project" | "plaatsing";
export type DossierValue = string | number | boolean | null;
export type DossierFields = Record<string, DossierValue>;
export type DossierChild = "contacten" | "uren" | "notities";
export type Dossier = { kop: DossierFields; version?: string } & Partial<Record<DossierChild, DossierFields[]>>;
export type DossierConfig = { writesEnabled: boolean; geenTimingDefault: boolean; klantContactEnabled: boolean };
export type ProjectSummary = {
  projectnr: number; klnr: number; naam: string; "u-ref": string;
  datum: string | null; stempel: string; fase: string;
};

export function getDossierConfig(kind: DossierKind) {
  return request<DossierConfig>("GET", `/${kind}/config`, { nullOn404: true });
}

export function getProjecten(filters: { page: number; klnr?: number; projectnr?: number }) {
  const query = new URLSearchParams({ page: String(filters.page) });
  if (filters.klnr) query.set("klnr", String(filters.klnr));
  if (filters.projectnr) query.set("projectnr", String(filters.projectnr));
  return request<{ items: ProjectSummary[]; hasMore: boolean }>("GET", `/project?${query}`);
}

export function getDossier(kind: DossierKind, nr: number) {
  return request<Dossier>("GET", `/${kind}/${pathSegment(nr)}${kind === "plaatsing" ? "/dossier" : ""}`, { nullOn404: true });
}

export function saveDossier(kind: DossierKind, nr: number | undefined, body: Dossier) {
  return nr === undefined
    ? request<Dossier>("POST", `/${kind}`, { body })
    : request<Dossier>("PUT", `/${kind}/${pathSegment(nr)}`, { body });
}

export function dossierNumber(value: string | undefined) {
  const nr = Number(value);
  return Number.isSafeInteger(nr) && nr > 0 && nr <= 2147483647 ? nr : undefined;
}
