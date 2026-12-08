import { pathSegment, request } from "./http";

export async function isOntvangstPickEnabled(): Promise<boolean> {
  try {
    const config = await request<{ writesEnabled: boolean }>("GET", "/bestelorder/ontvangst-pick-config");
    return config.writesEnabled === true;
  } catch {
    return false;
  }
}

export type OntvangstSaldo = {
  teLeveren: number;
  ontvangbaar: number;
  wachtOpVerzending: number;
};

export type OntvangstBoeking = {
  verwachtTeLeveren: number;
  aantal: number;
  refLev?: string;
  opmerking?: string;
  magazijn?: string;
  doos?: number;
};

export type OntvangstResultaat = {
  aantal: number;
  teLeveren: number;
  levDatum: string;
  lijnStempel: string;
  orderStempel: string;
  voorraad: number;
  gereserveerd: number;
  mailControle: boolean;
  printEtiket: boolean;
};

function ontvangstPad(ordnr: number, lijnnr: number) {
  return `/bestelorder/${pathSegment(ordnr)}/lijn/${pathSegment(lijnnr)}/ontvangst`;
}

export function getOntvangstSaldo(ordnr: number, lijnnr: number) {
  return request<OntvangstSaldo>("GET", ontvangstPad(ordnr, lijnnr));
}

export function boekOntvangst(ordnr: number, lijnnr: number, body: OntvangstBoeking) {
  return request<OntvangstResultaat>("POST", ontvangstPad(ordnr, lijnnr), { body });
}

export type ArtikelVerzendregel = {
  artnr: string;
  datum: string;
  lijnnr: number;
  aantal: number;
  ordnr: number;
  olijnnr: number;
  bonnr: number;
  blijnnr: number;
};

export async function getArtikelVerzendingen(levnr: number) {
  const query = new URLSearchParams({ levnr: String(levnr) });
  const { items } = await request<{ items: ArtikelVerzendregel[] }>(
    "GET", `/bestelorder/verzending?${query}`,
  );
  return items;
}

export function verwerkArtikelVerzending(
  levnr: number,
  { artnr, datum, lijnnr }: Pick<ArtikelVerzendregel, "artnr" | "datum" | "lijnnr">,
) {
  return request<{ aantal: number; printVerzending: boolean }>("POST", "/bestelorder/verzending", {
    body: { levnr, artnr, datum, lijnnr },
  });
}

export function valideerPakbon(paknr: number) {
  return request<{
    paknr: number;
    validatie: boolean;
    afgedrukt: boolean;
    compleet: boolean;
    printBijlage: boolean;
  }>("POST", `/pakbon/${pathSegment(paknr)}/validatie`, { body: {} });
}
