import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/http";
import { getInventarisLijst, getStocklijst, type LijstArtikel } from "@/lib/api/inventaris";
import { laadStocklijstCsv } from "../stocklijst-csv";

vi.mock("@/lib/api/inventaris", () => ({ getInventarisLijst: vi.fn(), getStocklijst: vi.fn() }));

const getPage = vi.mocked(getInventarisLijst);
const getExport = vi.mocked(getStocklijst);
const artikel = {
  artnr: "A1", omschrijving: 'Éclairage; "wit"', groep: "NOMA", magazijn: "M1",
  vrij: 0, gereserveerd: 1.5, winkel: 1, extern: 0, totaalStock: 2.5,
  aprijs: null, munt: "EUR", oud: false, laatsteLijnnr: 0, lijstAantal: 2.5, lijstWaarde: null,
} satisfies LijstArtikel;
const criteria = { mode: "stock", groep: "", prefix: "" };

beforeEach(() => {
  getPage.mockReset();
  getExport.mockReset().mockRejectedValue(new ApiError(404, "Nog niet beschikbaar"));
});

describe("laadStocklijstCsv", () => {
  it("uses the one-request stocklijst, escapes the extra columns and preserves the UTF-8 degree sign", async () => {
    getExport.mockResolvedValueOnce({
      items: [{
        artnr: "A1", omschrijving: 'Éclairage 36°; "wit"', groep: "NOMA", magazijn: "M1", lijstAantal: 2.5,
        telstock: -1.25, pickingkode: "=A1", pickingkleur: "wit;zwart", extern: -0.5, winkel: 0,
      }],
    });
    const progress = vi.fn();

    const { csv, rowCount } = await laadStocklijstCsv(progress);
    expect(rowCount).toBe(1);
    expect(csv).toBe(
      '\uFEFFArtikelnr;Omschrijving;Groep;Magazijn;Totale voorraad;Telstock;Picking;Kleur;Externe stock;Winkel\r\n' +
        'A1;"Éclairage 36°; ""wit""";NOMA;M1;2,5;-1,25;\'=A1;"wit;zwart";-0,5;0',
    );
    expect(Buffer.from(csv, "utf8").includes(Buffer.from([0xc2, 0xb0]))).toBe(true);
    expect(getExport).toHaveBeenCalledTimes(1);
    expect(getPage).not.toHaveBeenCalled();
    expect(progress).not.toHaveBeenCalled();
  });

  it("keeps unavailable values blank when the dedicated endpoint is on an older backend", async () => {
    getExport.mockResolvedValueOnce({
      items: [{
        artnr: artikel.artnr, omschrijving: artikel.omschrijving, groep: artikel.groep,
        magazijn: artikel.magazijn, lijstAantal: artikel.lijstAantal,
      }],
    });
    const { csv } = await laadStocklijstCsv(vi.fn());
    expect(csv.split("\r\n")[1]).toBe('A1;"Éclairage; ""wit""";NOMA;M1;2,5;;;;;');
    expect(getPage).not.toHaveBeenCalled();
  });

  it("rejects invalid extra stock fields without falling back", async () => {
    getExport.mockResolvedValueOnce({ items: [{ ...artikel, extern: Number.NaN }] });
    await expect(laadStocklijstCsv(vi.fn())).rejects.toThrow("De stocklijst kon niet volledig worden geladen.");
    expect(getPage).not.toHaveBeenCalled();
  });

  it("rejects invalid Telstock without falling back", async () => {
    getExport.mockResolvedValueOnce({ items: [{ ...artikel, telstock: Number.POSITIVE_INFINITY }] });
    await expect(laadStocklijstCsv(vi.fn())).rejects.toThrow("De stocklijst kon niet volledig worden geladen.");
    expect(getPage).not.toHaveBeenCalled();
  });

  it("does not fall back when the new endpoint fails with a status other than 404", async () => {
    getExport.mockRejectedValueOnce(new ApiError(500, "Backend niet beschikbaar"));
    await expect(laadStocklijstCsv(vi.fn())).rejects.toThrow("Backend niet beschikbaar");
    expect(getPage).not.toHaveBeenCalled();
  });

  it("rejects an incomplete response from the new endpoint without falling back", async () => {
    getExport.mockResolvedValueOnce({
      items: [artikel, { ...artikel, lijstAantal: undefined! }],
    });
    const progress = vi.fn();
    await expect(laadStocklijstCsv(progress)).rejects.toThrow("De stocklijst kon niet volledig worden geladen.");
    expect(getPage).not.toHaveBeenCalled();
    expect(progress).not.toHaveBeenCalled();
  });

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

    await expect(laadStocklijstCsv(progress)).resolves.toEqual({
      rowCount: 2,
      csv: '\uFEFFArtikelnr;Omschrijving;Groep;Magazijn;Totale voorraad;Telstock;Picking;Kleur;Externe stock;Winkel\r\n' +
        'A1;"Éclairage; ""wit""";NOMA;M1;2,5;;;;0;1\r\nD1;\'=tekst;NOMA;M1;7;;;;0;1',
    });
    expect(getPage.mock.calls).toEqual([
      [{ ...criteria, after: undefined }],
      [{ ...criteria, after: "B+ 5%" }],
      [{ ...criteria, after: "C2" }],
    ]);
    expect(getExport).toHaveBeenCalledTimes(1);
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
