import { describe, expect, it } from "vitest";
import type {
  KantoorplanningOverzicht,
  LakproductieItem,
  PlanningQueueItem,
} from "@/lib/api-client";
import {
  datumSoortLabel,
  fromKantoorplanning,
  fromLak,
  fromLedMontage,
  groupByWeek,
  isoWeekNumber,
  type PlanningEntry,
} from "../build-planning";

// Thursday 22 October 2026 - ISO week 43 (Mon 19/10 - Sun 25/10).
const TODAY = new Date(2026, 9, 22);

function entry(overrides: Partial<PlanningEntry>): PlanningEntry {
  return {
    key: overrides.key ?? `k-${overrides.bonnr ?? 1}-${overrides.datum ?? "none"}`,
    afdeling: "led-montage",
    bonnr: 1,
    groepnr: null,
    klant: "Klant",
    artnr: "ART",
    omschrijving: "",
    aantal: 1,
    datum: null,
    kleur: null,
    status: null,
    ...overrides,
  };
}

describe("isoWeekNumber", () => {
  it("handles regular weeks and year boundaries", () => {
    expect(isoWeekNumber(new Date(2026, 9, 22))).toBe(43);
    expect(isoWeekNumber(new Date(2026, 0, 1))).toBe(1);
    expect(isoWeekNumber(new Date(2027, 0, 1))).toBe(53);
    expect(isoWeekNumber(new Date(2027, 0, 4))).toBe(1);
  });
});

describe("fromLedMontage", () => {
  it("maps queue items with levDatum as datum", () => {
    const item: PlanningQueueItem = {
      bonnr: 100,
      groepnr: 2,
      lijnnr: 3,
      klant: "Acme",
      artnr: " LED1 ",
      omschrijving: "Strip ",
      aantal: 4,
      levDatum: "2026-10-23",
    };
    expect(fromLedMontage([item])).toEqual([
      {
        key: "led-montage|100|2|3",
        afdeling: "led-montage",
        bonnr: 100,
        groepnr: 2,
        klant: "Acme",
        artnr: "LED1",
        omschrijving: "Strip",
        aantal: 4,
        datum: "2026-10-23",
        datumSoort: "leverdatum",
        href: "/orders/100",
        referentieLabel: "100 / 2",
        kleur: null,
        status: null,
      },
    ]);
  });
});

describe("fromKantoorplanning", () => {
  it("maps all 5 Week 3 sources with distinct date kinds, read-only labels and direct links", () => {
    const payload: KantoorplanningOverzicht = {
      datumVan: "2024-10-01",
      datumTot: "2026-12-31",
      klantorders: [
        {
          bonnr: 500,
          groepnr: null,
          klnr: 10,
          klant: "Klant A",
          referentie: "Project X",
          stempel: "O",
          datum: "2024-10-11",
          datumSoort: "leverdatum",
          leverdatum: "2024-10-11",
          gewensteDatum: "2026-12-25",
          tekeningStatus: "Tekening verstuurd",
          tekeningAkkoord: false,
          tekeningVerstuurd: "2026-10-10",
          overtijdInkoopRegels: 1,
        },
        {
          bonnr: 500,
          groepnr: 1,
          klnr: 10,
          klant: "Klant A",
          referentie: "Project X",
          stempel: "O",
          datum: "2026-12-25",
          datumSoort: "gewenste-deadline",
          leverdatum: "2024-10-11",
          gewensteDatum: "2026-12-25",
          tekeningStatus: "Tekening akkoord",
          tekeningAkkoord: true,
          tekeningVerstuurd: "2026-10-10",
          overtijdInkoopRegels: 0,
        },
      ],
      inkoop: [
        {
          ordnr: 9001,
          lijnnr: 2,
          levnr: 77,
          leverancier: "Alu NV",
          artnr: "PROF-1",
          omschrijving: "Profiel",
          teLeveren: 12,
          datum: "2026-10-15",
          datumSoort: "inkoop-leverdatum",
          gewijzigd: false,
          overtijd: true,
          bonnr: 500,
          blijnnr: 1,
          klant: "Klant A",
          projectDatum: "2026-10-12",
          overschrijdtProject: true,
          ambigueKoppeling: false,
          lakImpact: true,
          lakBehandeling: "RAL 9005",
        },
      ],
      productie: [
        {
          bonnr: 500,
          lijnnr: 3,
          groepnr: null,
          klnr: 10,
          klant: "Klant A",
          artnr: "SAM-1",
          omschrijving: "Armatuur",
          teLeveren: 5,
          datum: "2026-10-28",
          datumSoort: "productie-leverdatum",
          stempel: "O",
          lockId: "",
          voorbewerking: true,
        },
      ],
      leveringen: [
        {
          subBron: "pakbon",
          paknr: 700,
          leveringNr: null,
          bonnr: 500,
          klnr: 10,
          klant: "Klant A",
          referentie: "Project X",
          datum: "2026-10-29",
          datumSoort: "verzending-datum",
          stempel: "O",
          validatie: true,
          afgehaald: false,
          afgehaaldDatum: null,
          compleet: true,
          plaatsingWijze: "",
          opm: "",
        },
        ...[701, 702].map((leveringNr) => ({
          subBron: "afleveringsnota",
          paknr: 700,
          leveringNr,
          bonnr: null,
          klnr: 10,
          klant: "Klant A",
          referentie: "",
          datum: "2026-10-29",
          datumSoort: "afleveringsnota-datum",
          stempel: "V",
          validatie: true,
          afgehaald: false,
          afgehaaldDatum: null,
          compleet: false,
          plaatsingWijze: "",
          opm: "",
        })),
      ],
      plaatsingen: [
        {
          subBron: "dossier",
          planr: 300,
          bonnr: 500,
          klnr: 10,
          klant: "Klant A",
          referentie: "Project X",
          datum: "2026-11-03",
          datumSoort: "plaatsingsdatum",
          plaatsingswijze: "Te plaatsen",
          vrtgw: "",
          medewerker: "",
          afgesloten: false,
        },
      ],
    };

    const result = fromKantoorplanning(payload);
    expect(result).toHaveLength(8);

    const [koLev, koGew, inkoop, prod, lev, nota1, nota2, plaats] = result;
    expect(koLev.datumSoort).toBe("leverdatum");
    expect(koGew.datumSoort).toBe("gewenste-deadline");
    expect(datumSoortLabel(koGew.datumSoort)).toBe("Gewenste deadline");
    expect(koLev.href).toBe("/orders/500");
    expect(koLev.labels?.map((l) => l.text)).toContain("Tekening verstuurd");

    expect(inkoop.href).toBe("/bestellingen/9001");
    expect(inkoop.secondaryLink).toEqual({ label: "Bon 500", href: "/orders/500" });
    expect(inkoop.aantal).toBe(12);
    expect(inkoop.labels?.map((l) => l.text)).toEqual([
      "Te laat",
      "Impact op order",
      "Impact op lak (RAL 9005)",
    ]);

    expect(prod.href).toBe("/orders/500");
    expect(prod.aantal).toBe(5);
    expect(lev.href).toBe("/pakbonnen/700");
    expect(plaats.href).toBe("/plaatsingen/300");

    expect.soft(koLev.omschrijving).toBe("Gewenste deadline: 2026-12-25");
    expect.soft(koGew.omschrijving).toBe("Beloofde leverdatum: 2024-10-11");
    expect.soft(nota1.key).not.toBe(nota2.key);

    const withoutCrossDate = [
      { ...payload.klantorders[0], gewensteDatum: null },
      { ...payload.klantorders[1], leverdatum: null },
    ];
    const withoutCrossDateRows = fromKantoorplanning({ ...payload, klantorders: withoutCrossDate });
    expect(withoutCrossDateRows.slice(0, 2).map((row) => row.omschrijving)).toEqual(["", ""]);
  });
});

describe("fromLak", () => {
  const base = {
    artnr: "ALU1",
    omschrijving: "Profiel",
    behandeling: "ANO-BRONS",
    groepeerKleur: "",
    klant: "Acme",
    bonnr: 200,
    lijnnr: 1,
    prodLijnnr: null,
    groepnr: 1,
    aantal: 6,
    status: "Nog te bestellen",
    deadline: "2026-10-30",
  } as unknown as LakproductieItem;

  it("skips min-max-voorraad rows and uses deadline + kleur fallback", () => {
    const items = [
      { ...base, bron: "lopende-orders" },
      { ...base, bron: "lopende-productielijnen", prodLijnnr: 2, groepeerKleur: "ANO · Brons" },
      { ...base, bron: "min-max-voorraad", bonnr: null, klant: null, deadline: null },
    ] as LakproductieItem[];

    const result = fromLak(items);
    expect(result).toHaveLength(2);
    expect(result[0]).toMatchObject({
      afdeling: "lak",
      bonnr: 200,
      datum: "2026-10-30",
      kleur: "ANO-BRONS",
      status: "Nog te bestellen",
    });
    expect(result[1].kleur).toBe("ANO · Brons");
    expect(result[0].key).not.toBe(result[1].key);
  });
});

describe("groupByWeek", () => {
  it("puts overdue first, then weeks ascending, undated last", () => {
    const groups = groupByWeek(
      [
        entry({ bonnr: 5, datum: null }),
        entry({ bonnr: 4, datum: "2026-11-09" }),
        entry({ bonnr: 3, datum: "2026-10-27" }),
        entry({ bonnr: 2, datum: "2026-10-22" }),
        entry({ bonnr: 1, datum: "2026-10-21" }),
        entry({ bonnr: 6, datum: "2026-10-25" }),
      ],
      TODAY
    );

    expect(groups.map((g) => [g.label, g.range, g.tone])).toEqual([
      ["Achterstallig", null, "overdue"],
      ["Deze week (week 43)", "19/10 - 25/10", "current"],
      ["Volgende week (week 44)", "26/10 - 01/11", "normal"],
      ["Week 46", "09/11 - 15/11", "normal"],
      ["Geen datum", null, "none"],
    ]);
    expect(groups[1].entries.map((e) => e.bonnr)).toEqual([2, 6]);
  });

  it("sorts within a week by datum, then bonnr", () => {
    const [week] = groupByWeek(
      [
        entry({ bonnr: 9, datum: "2026-10-24" }),
        entry({ bonnr: 8, datum: "2026-10-23", afdeling: "lak" }),
        entry({ bonnr: 7, datum: "2026-10-24" }),
      ],
      TODAY
    );
    expect(week.entries.map((e) => e.bonnr)).toEqual([8, 7, 9]);
  });

  it("returns no groups for no entries", () => {
    expect(groupByWeek([], TODAY)).toEqual([]);
  });
});
