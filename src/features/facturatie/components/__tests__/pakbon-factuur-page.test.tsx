import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PakbonFactuurPage } from "../pakbon-factuur-page";

const m = vi.hoisted(() => ({
  getKlant: vi.fn(), getKlanten: vi.fn(), bronnen: vi.fn(), proformas: vi.fn(),
  maak: vi.fn(), converteer: vi.fn(), push: vi.fn(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: m.push }) }));
vi.mock("@/lib/api/klanten", () => ({ getKlant: m.getKlant, getKlanten: m.getKlanten }));
vi.mock("@/lib/api/pakbon-factuur", () => ({
  getPakbonFactuurBronnen: m.bronnen, getPakbonProformas: m.proformas,
  maakPakbonFactuur: m.maak, converteerPakbonProforma: m.converteer,
}));

const bron = (paknr: number, restant: number) => ({
  paknr, datum: "2026-12-09", stempel: "V", munt: "EUR", btwRegime: 1, referte: "TEST",
  regels: [{ lijnnr: 1000, bonnr: 4100, omschrijving: "Lamp", restant, maximum: restant, prijs: 10, structuur: false }],
});
const config = { writesEnabled: true, proformaEnabled: true };

describe("Factuur uit pakbon", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    m.getKlant.mockResolvedValue({ klnr: 70001, naam: "Fixture klant" });
    m.bronnen.mockResolvedValue({ items: [bron(501, 5), bron(502, 1)] });
    m.proformas.mockResolvedValue({ items: [{ facnr: 71, referte: "PROF", datum: "2026-12-09", totaal: 10, munt: "EUR" }] });
  });

  it("F02/F03: collects selected source keys and observed balances; rejects quantities above the visible maximum", async () => {
    m.maak.mockResolvedValue({ facnr: 910, stempel: "V", proforma: false });
    render(<PakbonFactuurPage config={config} eersteKlant={70001} />);
    fireEvent.click(await screen.findByRole("checkbox", { name: /501.*1000/ }));
    fireEvent.click(screen.getByRole("checkbox", { name: /502.*1000/ }));
    const amount = screen.getByRole("spinbutton", { name: /501.*1000/ });
    const submit = screen.getByRole("button", { name: "Opslaan en verwerken" });
    fireEvent.change(amount, { target: { value: "6" } });
    expect(submit).toBeDisabled();
    fireEvent.change(amount, { target: { value: "2" } });
    fireEvent.click(submit);
    await waitFor(() => expect(m.push).toHaveBeenCalledWith("/facturatie/910"));
    expect(m.maak).toHaveBeenCalledExactlyOnceWith({
      klnr: 70001, verwerken: true, referte: "TEST", zonderRegelreferte: false,
      regels: [{ paknr: 501, lijnnr: 1000, restant: 5, aantal: 2 }, { paknr: 502, lijnnr: 1000, restant: 1, aantal: 1 }],
    }, false);
  });

  it("shows a conflict without retrying the write", async () => {
    m.maak.mockRejectedValue(new Error("Restant is gewijzigd."));
    render(<PakbonFactuurPage config={config} eersteKlant={70001} eerstePakbon={501} />);
    const submit = await screen.findByRole("button", { name: "Opslaan en verwerken" });
    fireEvent.click(submit);
    expect(await screen.findByRole("alert")).toHaveTextContent("Restant is gewijzigd.");
    expect(m.maak).toHaveBeenCalledTimes(1);
    expect(m.push).not.toHaveBeenCalled();
  });

  it("searches for the entered customer when clicking Zoek klant", async () => {
    render(<PakbonFactuurPage config={config} />);
    fireEvent.change(screen.getByLabelText("Klantnummer of naam"), { target: { value: "70001" } });
    fireEvent.click(screen.getByRole("button", { name: "Zoek klant" }));
    expect(await screen.findByRole("link", { name: "Fixture klant (70001)" })).toBeInTheDocument();
    expect(m.getKlant).toHaveBeenCalledExactlyOnceWith(70001);
  });

  it("bulk-selects missing lines without replacing a partial quantity", async () => {
    const pakbon = bron(501, 5);
    pakbon.regels.push({ ...pakbon.regels[0], lijnnr: 2000 });
    m.bronnen.mockResolvedValue({ items: [pakbon] });
    render(<PakbonFactuurPage config={config} eersteKlant={70001} />);
    fireEvent.click(await screen.findByRole("checkbox", { name: /501.*1000/ }));
    const amount = screen.getByRole("spinbutton", { name: /501.*1000/ });
    fireEvent.change(amount, { target: { value: "2" } });
    fireEvent.click(screen.getByRole("button", { name: "Selecteer pakbon" }));
    expect(amount).toHaveValue(2);
    expect(screen.getByRole("spinbutton", { name: /501.*2000/ })).toHaveValue(5);
  });

  it("saves the selected slip's default reference after changing slips", async () => {
    m.bronnen.mockResolvedValue({ items: [bron(501, 5), { ...bron(502, 1), referte: "TWEEDE" }] });
    m.maak.mockResolvedValue({ facnr: 910, stempel: "O", proforma: false });
    render(<PakbonFactuurPage config={config} eersteKlant={70001} eerstePakbon={501} />);
    fireEvent.click(await screen.findByRole("button", { name: "Deselecteer pakbon" }));
    expect(screen.getByLabelText("Factuurreferentie")).toHaveValue("");
    fireEvent.click(screen.getByRole("checkbox", { name: /502.*1000/ }));
    fireEvent.click(screen.getByRole("button", { name: "Opslaan" }));
    expect(m.maak).toHaveBeenCalledWith(expect.objectContaining({ referte: "TWEEDE" }), false);
  });

  it("saves the first non-blank reference in selection order", async () => {
    m.bronnen.mockResolvedValue({ items: [
      { ...bron(501, 5), referte: " " },
      { ...bron(502, 1), referte: "TWEEDE" },
      { ...bron(503, 1), referte: "DERDE" },
    ] });
    m.maak.mockResolvedValue({ facnr: 910, stempel: "O", proforma: false });
    render(<PakbonFactuurPage config={config} eersteKlant={70001} eerstePakbon={501} />);
    const referte = await screen.findByLabelText("Factuurreferentie");
    expect(referte).toHaveValue("");
    fireEvent.click(screen.getByRole("checkbox", { name: /503.*1000/ }));
    fireEvent.click(screen.getByRole("checkbox", { name: /502.*1000/ }));
    expect(referte).toHaveValue("DERDE");
    fireEvent.click(screen.getByRole("button", { name: "Opslaan" }));
    await waitFor(() => expect(m.push).toHaveBeenCalledWith("/facturatie/910"));
    expect(m.maak).toHaveBeenCalledWith(expect.objectContaining({ referte: "DERDE" }), false);
  });

  it("keeps an explicitly cleared reference when changing slips", async () => {
    render(<PakbonFactuurPage config={config} eersteKlant={70001} eerstePakbon={501} />);
    const referte = await screen.findByLabelText("Factuurreferentie");
    fireEvent.change(referte, { target: { value: "" } });
    fireEvent.click(screen.getByRole("checkbox", { name: /501.*1000/ }));
    fireEvent.click(screen.getByRole("checkbox", { name: /502.*1000/ }));
    expect(referte).toHaveValue("");
  });

  it("defaults to read-only when write config is disabled", async () => {
    render(<PakbonFactuurPage config={{ writesEnabled: false, proformaEnabled: true }} eersteKlant={70001} eerstePakbon={501} />);
    expect(await screen.findByRole("button", { name: "Opslaan en verwerken" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Omzetten naar open factuur" })).toBeDisabled();
    expect(m.maak).not.toHaveBeenCalled();
  });

  it("F08: converts by explicit proforma number without submitting packing quantities again", async () => {
    m.converteer.mockResolvedValue({ facnr: 911, stempel: "O", proforma: false });
    render(<PakbonFactuurPage config={config} eersteKlant={70001} />);
    fireEvent.click(await screen.findByRole("button", { name: "Omzetten naar open factuur" }));
    await waitFor(() => expect(m.push).toHaveBeenCalledWith("/facturatie/911"));
    expect(m.converteer).toHaveBeenCalledExactlyOnceWith(71);
    expect(m.maak).not.toHaveBeenCalled();
  });
});
