import { request } from "./http";

export type GebruikerItem = {
  kode: string;
  naam: string;
  niveau: number;
  swControle: boolean;
  swProductie: boolean;
  swPlanning: boolean;
  passief: boolean;
};

export async function getGebruikers(): Promise<GebruikerItem[]> {
  const data = await request<{ items: GebruikerItem[] }>("GET", "/gebruiker");
  return data.items;
}
