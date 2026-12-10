// @vitest-environment node
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { ArtikelEtiket, BestelregelEtiket } from "@/lib/api/etiketten";
import { artikelEtiketPdf, doosEtiketPdf, prijsEtiketPdf } from "./etiket-pdf";

const artikel: ArtikelEtiket = {
  artnr: "LAMP-01", nummer: 12345, levnr: 272, xRef: "LAMP", omschrijving: "Wandlamp",
  magazijn: "A01", dozen: 2, pickingKode: "A", pickingKleur: "01", barcodeType: "99014",
  prijsType: 3, recupelIncl: 0.15, totaalIncl: 29.65,
};
const regel: BestelregelEtiket = {
  ordnr: 12345, lijnnr: 1, bonnr: 3456789, groep: 2, klantnaam: "Voorbeeld",
  leverancier: "Lichtleverancier", referentie: "Toonzaal", subreferentie: "I: Ingang", locatie: "A01",
};

function fixture(name: string, doc: ReturnType<typeof artikelEtiketPdf>) {
  if (process.env.LUNA_ETIKET_FIXTURES) {
    writeFileSync(join(process.env.LUNA_ETIKET_FIXTURES, `${name}.pdf`), Buffer.from(doc.output("arraybuffer")));
  }
  return doc.output();
}

describe("DYMO PDF-etiketten", () => {
  it("prints the padded internal number as a vector barcode on a 101 × 54 mm stock label", () => {
    const doc = artikelEtiketPdf(artikel, "2026-12-09");
    expect(doc.internal.pageSize.getWidth()).toBeCloseTo(101);
    expect(doc.internal.pageSize.getHeight()).toBeCloseTo(54);
    const pdf = fixture("artikel-99014", doc);
    expect(pdf).toContain("(*00012345*)");
    expect(pdf).toContain("Geleverd op:");
    expect(pdf).toContain("Wandlamp");
    expect(pdf.match(/ re\n/g)?.length).toBeGreaterThan(30);
  });

  it("uses the 89 × 36 mm address stock when configured in artikel detail", () => {
    const doc = artikelEtiketPdf({ ...artikel, barcodeType: "99012" });
    expect(doc.internal.pageSize.getWidth()).toBeCloseTo(89);
    expect(doc.internal.pageSize.getHeight()).toBeCloseTo(36);
    expect(fixture("artikel-99012", doc)).toContain("(*00012345*)");
  });

  it.each([[1, 25, 25], [2, 57, 32], [3, 57, 32], [4, 54, 25]])(
    "prints the inclusive price as the main price on variant %i",
    (prijsType, breedte, hoogte) => {
      const doc = prijsEtiketPdf({ ...artikel, prijsType });
      expect(doc.internal.pageSize.getWidth()).toBeCloseTo(breedte);
      expect(doc.internal.pageSize.getHeight()).toBeCloseTo(hoogte);
      const pdf = fixture(`prijs-${prijsType}`, doc);
      expect(pdf).toContain("29,65");
      expect(pdf).toContain("0,15");
      expect(pdf).toContain("Recupel");
    },
  );

  it("omits the Recupel line for zero and refuses an unknown inclusive total", () => {
    expect(prijsEtiketPdf({ ...artikel, recupelIncl: 0 }).output()).not.toContain("Recupel");
    expect(() => prijsEtiketPdf({ ...artikel, totaalIncl: null })).toThrow(/Geen betrouwbare totaalprijs/);
  });

  it("does not truncate the total on the 25 mm label", () => {
    expect(prijsEtiketPdf({ ...artikel, prijsType: 1, totaalIncl: 999_999.99 }).output()).toContain("999.999,99");
  });

  it("fits the full description on the 54 × 25 mm label", () => {
    const omschrijving = "cubo medium soffitto stainless steel aisi 316l satin ip65";
    const doc = prijsEtiketPdf({ ...artikel, prijsType: 4, omschrijving });
    expect(doc.getFontSize()).toBeLessThan(7);
    expect(doc.getTextWidth(omschrijving)).toBeLessThanOrEqual(48 + 1e-9);
    expect(doc.output()).toContain(`(${omschrijving})`);
  });

  it("prints one label per box with the order, group and quantity barcode", () => {
    const doc = doosEtiketPdf(artikel, regel, 2.5, 2);
    expect(doc.internal.pageSize.getWidth()).toBeCloseTo(101);
    expect(doc.internal.pageSize.getHeight()).toBeCloseTo(54);
    expect(doc.getNumberOfPages()).toBe(2);
    const pdf = fixture("order-doos", doc);
    for (const field of ["Voorbeeld", "Ref: Toonzaal", "I: Ingang", "345.6789-002", "A01", "*00012345-2500*", "1/2", "2/2"]) {
      expect(pdf).toContain(field);
    }
    expect(pdf.indexOf("(Ref: Toonzaal)")).toBeLessThan(pdf.indexOf("(I: Ingang)"));
    expect(pdf).not.toContain("I: I:");
  });

  it("shows the purchase line and uses the quantity-free barcode for one item", () => {
    const doc = doosEtiketPdf(artikel, { ...regel, bonnr: 0, klantnaam: "" }, 1, 1);
    const pdf = fixture("verzending-doos", doc);
    expect(pdf).toContain("Lichtleverancier");
    expect(pdf).toContain("12345/1");
    expect(pdf).toContain("(*00012345*)");
  });
});
