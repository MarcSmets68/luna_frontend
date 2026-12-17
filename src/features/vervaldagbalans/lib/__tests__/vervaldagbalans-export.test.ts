import { describe, expect, it } from "vitest";
import type { VervaldagbalansItem } from "@/lib/api-client";
import { buildVervaldagbalansCsv, vervaldagbalansCsvFilename } from "../vervaldagbalans-export";

const ITEMS: VervaldagbalansItem[] = [
  {
    klnr: 1001,
    klantNaam: "Lichtstudio Alpha",
    telefoon: "03/111.22.33",
    facnr: 260001,
    stempel: "F26-001",
    type: "FAC",
    factuurDatum: "2026-10-01",
    vervalDatum: "2026-10-31",
    termijnDagen: 30,
    dagenVervallen: 47,
    vervallen: true,
    bucket: "d30_60",
    bedrag: 1250.5,
    saldo: 1250.5,
    munt: "EUR",
    voorschot: false,
  },
  {
    klnr: 1001,
    klantNaam: "Lichtstudio Alpha",
    telefoon: "03/111.22.33",
    facnr: 260002,
    stempel: null,
    type: "CRE",
    factuurDatum: "2026-10-15",
    vervalDatum: "2026-11-14",
    termijnDagen: 30,
    dagenVervallen: 33,
    vervallen: true,
    bucket: "d30_60",
    bedrag: -250.5,
    saldo: -250.5,
    munt: "EUR",
    voorschot: true,
  },
];

describe("vervaldagbalans-export", () => {
  it("builds UTF-8 BOM semicolon-delimited CSV with signed credit notes", () => {
    const csv = buildVervaldagbalansCsv(ITEMS);

    expect(csv.startsWith("\uFEFF")).toBe(true);
    const lines = csv.slice(1).split("\r\n");
    expect(lines).toHaveLength(3);
    expect(lines[0]).toContain("Klantnr;Klant;Telefoon;Factuurnr");
    expect(lines[1]).toContain("1001;Lichtstudio Alpha;03/111.22.33;260001;F26-001;FAC;");
    expect(lines[1]).toContain(";Vervallen;30-60d;1250.50;1250.50;EUR;Nee");
    expect(lines[2]).toContain(";-250.50;-250.50;EUR;Ja");
  });

  it("generates a predictable CSV filename", () => {
    expect(vervaldagbalansCsvFilename("30-60", "2026-12-17")).toBe(
      "vervaldagbalans-30-60-2026-12-17.csv"
    );
  });
});
