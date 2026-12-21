import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as api from "@/lib/api/rapportage";
import { RecupelAangiftePage } from "../recupel-aangifte-page";
import * as csv from "../recupel-aangifte-csv";

const exact: api.RecupelAangifteResponse = {
  exactTotaal: true,
  waarschuwingen: [],
  munt: "EUR",
  storten: {
    categorieen: [
      {
        categorie: "1.1",
        omschrijving: "Verlichtingstoestellen",
        regels: 2,
        aantal: "3.0000000000",
        recupel: "0.6000000000",
      },
    ],
    regels: [
      {
        richting: "storten",
        categorie: "1.1",
        categorieOmschrijving: "Verlichtingstoestellen",
        artnr: "IMP/100",
        omschrijving: 'LED; "armatuur"',
        facnr: 2280323,
        datum: "2026-12-01",
        land: "BE",
        creditnota: false,
        klnr: 42,
        naam: "=Klant BE",
        aantal: "4.0000000000",
        recupel: "0.8000000000",
      },
      {
        richting: "storten",
        categorie: "1.1",
        categorieOmschrijving: "Verlichtingstoestellen",
        artnr: "IMP/100",
        omschrijving: 'LED; "armatuur"',
        facnr: 2280324,
        datum: "2026-12-02",
        land: "BE",
        creditnota: true,
        klnr: 42,
        naam: "=Klant BE",
        aantal: "-1.0000000000",
        recupel: "-0.2000000000",
      },
    ],
    totaal: { regels: 2, aantal: "3.0000000000", recupel: "0.6000000000" },
  },
  vorderen: {
    categorieen: [
      {
        categorie: "1.1",
        omschrijving: "Verlichtingstoestellen",
        regels: 1,
        aantal: "2.0000000000",
        recupel: "0.4000000000",
      },
    ],
    regels: [
      {
        richting: "vorderen",
        categorie: "1.1",
        categorieOmschrijving: "Verlichtingstoestellen",
        artnr: "BEL-200",
        omschrijving: "Inbouwspot",
        facnr: 2280325,
        datum: "2026-12-03",
        land: "NL",
        creditnota: false,
        klnr: 99,
        naam: "Klant NL",
        aantal: "2.0000000000",
        recupel: "0.4000000000",
      },
    ],
    totaal: { regels: 1, aantal: "2.0000000000", recupel: "0.4000000000" },
  },
  nettoTeStorten: "0.2000000000",
};

const blocked: api.RecupelAangifteResponse = {
  exactTotaal: false,
  waarschuwingen: ["Voorzetsel niet gevonden voor artikel ONB-1 (document 2280323, regel 1)."],
  munt: null,
  storten: null,
  vorderen: null,
  nettoTeStorten: null,
};

function submitPeriod() {
  fireEvent.change(screen.getByLabelText("Factuurdatum van"), { target: { value: "2026-12-01" } });
  fireEvent.change(screen.getByLabelText("Factuurdatum tot en met"), { target: { value: "2026-12-07" } });
  fireEvent.click(screen.getByRole("button", { name: "Toon overzicht" }));
}

afterEach(() => vi.restoreAllMocks());

describe("Recupel-aangifte", () => {
  it("sends filters, renders exact storten/vorderen/netto totals and links entities", async () => {
    const request = vi.spyOn(api, "getRecupelAangifte").mockResolvedValue(exact);
    render(<RecupelAangiftePage />);
    fireEvent.change(screen.getByLabelText("Richting"), { target: { value: "alle" } });
    fireEvent.change(screen.getByLabelText("Recupel-categorie"), { target: { value: "1.1" } });
    fireEvent.change(screen.getByLabelText("Artikelnummer begint met"), { target: { value: "IMP" } });
    fireEvent.change(screen.getByLabelText("Landcode"), { target: { value: "be" } });
    submitPeriod();

    expect(await screen.findByText("0,20 EUR")).toBeVisible();
    expect(request).toHaveBeenCalledWith({
      datumVan: "2026-12-01",
      datumTot: "2026-12-07",
      richting: "alle",
      categorie: "1.1",
      artnr: "IMP",
      land: "BE",
    });

    const tables = screen.getAllByRole("table");
    const stortenDetail = within(tables[1]);
    expect(stortenDetail.getByRole("link", { name: "Factuur 2280323" })).toHaveAttribute("href", "/facturatie/2280323");
    expect(stortenDetail.getByRole("link", { name: "Creditnota 2280324" })).toHaveAttribute("href", "/facturatie/2280324");
    expect(stortenDetail.getAllByRole("link", { name: "42 =Klant BE" })[0]).toHaveAttribute("href", "/klanten/42");
    expect(stortenDetail.getAllByRole("link", { name: "IMP/100" })[0]).toHaveAttribute("href", "/voorraad/IMP%2F100");
  });

  it("shows export progress and a completion popup", async () => {
    vi.spyOn(api, "getRecupelAangifte").mockResolvedValue(exact);
    const download = vi.spyOn(csv, "downloadRecupelAangifteCsv").mockImplementation(() => {});
    render(<RecupelAangiftePage />);
    submitPeriod();
    await screen.findByText("0,20 EUR");
    fireEvent.click(screen.getByRole("button", { name: "Exporteren (CSV)" }));
    expect(screen.getByRole("button", { name: "CSV wordt voorbereid…" })).toBeDisabled();
    expect(await screen.findByRole("dialog", { name: "CSV gedownload" })).toBeVisible();
    expect(download).toHaveBeenCalledWith(exact, "recupel-aangifte-2026-12-01-2026-12-07.csv");
  });

  it("blocks totals and CSV export on exactTotaal false", async () => {
    vi.spyOn(api, "getRecupelAangifte").mockResolvedValueOnce(exact).mockResolvedValueOnce(blocked);
    render(<RecupelAangiftePage />);
    submitPeriod();
    await screen.findByText("0,20 EUR");
    submitPeriod();
    expect(await screen.findByRole("alert")).toHaveTextContent(blocked.waarschuwingen[0]);
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Exporteren (CSV)" })).toBeDisabled();
    expect(() => csv.buildRecupelAangifteCsv(blocked)).toThrow(/onvolledig/);
  });

  it("shows non-blocking missing-voorzetsel warnings while keeping totals and CSV export enabled", async () => {
    const withSkipped: api.RecupelAangifteResponse = {
      ...exact,
      waarschuwingen: [
        "Voorzetsel niet gevonden voor artikel blanco (document 2280077, regel 10) - artikel niet verwerkt (zoals V12).",
        "Voorzetsel niet gevonden voor artikel REC.LAMPEN (document 2280191, regel 20) - artikel niet verwerkt (zoals V12).",
      ],
    };
    vi.spyOn(api, "getRecupelAangifte").mockResolvedValue(withSkipped);
    render(<RecupelAangiftePage />);
    submitPeriod();

    expect(await screen.findByText("0,20 EUR")).toBeVisible();
    const note = screen.getByRole("note", { name: "Overgeslagen regels zonder voorzetsel" });
    expect(note).toHaveTextContent("document 2280077, regel 10");
    expect(note).toHaveTextContent("REC.LAMPEN");
    expect(screen.getByRole("button", { name: "Exporteren (CSV)" })).toBeEnabled();
  });

  it("exports signed creditnota rows, category subtotals and netto without formula injection", () => {
    const output = csv.buildRecupelAangifteCsv(exact);
    expect(output).toContain('Te storten;1.1;Verlichtingstoestellen;IMP/100;"LED; ""armatuur""";Creditnota;2280324;2026-12-02;BE;42;\'=Klant BE;EUR;-1.0000000000;-0.2000000000');
    expect(output).toContain("\r\nSubtotaal Te storten;1.1;Verlichtingstoestellen;;;;;;;;;EUR;3.0000000000;0.6000000000");
    expect(output).toContain("\r\nTotaal Te storten;;;;;;;;;;;EUR;3.0000000000;0.6000000000");
    expect(output).toContain("\r\nTotaal Terug te vorderen;;;;;;;;;;;EUR;2.0000000000;0.4000000000");
    expect(output).toContain("\r\nNetto te storten (storten - vorderen);;;;;;;;;;;EUR;;0.2000000000");
  });
});
