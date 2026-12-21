import type { PrijsContext, Prijsregel, Prijsresultaat } from "@/lib/api/pricing";

export async function pricingFixture(_context: PrijsContext, regels: Prijsregel[]): Promise<Prijsresultaat> {
  const priced = regels.map((regel) => {
    const bedrag = regel.vastBedrag ? (regel.bedrag ?? 0)
      : (regel.titel || regel.kolomtitel || regel.infolijn ? 0 : regel.aantal * regel.vprijs * (1 - regel.korting / 100));
    return { ...regel, bedrag, bedragRecupel: bedrag, aprijs: regel.aprijs ?? 0, recupel: 0, totaalRecupel: 0 };
  });
  const netto = priced.reduce((sum, regel) => sum + regel.bedrag, 0);
  return {
    regels: priced, netto, inclBtw: netto, btw: 0, kortingBedrag: 0, btwGroepen: [],
    recupel: 0, kvk: 0, aankoop: 0, marge: null, margeKleur: 0,
  };
}
