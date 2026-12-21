import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as api from "@/lib/api/rapportage";
import * as csv from "../inventarisverschillen-csv";
import { InventarisverschillenPage } from "../inventarisverschillen-page";

const zero = "0.0000000000";
const report: api.InventarisverschillenResponse = {
  aantalLijnen: 1,
  totalen: { voorraad: zero, geteld: "2.0000000000", verschil: "-2.0000000000", waardeVerschil: "-27.2345678900" },
  regels: [{
    groep: "LAMP", artnr: "AB/1", omschrijving: "=Lamp", voorraad: zero,
    geteld: "2.0000000000", verschil: "-2.0000000000", aprijs: "13.6172839450", waardeVerschil: "-27.2345678900",
    percAantal: null, percWaarde: null, tellers: "AA,BB",
  }],
};
const empty: api.InventarisverschillenResponse = {
  aantalLijnen: 0, totalen: { voorraad: zero, geteld: zero, verschil: zero, waardeVerschil: zero }, regels: [],
};

const submit = () => fireEvent.click(screen.getByRole("button", { name: "Toon overzicht" }));
afterEach(() => vi.restoreAllMocks());

describe("Inventarisverschillen", () => {
  it("submits all filters including localized decimal input", async () => {
    const request = vi.spyOn(api, "getInventarisverschillen").mockResolvedValue(empty);
    render(<InventarisverschillenPage />);
    fireEvent.change(screen.getByLabelText("Artikelgroep (code)"), { target: { value: " LAMP " } });
    fireEvent.change(screen.getByLabelText("Artikelnummer of omschrijving"), { target: { value: "AB/" } });
    fireEvent.change(screen.getByLabelText("Min. % Aantal"), { target: { value: "1,25" } });
    fireEvent.change(screen.getByLabelText("Min. % Waarde"), { target: { value: "0.5" } });
    fireEvent.click(screen.getByRole("checkbox", { name: "Alleen verschillen" }));
    submit();
    expect(await screen.findByText("Geen getelde artikels voor deze selectie.")).toBeVisible();
    expect(request).toHaveBeenCalledWith({
      groep: "LAMP", artnr: "AB/", minPercAantal: "1.25", minPercWaarde: "0.5", alleenVerschillen: true,
    });
  });

  it("shows exact signed totals and unknown percentages, with a link to the article", async () => {
    vi.spyOn(api, "getInventarisverschillen").mockResolvedValue(report);
    render(<InventarisverschillenPage />);
    submit();
    const table = within(await screen.findByRole("table"));
    expect(table.getByRole("link", { name: "AB/1" })).toHaveAttribute("href", "/voorraad/AB%2F1");
    expect(table.getByText("AA,BB")).toBeVisible();
    expect(table.getAllByRole("cell", { name: "—" })).toHaveLength(2);
    expect(screen.getByText("-27,23456789", { selector: "dd" })).toBeVisible();
  });

  it("shows export progress and the downloaded filename", async () => {
    vi.spyOn(api, "getInventarisverschillen").mockResolvedValue(report);
    const download = vi.spyOn(csv, "downloadInventarisverschillenCsv").mockImplementation(() => {});
    render(<InventarisverschillenPage />);
    submit();
    await screen.findByRole("table");
    fireEvent.click(screen.getByRole("button", { name: "Exporteren (CSV)" }));
    expect(screen.getByRole("status")).toHaveTextContent("CSV wordt voorbereid.");
    const dialog = await screen.findByRole("dialog", { name: "CSV gedownload" });
    expect(within(dialog).getByText("inventarisverschillen.csv")).toBeVisible();
    expect(download).toHaveBeenCalledWith(report, "inventarisverschillen.csv");
  });

  it("reports load failures and disables export", async () => {
    vi.spyOn(api, "getInventarisverschillen").mockRejectedValue(new Error("Ongeldige minPercWaarde"));
    render(<InventarisverschillenPage />);
    submit();
    expect(await screen.findByRole("alert")).toHaveTextContent("Ongeldige minPercWaarde");
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Exporteren (CSV)" })).toBeDisabled();
  });

  it("shows an error dialog when the download fails and allows retry", async () => {
    vi.spyOn(api, "getInventarisverschillen").mockResolvedValue(report);
    vi.spyOn(csv, "downloadInventarisverschillenCsv").mockImplementation(() => { throw new Error("Download error"); });
    render(<InventarisverschillenPage />);
    submit();
    await screen.findByRole("table");
    fireEvent.click(screen.getByRole("button", { name: "Exporteren (CSV)" }));
    const dialog = await screen.findByRole("dialog", { name: "CSV niet gedownload" });
    expect(within(dialog).getByText("Probeer de export opnieuw.")).toBeVisible();
    fireEvent.click(within(dialog).getByRole("button", { name: "Sluiten" }));
    expect(await screen.findByRole("button", { name: "Exporteren (CSV)" })).toBeEnabled();
  });

  it("exports exact signs, blank unknowns and quoted teller IDs with the total row", () => {
    const output = csv.buildInventarisverschillenCsv(report);
    expect(output.startsWith("\uFEFFGroep;Artnr;Omschrijving;")).toBe(true);
    expect(output).toContain('\r\nLAMP;AB/1;\'=Lamp;0.0000000000;2.0000000000;-2.0000000000;-27.2345678900;;;"AA,BB";');
    expect(output).toContain("\r\n;;Totaal;0.0000000000;2.0000000000;-2.0000000000;-27.2345678900;;;;1");
    expect(csv.buildInventarisverschillenCsv(empty).split("\r\n")).toHaveLength(2);
  });
});
