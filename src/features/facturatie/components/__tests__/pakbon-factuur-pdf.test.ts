import { describe, expect, it } from "vitest";
import { maakFactuurPdf } from "../../lib/pakbon-factuur-pdf";
import type { FactuurItem } from "@/lib/api/facturatie";

const factuur: FactuurItem = {
  facnr: 100, type: true, stempel: "V", datum: "2026-01-12", klnr: 4,
  naam: "Factuurklant", adres: "Factuurstraat 10", postnr: "9000", stad: "Gent",
  munt: "EUR", uRef: "", oRef: "", vervaldat: null, swBetaald: false, bdatum: null,
  nBedrag: 100, bBedrag: 121, totBtw: 21, totaal: 121, voorschot: 0,
  swFactuur: true, projectnr: 0, opm: "",
};

describe("Pakbonfactuur PDF", () => {
  it("prints the delivery recipient and date on the aflevernota only", () => {
    const nota = {
      nummer: 345, datum: "2026-02-15", naam: "Magazijnklant", naam1: "Magazijn B",
      adres: "Leverstraat 22", postnr: "2400", stad: "Mol",
    };
    const levering = maakFactuurPdf(factuur, [], false, false, nota);
    const tekst = levering.doc.output();
    expect(levering.bestandsnaam).toBe("Aflevernota-0000345.pdf");
    expect(tekst).toContain("Magazijn B");
    expect(tekst).toContain("Leverstraat 22");
    expect(tekst).toContain("2400 Mol");
    expect(tekst).toMatch(/15\/0?2\/2026/);
    expect(tekst).not.toContain("Factuurstraat 10");
    expect(tekst).not.toMatch(/12\/0?1\/2026/);
    const factuurtekst = maakFactuurPdf(factuur, [], false, false).doc.output();
    expect(factuurtekst).toContain("Factuurstraat 10");
    expect(factuurtekst).toMatch(/12\/0?1\/2026/);
    expect(factuurtekst).not.toContain("Leverstraat 22");
  });
});
