import { describe, expect, it } from "vitest";
import type { VervaldagbalansItem, VervaldagbalansResponse } from "@/lib/api-client";
import {
  computeVervaldagbalansTotals,
  filterVervaldagbalansItems,
  formatIsoDateNl,
  isValidModus,
  isVervaldagbalansExact,
} from "../vervaldagbalans-utils";

const SAMPLE_ITEMS: VervaldagbalansItem[] = [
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
    stempel: "C26-002",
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
    voorschot: false,
  },
  {
    klnr: 2002,
    klantNaam: "Electro Beta",
    telefoon: "09/222.33.44",
    facnr: 260050,
    stempel: "V26-050",
    type: "FAC",
    factuurDatum: "2026-12-01",
    vervalDatum: "2026-12-31",
    termijnDagen: 30,
    dagenVervallen: -14,
    vervallen: false,
    bucket: "tot30",
    bedrag: 800,
    saldo: 500,
    munt: "EUR",
    voorschot: true,
  },
];

describe("vervaldagbalans-utils", () => {
  it("validates all 6 V12 modes", () => {
    expect(isValidModus("openstaand-vervallen")).toBe(true);
    expect(isValidModus("vervallen")).toBe(true);
    expect(isValidModus("vervallen-op-datum")).toBe(true);
    expect(isValidModus("30-60")).toBe(true);
    expect(isValidModus("60-90")).toBe(true);
    expect(isValidModus("90-plus")).toBe(true);
    expect(isValidModus("invalid")).toBe(false);
    expect(isValidModus(undefined)).toBe(false);
  });

  it("computes exact V12 totals including negative credit notes", () => {
    const summary = computeVervaldagbalansTotals(SAMPLE_ITEMS);

    expect(summary.aantalKlanten).toBe(2);
    expect(summary.valutas).toEqual(["EUR"]);
    expect(summary.totalen.vervallen.totaal).toBe(1000);
    expect(summary.totalen.vervallen.d30_60).toBe(1000);
    expect(summary.totalen.openstaand.totaal).toBe(500);
    expect(summary.totalen.openstaand.tot30).toBe(500);
    expect(summary.totalen.totaal.totaal).toBe(1500);
    expect(summary.totalen.totaal.tot30).toBe(500);
    expect(summary.totalen.totaal.d30_60).toBe(1000);
  });

  it("filters by search, type, and bucket/status", () => {
    expect(
      filterVervaldagbalansItems(SAMPLE_ITEMS, {
        search: "beta",
        typeFilter: "all",
        bucketFilter: "all",
      }).map((i) => i.facnr)
    ).toEqual([260050]);

    expect(
      filterVervaldagbalansItems(SAMPLE_ITEMS, {
        search: "",
        typeFilter: "CRE",
        bucketFilter: "all",
      }).map((i) => i.facnr)
    ).toEqual([260002]);

    expect(
      filterVervaldagbalansItems(SAMPLE_ITEMS, {
        search: "",
        typeFilter: "all",
        bucketFilter: "vervallen",
      }).map((i) => i.facnr)
    ).toEqual([260001, 260002]);

    expect(
      filterVervaldagbalansItems(SAMPLE_ITEMS, {
        search: "",
        typeFilter: "all",
        bucketFilter: "openstaand",
      }).map((i) => i.facnr)
    ).toEqual([260050]);
  });

  it("marks response non-exact whenever exactTotaal is false or warnings exist", () => {
    const base: VervaldagbalansResponse = {
      peildatum: "2026-12-17",
      generatedAt: "2026-12-17T06:30:00Z",
      filters: {
        modus: "openstaand-vervallen",
        vervalDatum: null,
        alleenVoorschot: false,
        klnr: null,
      },
      exactTotaal: true,
      waarschuwingen: [],
      valutas: ["EUR"],
      aantalFacturen: 0,
      aantalKlanten: 0,
      totalen: {
        vervallen: { totaal: 0, tot30: 0, d30_60: 0, d60_90: 0, d90Plus: 0 },
        openstaand: { totaal: 0, tot30: 0, d30_60: 0, d60_90: 0, d90Plus: 0 },
        totaal: { totaal: 0, tot30: 0, d30_60: 0, d60_90: 0, d90Plus: 0 },
      },
      items: [],
    };

    expect(isVervaldagbalansExact(base)).toBe(true);
    expect(isVervaldagbalansExact({ ...base, exactTotaal: false })).toBe(false);
    expect(
      isVervaldagbalansExact({
        ...base,
        waarschuwingen: ["Meerdere valuta's gevonden"],
      })
    ).toBe(false);
  });

  it("formats ISO dates to nl-BE dd/mm/yyyy", () => {
    expect(formatIsoDateNl("2026-12-17")).toBe("17/12/2026");
    expect(formatIsoDateNl(null)).toBe("—");
  });
});
