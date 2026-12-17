import { beforeEach, describe, expect, it, vi } from "vitest";
import { getInventarisLijst, type LijstArtikel } from "@/lib/api/inventaris";
import { laadStocklijstCsv } from "../stocklijst-csv";

vi.mock("@/lib/api/inventaris", () => ({ getInventarisLijst: vi.fn() }));

const getPage = vi.mocked(getInventarisLijst);
const artikel = {
  artnr: "A1", omschrijving: 'Éclairage; "wit"', groep: "NOMA", magazijn: "M1",
  vrij: 0, gereserveerd: 1.5, winkel: 1, extern: 0, totaalStock: 2.5,
  aprijs: null, munt: "EUR", oud: false, laatsteLijnnr: 0, lijstAantal: 2.5, lijstWaarde: null,
} satisfies LijstArtikel;
const criteria = { mode: "stock", groep: "", prefix: "" };

beforeEach(() => getPage.mockReset());

describe("laadStocklijstCsv", () => {
  it("loads every cursor, counts loaded rows and serializes only positive stock", async () => {
    getPage
      .mockResolvedValueOnce({ items: [artikel, { ...artikel, artnr: "B+ 5%", lijstAantal: 0 }], nextAfter: "B+ 5%" })
      .mockResolvedValueOnce({
        items: [
          { ...artikel, artnr: "C1", lijstAantal: -3 },
          { ...artikel, artnr: "C2", lijstAantal: null },
        ],
        nextAfter: "C2",
      })
      .mockResolvedValueOnce({ items: [{ ...artikel, artnr: "D1", omschrijving: "=tekst", lijstAantal: 7 }], nextAfter: "" });
    const progress = vi.fn();

    await expect(laadStocklijstCsv(progress)).resolves.toBe(
      '\uFEFFArtikelnr;Omschrijving;Groep;Magazijn;Totale voorraad\r\nA1;"Éclairage; ""wit""";NOMA;M1;2,5\r\nD1;\'=tekst;NOMA;M1;7',
    );
    expect(getPage.mock.calls).toEqual([
      [{ ...criteria, after: undefined }],
      [{ ...criteria, after: "B+ 5%" }],
      [{ ...criteria, after: "C2" }],
    ]);
    expect(progress.mock.calls).toEqual([[2], [4], [5]]);
  });

  it("rejects when a later page fails instead of returning a partial CSV", async () => {
    getPage
      .mockResolvedValueOnce({ items: [artikel], nextAfter: "A1" })
      .mockRejectedValueOnce(new Error("Backend niet beschikbaar"));
    await expect(laadStocklijstCsv(vi.fn())).rejects.toThrow("Backend niet beschikbaar");
  });

  it("rejects a repeated cursor instead of looping indefinitely", async () => {
    getPage.mockResolvedValue({ items: [artikel], nextAfter: "A1" });
    await expect(laadStocklijstCsv(vi.fn())).rejects.toThrow("De stocklijst kon niet volledig worden geladen.");
    expect(getPage).toHaveBeenCalledTimes(2);
  });
});
