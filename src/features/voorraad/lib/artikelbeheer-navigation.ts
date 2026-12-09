import { withOverviewContext } from "@/lib/overview-navigation";

export const ARTIKELBEHEER_PAD = "/voorraad/artikelbeheer/formulier";

export function artikelbeheerHref(mode: "nieuw" | "kopie" | "wijzigen", returnTo: string, artnr?: string) {
  const params = new URLSearchParams({ mode });
  if (artnr !== undefined) params.set("artnr", artnr);
  return withOverviewContext(`${ARTIKELBEHEER_PAD}?${params}`, returnTo, "/voorraad");
}
