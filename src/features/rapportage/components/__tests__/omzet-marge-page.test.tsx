import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as api from "@/lib/api/rapportage";
import { OmzetMargePage } from "../omzet-marge-page";
import * as csv from "../omzet-marge-csv";

const amounts = {
  aantal: "-1.0000000000", omzet: "-9007199254740993.0123456789",
  kost: "-1.0000000000", marge: "-9007199254740992.0123456789", margePct: "99.9930000000",
};
const exact: api.OmzetMargeResponse = {
  exactTotaal: true, munt: "EUR", waarschuwingen: [], totalen: amounts,
  regels: [{
    facnr: 1234567, lijnnr: 2, klnr: 42, creditnota: true, datum: "2026-12-01",
    groep: "LAMP", vrtgw: "A", naam: "=Voorbeeld", artnr: "A/1", omschrijving: 'Lamp; "wit"',
    ...amounts,
  }],
};
const blocked: api.OmzetMargeResponse = {
  exactTotaal: false, munt: null, totalen: null, regels: [],
  waarschuwingen: ["Onbekende bronwaarde voor omzet of kost (document 1234567, regel 2)."],
};

function submitPeriod() {
  fireEvent.change(screen.getByLabelText("Factuurdatum van"), { target: { value: "2026-12-01" } });
  fireEvent.change(screen.getByLabelText("Factuurdatum tot en met"), { target: { value: "2026-12-07" } });
  fireEvent.click(screen.getByRole("button", { name: "Toon overzicht" }));
}

afterEach(() => vi.restoreAllMocks());

describe("Omzet en marge", () => {
  it("sends the V12 filters, keeps exact decimals and links the three entities", async () => {
    const request = vi.spyOn(api, "getOmzetMarge").mockResolvedValue(exact);
    render(<OmzetMargePage />);
    fireEvent.change(screen.getByLabelText("Klantnummer"), { target: { value: "42" } });
    fireEvent.change(screen.getByLabelText("Vertegenwoordiger (code)"), { target: { value: "A" } });
    fireEvent.change(screen.getByLabelText("Artikelnummer begint met"), { target: { value: "A/" } });
    fireEvent.change(screen.getByLabelText("Artikelgroepen (kommagescheiden codes)"), { target: { value: "LAMP, FUR " } });
    fireEvent.change(screen.getByLabelText("Marge per regel"), { target: { value: "kost" } });
    submitPeriod();

    expect(await screen.findByText("-9.007.199.254.740.993,0123456789 EUR")).toBeVisible();
    expect(request).toHaveBeenCalledWith({
      datumVan: "2026-12-01", datumTot: "2026-12-07", klnr: "42", vrtgw: "A",
      voorzetsel: "A/", groepen: "LAMP,FUR", margeOpAankoop: true,
    });
    const table = within(screen.getByRole("table"));
    expect(table.getByRole("link", { name: "Creditnota 1234567" })).toHaveAttribute("href", "/facturatie/1234567");
    expect(table.getByRole("link", { name: "42 =Voorbeeld" })).toHaveAttribute("href", "/klanten/42");
    expect(table.getByRole("link", { name: "A/1" })).toHaveAttribute("href", "/voorraad/A%2F1");
  });

  it("shows export progress and a completion popup for the loaded selection", async () => {
    vi.spyOn(api, "getOmzetMarge").mockResolvedValue(exact);
    const download = vi.spyOn(csv, "downloadOmzetMargeCsv").mockImplementation(() => {});
    render(<OmzetMargePage />);
    fireEvent.change(screen.getByLabelText("Marge per regel"), { target: { value: "kost" } });
    submitPeriod();
    await screen.findByRole("table");
    fireEvent.change(screen.getByLabelText("Marge per regel"), { target: { value: "omzet" } });
    fireEvent.click(screen.getByRole("button", { name: "Exporteren (CSV)" }));
    expect(screen.getByRole("button", { name: "CSV wordt voorbereid…" })).toBeDisabled();
    expect(await screen.findByRole("dialog", { name: "CSV gedownload" })).toBeVisible();
    expect(download).toHaveBeenCalledWith(exact, "omzet-marge-2026-12-01-2026-12-07.csv", true);
  });

  it("does not show or export incomplete totals", async () => {
    vi.spyOn(api, "getOmzetMarge").mockResolvedValueOnce(exact).mockResolvedValueOnce(blocked);
    render(<OmzetMargePage />);
    submitPeriod();
    await screen.findByRole("table");
    submitPeriod();
    expect(await screen.findByRole("alert")).toHaveTextContent(blocked.waarschuwingen[0]);
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Exporteren (CSV)" })).toBeDisabled();
    expect(() => csv.buildOmzetMargeCsv(blocked, false)).toThrow(/onvolledig/);
  });

  it("exports the exact signed values and totals without formula injection", () => {
    const output = csv.buildOmzetMargeCsv(exact, false);
    expect(output).toContain(";42;'=Voorbeeld;A;A/1;\"Lamp; \"\"wit\"\"\";LAMP;EUR;");
    expect(output).toContain(";-9007199254740993.0123456789;-1.0000000000;");
    expect(output).toContain("\r\n;Totaal (marge op kost);");
  });

  it.each([[false, "omzet"], [true, "kost"]] as const)("labels the line margin basis (%s)", (basis, label) => {
    const output = csv.buildOmzetMargeCsv(exact, basis);
    expect(output.split("\r\n")[0]).toMatch(new RegExp(`;Marge % per regel \\(op ${label}\\)$`));
    expect(output).toContain("\r\n;Totaal (marge op kost);");
  });
});
