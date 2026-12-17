import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getKlantorderOverzicht, type KlantorderOverzicht } from "@/lib/api/rapportage";
import { downloadBlob } from "@/lib/export/download";
import { KlantorderOverzichtPage } from "./klantorder-overzicht-page";
import { leesSelectie, maakCsv, overzichtHref } from "./klantorder-overzicht";

vi.mock("@/lib/api/rapportage", () => ({ getKlantorderOverzicht: vi.fn() }));
vi.mock("@/lib/export/download", () => ({ downloadBlob: vi.fn() }));

const result: KlantorderOverzicht = {
  items: [{ groep: "Test", naam: "Test", klnr: 1, bonnr: 5000904, paknr: 6000123, lijnnr: 1, bedrag: 20 }],
  groepen: [{ groep: "Test", totaal: 50 }],
  aantal: 2,
  totaal: 50,
  hasMore: true,
};

beforeEach(() => vi.clearAllMocks());

describe("Klantorderoverzicht", () => {
  it("keeps applicable URL filters and does not carry them into unrelated lists", () => {
    const info = leesSelectie({
      lijst: "te-factureren", klnr: "1", datumTot: "2026-12-31", gevalideerd: "true",
      voorzetsel: "not-used", page: "3",
    });
    expect(info).toEqual({
      lijst: "te-factureren", filters: { klnr: "1", datumTot: "2026-12-31", gevalideerd: "true" }, page: 3,
    });
    expect(overzichtHref("open", info.filters)).toBe("/rapportage/klantorders?lijst=open&klnr=1");
    expect(leesSelectie({ lijst: "constructor", page: "-1" })).toEqual({ lijst: "open", filters: {}, page: 1 });
  });

  it("shows the full-selection count and totals, and links to the source records", () => {
    render(<KlantorderOverzichtPage lijst="te-factureren" filters={{ gevalideerd: "true" }} page={1} resultaat={result} />);
    expect(screen.getByText("2 regels")).toBeInTheDocument();
    expect(screen.getByText(/Totaal selectie:/)).toHaveTextContent("50,00");
    expect(screen.getByText(/Subtotaal:/)).toHaveTextContent("50,00");
    expect(screen.getByRole("checkbox", { name: "Alleen gevalideerd" })).toBeChecked();
    expect(screen.getByRole("link", { name: "Test" })).toHaveAttribute("href", "/klanten/1");
    expect(screen.getByRole("link", { name: "500.0904" })).toHaveAttribute("href", "/orders/5000904");
    expect(screen.getByRole("link", { name: "600.0123" })).toHaveAttribute("href", "/pakbonnen/6000123");
    expect(screen.getByRole("link", { name: "Volgende" })).toHaveAttribute(
      "href", "/rapportage/klantorders?lijst=te-factureren&gevalideerd=true&page=2",
    );
  });

  it("shows unknown delivery dates and links to the purchase order without inventing a total", () => {
    render(<KlantorderOverzichtPage lijst="levertijden" filters={{}} page={1} resultaat={{
      ...result, totaal: null, groepen: [], items: [{ ...result.items[0], ordnr: 3000123, levDatum: null }],
    }} />);
    expect(screen.getByRole("link", { name: "300.0123" })).toHaveAttribute("href", "/bestellingen/3000123");
    expect(screen.queryByText(/Totaal selectie:/)).not.toBeInTheDocument();
    expect(screen.getByLabelText("Leverdatum tot")).toHaveAttribute("name", "datumTot");
  });

  it("drops delivery dates on packing slip tabs but keeps them for delivery pagination", () => {
    render(<KlantorderOverzichtPage lijst="levertijden" filters={{ klnr: "1", datumTot: "2026-12-31" }}
      page={1} resultaat={result} />);
    expect(screen.getByRole("link", { name: "Nog af te halen" })).toHaveAttribute(
      "href", "/rapportage/klantorders?lijst=nog-af-te-halen&klnr=1",
    );
    expect(screen.getByRole("link", { name: "Te factureren" })).toHaveAttribute(
      "href", "/rapportage/klantorders?lijst=te-factureren&klnr=1",
    );
    expect(screen.getByRole("link", { name: "Volgende" })).toHaveAttribute(
      "href", "/rapportage/klantorders?lijst=levertijden&klnr=1&datumTot=2026-12-31&page=2",
    );
  });

  it("keeps date ranges between packing slip tabs but drops them on the delivery tab", () => {
    render(<KlantorderOverzichtPage lijst="nog-af-te-halen"
      filters={{ klnr: "1", datumVan: "2026-12-01", datumTot: "2026-12-31" }} page={1} />);
    expect(screen.getByRole("link", { name: "Te factureren" })).toHaveAttribute(
      "href", "/rapportage/klantorders?lijst=te-factureren&klnr=1&datumVan=2026-12-01&datumTot=2026-12-31",
    );
    expect(screen.getByRole("link", { name: "Levertijden" })).toHaveAttribute(
      "href", "/rapportage/klantorders?lijst=levertijden&klnr=1",
    );
  });

  it("keeps the full description available when the table truncates it", () => {
    const omschrijving = "Richtbare spot met verstelbare lens en matzwarte afwerking. ".repeat(5).trim();
    render(<KlantorderOverzichtPage lijst="open" filters={{}} page={1} resultaat={{
      ...result, items: [{ ...result.items[0], omschrijving }],
    }} />);
    expect(screen.getByTitle(omschrijving)).toHaveTextContent(omschrijving);
  });

  it("requests all filtered rows for CSV and refuses a partial response", async () => {
    const user = userEvent.setup();
    vi.mocked(getKlantorderOverzicht).mockResolvedValueOnce(result).mockResolvedValueOnce({
      ...result, hasMore: false, items: [result.items[0], { ...result.items[0], lijnnr: 2, bedrag: 30 }],
    });
    render(<KlantorderOverzichtPage lijst="te-factureren" filters={{ klnr: "1" }} page={2} resultaat={result} />);

    await user.click(screen.getByRole("button", { name: "Exporteer CSV" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("CSV kon niet worden gedownload");
    expect(downloadBlob).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Exporteer CSV" }));
    await waitFor(() => expect(downloadBlob).toHaveBeenCalledWith(expect.any(Blob), "klantorders-te-factureren.csv"));
    expect(getKlantorderOverzicht).toHaveBeenLastCalledWith("te-factureren", { klnr: "1" }, { alles: true });
  });

  it("uses a BOM, protects text formulas, and includes grouped and overall CSV amounts", () => {
    const csv = maakCsv("nog-af-te-halen", {
      ...result,
      items: [{ ...result.items[0], naam: "=FORMLA", bonnrs: [5000904, 5000905], bedrag: -15.5 }],
    });
    expect(csv).toBe(
      "\uFEFFType;Groep;Klantnr.;Klant;Pakbon;Datum;Referentie;Orders;Bedrag\r\n" +
      "Regel;Test;1;'=FORMLA;6000123;;;\"5000904, 5000905\";-15.5\r\n" +
      "Subtotaal;Test;;;;;;;50\r\n" +
      "Totaal;;;;;;;;50\r\n",
    );
  });
});
