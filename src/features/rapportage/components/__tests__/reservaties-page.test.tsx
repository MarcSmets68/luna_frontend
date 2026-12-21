import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as api from "@/lib/api/rapportage";
import * as csv from "../reservaties-csv";
import { ReservatiesPage } from "../reservaties-page";

const zero = "0.0000000000";
const report: api.ReservatiesResponse = {
  aantalArtikels: 2,
  aantalRegels: 1,
  totalen: { artikelGereserveerd: "3.2500000000", bonlijnGereserveerd: "-1.0000000000", verschil: "4.2500000000" },
  artikels: [
    {
      artnr: "AB/1", omschrijving: 'Lamp; "wit"', groep: "LAMP", voorraad: "9007199254740993.0123456789",
      gereserveerd: "2.2500000000", bonlijnGereserveerd: "-1.0000000000", verschil: "3.2500000000", aantalRegels: 1,
      regels: [{ bonnr: 1001, lijnnr: 2, bonDatum: "2026-12-01", klnr: 42, klantNaam: "=Voorbeeld", gereserveerd: "-1.0000000000" }],
    },
    {
      artnr: "AB-2", omschrijving: null, groep: "LAMP", voorraad: null,
      gereserveerd: "1.0000000000", bonlijnGereserveerd: zero, verschil: "1.0000000000", aantalRegels: 0, regels: [],
    },
  ],
};
const empty: api.ReservatiesResponse = {
  aantalArtikels: 0, aantalRegels: 0,
  totalen: { artikelGereserveerd: zero, bonlijnGereserveerd: zero, verschil: zero }, artikels: [],
};

const submit = () => fireEvent.click(screen.getByRole("button", { name: "Toon overzicht" }));
afterEach(() => vi.restoreAllMocks());

describe("Reservaties", () => {
  it("submits filters and links the grouped order rows to existing records", async () => {
    const request = vi.spyOn(api, "getReservaties").mockResolvedValue(report);
    render(<ReservatiesPage />);
    fireEvent.change(screen.getByLabelText("Artikelnummer begint met"), { target: { value: " AB " } });
    fireEvent.change(screen.getByLabelText("Artikelgroep (code)"), { target: { value: "LAMP" } });
    fireEvent.change(screen.getByLabelText("Klantnummer"), { target: { value: "42" } });
    fireEvent.change(screen.getByLabelText("Ordernummer"), { target: { value: "1001" } });
    submit();
    const table = within(await screen.findByRole("table"));
    expect(request).toHaveBeenCalledWith({ artnr: "AB", groep: "LAMP", klnr: "42", bonnr: "1001" });
    expect(table.getByRole("link", { name: "AB/1" })).toHaveAttribute("href", "/voorraad/AB%2F1");
    expect(table.getByRole("link", { name: "42 =Voorbeeld" })).toHaveAttribute("href", "/klanten/42");
    expect(table.getByRole("link", { name: "1001" })).toHaveAttribute("href", "/orders/1001");
    expect(table.getByText("0 bonregels")).toBeVisible();
    expect(table.getByText("9.007.199.254.740.993,0123456789")).toBeVisible();
    expect(screen.getByText("4,25")).toBeVisible();
  });

  it("exports the loaded selection with progress and a filename dialog", async () => {
    vi.spyOn(api, "getReservaties").mockResolvedValue(report);
    const download = vi.spyOn(csv, "downloadReservatiesCsv").mockImplementation(() => {});
    render(<ReservatiesPage />);
    submit();
    await screen.findByRole("table");
    fireEvent.change(screen.getByLabelText("Ordernummer"), { target: { value: "9999" } });
    fireEvent.click(screen.getByRole("button", { name: "Exporteren (CSV)" }));
    expect(screen.getByRole("status")).toHaveTextContent("CSV wordt voorbereid.");
    expect(screen.getByRole("button", { name: "CSV wordt voorbereid…" })).toBeDisabled();
    const dialog = await screen.findByRole("dialog", { name: "CSV gedownload" });
    expect(within(dialog).getByText("reservaties.csv")).toBeVisible();
    expect(download).toHaveBeenCalledWith(report, "reservaties.csv");
  });

  it("shows empty and error states without leaving a stale report exportable", async () => {
    vi.spyOn(api, "getReservaties").mockResolvedValueOnce(empty).mockRejectedValueOnce(new Error("Ongeldige bonnr"));
    render(<ReservatiesPage />);
    submit();
    expect(await screen.findByText("Geen reservaties voor deze selectie.")).toBeVisible();
    expect(screen.getAllByText("0,00", { selector: "dd" })).toHaveLength(3);
    submit();
    expect(await screen.findByRole("alert")).toHaveTextContent("Ongeldige bonnr");
    expect(screen.getByRole("button", { name: "Exporteren (CSV)" })).toBeDisabled();
  });

  it("exports separate article and order rows, exact signed amounts, totals and safe text", () => {
    const output = csv.buildReservatiesCsv(report);
    expect(output.startsWith("\uFEFFType;Artnr;")).toBe(true);
    expect(output).toContain('\r\nArtikel;AB/1;"Lamp; ""wit""";LAMP;9007199254740993.0123456789;');
    expect(output).toContain("\r\nBonregel;AB/1;;;;;;;;1001;2;2026-12-01;42;'=Voorbeeld;-1.0000000000;");
    expect(output).toContain("\r\nArtikel;AB-2;;LAMP;;");
    expect(output).toContain("\r\nTotaal;;;;;3.2500000000;-1.0000000000;4.2500000000;1;;;;;;;2");
    expect(csv.buildReservatiesCsv(empty).split("\r\n")).toHaveLength(2);
  });
});
