import { request, pathSegment } from "./http";

export type BestelorderItem = {
  ordnr: number;
  stempel: string;
  datum: string | null;
  levnr: number;
  naam: string;
  stad: string;
  munt: string;
  bedrag: number;
  levDatum: string | null;
  geparkeerd: boolean;
  uRef: string;
  opm: string;
};

export type BestelorderSortField = "ordnr" | "datum" | "naam" | "stempel";

export type BestelorderSortDir = "asc" | "desc";

type BestelordersResponse = {
  items: BestelorderItem[];
  page: number;
  pageSize: number;
  hasMore: boolean;
  sortField: BestelorderSortField;
  sortDir: BestelorderSortDir;
};

export type BestelorderConfig = {
  writesEnabled: boolean;
};

/**
 * Capability flag from the backend (`BESTELORDER_WRITES_ENABLED`, default OFF).
 * Falls back to `{ writesEnabled: false }` if the endpoint is unavailable.
 * Backend: GET /web/bestelorder/config (Luna.Web.BestelorderHandler).
 */
export async function getBestelorderConfig(): Promise<BestelorderConfig> {
  try {
    const res = await request<BestelorderConfig>("GET", "/bestelorder/config");
    return { writesEnabled: Boolean(res?.writesEnabled) };
  } catch {
    return { writesEnabled: false };
  }
}

/**
 * Paged list of bestelorders (purchase orders to suppliers, `order`
 * table) - not to be confused with `bon` (customer orders, "Orders &
 * Productie"). No exact total count is available (same reasoning as
 * getArtikelen/getBonnen) - so pagination relies on `hasMore` rather than
 * a page count. Filter by `levnr` (supplier number, exact), `ordnr`
 * (prefix match on the order number) and/or `naam` (substring match on
 * the leverancier name). Sort by `sortField`/`sortDir` (both optional,
 * default "ordnr"/"desc" - matches the backend's own fallback).
 * Backend: GET /web/bestelorder (Luna.Web.BestelorderHandler).
 */
export async function getBestelorders(
  params: {
    levnr?: number;
    ordnr?: string;
    naam?: string;
    sortField?: BestelorderSortField;
    sortDir?: BestelorderSortDir;
    page?: number;
    pageSize?: number;
  } = {},
): Promise<BestelordersResponse> {
  const {
    levnr,
    ordnr,
    naam,
    sortField,
    sortDir,
    page = 1,
    pageSize = 25,
  } = params;
  const query = new URLSearchParams();
  if (levnr !== undefined) query.set("levnr", String(levnr));
  if (ordnr) query.set("ordnr", ordnr);
  if (naam) query.set("naam", naam);
  if (sortField) query.set("sortField", sortField);
  if (sortDir) query.set("sortDir", sortDir);
  query.set("page", String(page));
  query.set("pageSize", String(pageSize));
  return request<BestelordersResponse>("GET", `/bestelorder?${query.toString()}`);
}

/**
 * Single bestelorder lookup by ordnr. Returns `null` when the backend
 * responds with 404 (order not found/removed) instead of throwing, so
 * callers can render a not-found state.
 * Backend: GET /web/bestelorder/{ordnr} (Luna.Web.BestelorderHandler).
 */
export async function getBestelorder(
  ordnr: number,
): Promise<BestelorderItem | null> {
  const path = `/bestelorder/${pathSegment(ordnr)}`;
  return request<BestelorderItem>("GET", path, { nullOn404: true, backendErrorMessages: false });
}

export type BestelorderLijnItem = {
  ordnr: number;
  lijnnr: number;
  artnr: string;
  omschrijving: string;
  aantal: number;
  teLeveren: number;
  vprijs: number;
  korting: number;
  btwKode: string;
  bedrag: number;
  stempel: string;
  levnr: number;
  levDatum: string | null;
  gewijzigd?: boolean;
  speciaal?: boolean;
  hold?: boolean;
  bonnr: number;
  blijnnr: number;
  volgnr: number;
  prodVolgnr?: number;
  opm: string;
};

type BestelorderLijnenResponse = {
  items: BestelorderLijnItem[];
};

/**
 * Every ordlijn (purchase order line) row for a given bestelorder, ordered
 * by lijnnr.
 * Backend: GET /web/bestelorder/{ordnr}/lijn (Luna.Web.BestelorderHandler).
 */
export async function getBestelorderLijnen(
  ordnr: number,
): Promise<BestelorderLijnItem[]> {
  const data = await request<BestelorderLijnenResponse>("GET", `/bestelorder/${pathSegment(ordnr)}/lijn`);
  return data.items;
}

export type CreateBestelorderLijnInput = {
  artnr: string;
  omschrijving?: string;
  aantal: number;
  vprijs?: number;
  korting?: number;
  btwKode?: string;
  levDatum?: string | null;
  bonnr?: number;
  blijnnr?: number;
  volgnr?: number;
  opm?: string;
  hold?: boolean;
};

export type CreateBestelorderInput = {
  levnr: number;
  datum?: string;
  levDatum?: string | null;
  uRef?: string;
  opm?: string;
  geparkeerd?: boolean;
  korting?: number;
  lines?: CreateBestelorderLijnInput[];
};

export type CreatedBestelorderResponse = BestelorderItem & {
  lines: BestelorderLijnItem[];
};

/**
 * Creates a new open (`stempel = "O"`) supplier purchase order + optional lines.
 * Gated behind `BESTELORDER_WRITES_ENABLED` (default OFF -> HTTP 403).
 * Backend: POST /web/bestelorder.
 */
export async function createBestelorder(
  input: CreateBestelorderInput,
): Promise<CreatedBestelorderResponse> {
  return request<CreatedBestelorderResponse>("POST", "/bestelorder", { body: input });
}

export type UpdateBestelorderInput = {
  datum?: string;
  levDatum?: string | null;
  propagateLevDatum?: boolean;
  uRef?: string;
  opm?: string;
  geparkeerd?: boolean;
  korting?: number;
};

/**
 * Updates header fields on an open (`stempel = "O"`) bestelorder.
 * Backend: PUT /web/bestelorder/{ordnr}.
 */
export async function updateBestelorder(
  ordnr: number,
  input: UpdateBestelorderInput,
): Promise<BestelorderItem> {
  return request<BestelorderItem>("PUT", `/bestelorder/${pathSegment(ordnr)}`, { body: input });
}

/**
 * Cancels a bestelorder (`O`, `V`, or `B`), setting header + open lines to `D`.
 * Backend: POST /web/bestelorder/{ordnr}/annuleer.
 */
export async function annuleerBestelorder(
  ordnr: number,
  input: { reden?: string } = {},
): Promise<BestelorderItem> {
  return request<BestelorderItem>("POST", `/bestelorder/${pathSegment(ordnr)}/annuleer`, {
    body: input,
  });
}

/**
 * Adds a line to an open (`stempel = "O"`) bestelorder.
 * Backend: POST /web/bestelorder/{ordnr}/lijn.
 */
export async function createBestelorderLijn(
  ordnr: number,
  input: CreateBestelorderLijnInput,
): Promise<BestelorderLijnItem> {
  return request<BestelorderLijnItem>("POST", `/bestelorder/${pathSegment(ordnr)}/lijn`, {
    body: input,
  });
}

export type UpdateBestelorderLijnInput = {
  omschrijving?: string;
  aantal?: number;
  vprijs?: number;
  korting?: number;
  btwKode?: string;
  levDatum?: string | null;
  opm?: string;
  hold?: boolean;
};

/**
 * Updates an order line in place on an open (`stempel = "O"`) bestelorder.
 * Backend: PUT /web/bestelorder/{ordnr}/lijn/{lijnnr}.
 */
export async function updateBestelorderLijn(
  ordnr: number,
  lijnnr: number,
  input: UpdateBestelorderLijnInput,
): Promise<BestelorderLijnItem> {
  return request<BestelorderLijnItem>(
    "PUT",
    `/bestelorder/${pathSegment(ordnr)}/lijn/${pathSegment(lijnnr)}`,
    { body: input },
  );
}

export type UpdateLeverdatumResult = BestelorderLijnItem & {
  lateForCustomerOrder: boolean;
};

/**
 * WijzOrd delivery-date update on any non-`D` order line (works on `O`, `V`, `B`).
 * Backend: PUT /web/bestelorder/{ordnr}/lijn/{lijnnr}/leverdatum.
 */
export async function updateBestelorderLijnLeverdatum(
  ordnr: number,
  lijnnr: number,
  input: { levDatum: string | null; opm?: string },
): Promise<UpdateLeverdatumResult> {
  return request<UpdateLeverdatumResult>(
    "PUT",
    `/bestelorder/${pathSegment(ordnr)}/lijn/${pathSegment(lijnnr)}/leverdatum`,
    { body: input },
  );
}

/**
 * Deletes a single non-`D` line from an open (`stempel = "O"`) bestelorder.
 * Backend: DELETE /web/bestelorder/{ordnr}/lijn/{lijnnr}.
 */
export async function deleteBestelorderLijn(
  ordnr: number,
  lijnnr: number,
): Promise<{ deleted: boolean; ordnr: number; lijnnr: number }> {
  return request<{ deleted: boolean; ordnr: number; lijnnr: number }>(
    "DELETE",
    `/bestelorder/${pathSegment(ordnr)}/lijn/${pathSegment(lijnnr)}`,
  );
}
