import type { PrijsContext, Prijsregel, Prijsresultaat } from "@/lib/api/pricing";

export async function pricingFixture(context: PrijsContext, regels: Prijsregel[]): Promise<Prijsresultaat> {
  const priced = regels.map((regel) => {
    const vprijs = regel.prijsInclusiefBtw ? Math.round(regel.vprijs / 1.21 * 100) / 100 : regel.vprijs;
    const bedrag = regel.vastBedrag ? (regel.bedrag ?? 0)
      : (regel.titel || regel.kolomtitel || regel.infolijn ? 0 : regel.aantal * vprijs * (1 - regel.korting / 100));
    return { ...regel, vprijs, bedrag, bedragRecupel: bedrag, aprijs: regel.aprijs ?? 0, recupel: 0, totaalRecupel: 0 };
  });
  const kortingsregel = context.typeKorting === "K3" && context.kortingsregel;
  if (kortingsregel) {
    const vprijs = context.kortBedrag ?? 0;
    return {
      ...(await pricingFixture({ ...context, kortingsregel: false }, regels)),
      regels: [...priced, {
        artnr: "KORTING", aantal: -1, vprijs, aprijs: 0, korting: 0, btwKode: "3",
        bedrag: -vprijs, bedragRecupel: -vprijs, recupel: 0, totaalRecupel: 0, kortingsregel: true,
      }],
    };
  }
  const netto = priced.reduce((sum, regel) => sum + regel.bedrag, 0);
  return {
    regels: priced, netto, inclBtw: netto, btw: 0, kortingBedrag: 0, btwGroepen: [],
    recupel: 0, kvk: 0, aankoop: 0, marge: null, margeKleur: 0,
  };
}
