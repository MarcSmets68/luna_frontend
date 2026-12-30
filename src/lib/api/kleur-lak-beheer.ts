import { pathSegment, request } from "./http";

export type AfwerkingKey = { kleursoort: string; kode: string };
export type Afwerking = AfwerkingKey & { omschr: string; standaard: boolean };
export type LaktechniekKey = { kode: string; kleurafwerking: string };
export type Laktechniek = LaktechniekKey & { omschr: string; kleursoort: string };
export const ledTypes = ["Geen", "SIKTA", "Profiel", "Toebehoren"] as const;
export type TechniekleverKey = { laktechniek: string; kleursoort: string; ledType: typeof ledTypes[number]; levnr: number };
export type Technieklever = TechniekleverKey & { instelkost: number; vprijs: number };
export type QCControlepuntKey = { profielgroep: string; swComplex: boolean; lijnnr: number };
export type QCControlepunt = QCControlepuntKey & { omschr: string; swInfo: boolean };

export type KleurLakLijst<Row> = { items: Row[]; total: number; canWrite: boolean; canDelete?: boolean; writable?: boolean };

function resource<Row, Key extends Record<string, string | boolean | number>, Create, Update>(
  name: string,
  keyOf: (key: Key) => Key,
) {
  const path = `/kleur-lak/${name}`;
  const detail = (key: Key) =>
    `${path}?${Object.entries(keyOf(key)).map(([name, value]) => `${name}=${pathSegment(String(value))}`).join("&")}`;
  return {
    list: () => request<KleurLakLijst<Row>>("GET", path),
    get: (key: Key) => request<Row>("GET", detail(key)),
    create: (body: Create) => request<Row>("POST", path, { body }),
    update: (key: Key, body: Update) => request<Row>("PUT", detail(key), { body }),
    remove: (key: Key) => request<{ deleted: boolean }>("DELETE", detail(key)),
  };
}

type AfwerkingInvoer = Pick<Afwerking, "omschr" | "standaard">;
type LaktechniekInvoer = Pick<Laktechniek, "omschr" | "kleursoort">;
type TechniekleverInvoer = Pick<Technieklever, "instelkost" | "vprijs">;
type QCInvoer = Pick<QCControlepunt, "omschr" | "swInfo">;

export const afwerkingen = resource<Afwerking, AfwerkingKey, AfwerkingKey & Partial<AfwerkingInvoer>, Partial<AfwerkingInvoer>>(
  "afwerkingen", ({ kleursoort, kode }) => ({ kleursoort, kode }),
);
export const laktechnieken = resource<Laktechniek, LaktechniekKey, LaktechniekKey & Partial<LaktechniekInvoer>, Partial<LaktechniekInvoer>>(
  "laktechnieken", ({ kode, kleurafwerking }) => ({ kode, kleurafwerking }),
);
export const technieklever = resource<Technieklever, TechniekleverKey, TechniekleverKey & Partial<TechniekleverInvoer>, Partial<TechniekleverInvoer>>(
  "technieklever", ({ laktechniek, kleursoort, ledType, levnr }) => ({ laktechniek, kleursoort, ledType, levnr }),
);
export const qcControlepunten = resource<QCControlepunt, QCControlepuntKey,
  Omit<QCControlepuntKey, "lijnnr"> & Partial<QCInvoer> & { insertBeforeLijnnr?: number }, Partial<QCInvoer>>(
  "qc-controlepunten", ({ profielgroep, swComplex, lijnnr }) => ({ profielgroep, swComplex, lijnnr }),
);
