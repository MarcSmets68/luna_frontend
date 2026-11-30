import { describe, expect, it } from "vitest";
import type { LakorderOpvolgingResponse } from "@/lib/api/lakproductie";
import { maakLakordersWerklijsten, mapLakorderOpvolging } from "../../lakorder-werklijst";

const bron = {
  bonnr: 62121,
  blijnnr: 10,
  productielijnnr: null,
  artnr: "LAK-VP-027",
  omschrijving: null,
  leverancier: "Kempen Coating",
  behandeling: "POEDERLAK",
  kleurTechniekAfwerking: null,
  openSaldo: null,
};

const behoefte = { ...bron, productiedeadline: null, status: null, relatieTotKlantorderregel: null };
const inkoop = {
  ...bron, ordnr: 84012, ordlijnnr: 10, bestellingsdatum: "2026-11-20",
  beloofdeLeverdatum: null, ontvangen: null, externeStap: null,
};

const payload = {
  teBestellen: [behoefte, { ...behoefte, productielijnnr: 20 }],
  besteld: [inkoop, { ...inkoop, ordlijnnr: 20 }, { ...inkoop, ordnr: 84013, productielijnnr: 20 }],
} satisfies LakorderOpvolgingResponse;

describe("Lakorder follow-up API mapping", () => {
  it("keeps a production and order line separate and shows the uncertain relationship", () => {
    const mapped = mapLakorderOpvolging(payload);
    expect(mapped.teBestellen).toEqual({
      "lopende-orders:62121 / 10": expect.objectContaining({
        bron: "lopende-orders", bronreferentie: "62121 / 10", omschrijving: "Onbekend",
        productiedeadline: null, openSaldo: null, status: null,
      }),
      "lopende-productielijnen:62121 / 10 / 20": expect.objectContaining({
        bron: "lopende-productielijnen", bronreferentie: "62121 / 10 / 20", relatieTotKlantorderregel: null,
      }),
    });
    expect(mapped.teBestellen["lopende-orders:62121 / 10"]).not.toHaveProperty("relatieTotKlantorderregel");
  });

  it("keeps separate purchase keys and never uses order date as promised delivery", () => {
    const mapped = mapLakorderOpvolging(payload);
    expect(Object.keys(mapped.besteld)).toEqual(["84012:10", "84012:20", "84013:10"]);
    expect(mapped.besteld["84013:10"]).toMatchObject({
      inkoopreferentie: "84013 / 10", bronreferentie: "62121 / 10 / 20",
    });
    const { besteld } = maakLakordersWerklijsten(mapped, "2026-11-30");
    expect(besteld[0]).toMatchObject({
      bestellingsdatum: "2026-11-20", beloofdeLeverdatum: null, ontvangen: null,
      externeStap: null, openSaldo: null, status: "Niet bevestigd",
    });
  });
});
