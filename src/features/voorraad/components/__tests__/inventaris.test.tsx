import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as api from "@/lib/api/inventaris";
import { ApiError } from "@/lib/api/http";
import { leesScannerbestand, voorraadwaarden } from "../../lib/inventaris";
import { InventarisWerkblad } from "../inventaris-werkblad";
import { VoorraadCorrectie } from "../voorraad-correctie";

vi.mock("@/lib/api/inventaris", () => ({
  getInventarisConfig: vi.fn(), getInventarisArtikel: vi.fn(), getVergelijking: vi.fn(),
  getInventarisLijst: vi.fn(), previewTelling: vi.fn(), registreerTelling: vi.fn(),
  hertel: vi.fn(), verwerkTelling: vi.fn(), corrigeerVoorraad: vi.fn(),
}));

const config = { writesEnabled: true, canTellen: true, canHertellen: true, canVerwerken: true, canCorrigeren: true };
const artikel = {
  artnr: "100%+", omschrijving: "Lamp", groep: "NOMA", magazijn: "A1", vrij: 8,
  gereserveerd: 2, winkel: 1, extern: 5, totaalStock: 16, aprijs: 10,
  munt: "EUR", oud: false, laatsteLijnnr: 42, version: "artikelversie",
};
const row = {
  ...artikel, version: "telversie", geteld: 0, verschil: 8, aantalPerc: 100, waardePerc: 100,
  review: false, tellers: [{ teller: "ABC", aantal: 0 }],
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(api.getInventarisConfig).mockResolvedValue(config);
  vi.mocked(api.getVergelijking).mockResolvedValue({ items: [row], nextAfter: "" });
  vi.mocked(api.getInventarisArtikel).mockResolvedValue(artikel);
});

describe("inventaris", () => {
  it("parses a scanner export without losing percent codes or explicit zero; rejects markers and malformed lines", () => {
    expect(leesScannerbestand('\uFEFF"100%+";0\r\n1200-1250;1,250\r\n')).toEqual([
      { scan: "100%+", aantal: 0 }, { scan: "1200-1250", aantal: 1.25 },
    ]);
    expect(() => leesScannerbestand("DELETE;0")).toThrow(/Regel 1/);
    expect(() => leesScannerbestand("123;1,1111")).toThrow(/ongeldig aantal/);
  });

  it("previews an explicit zero when writes are off and cannot confirm it", async () => {
    vi.mocked(api.getInventarisConfig).mockResolvedValue({ ...config, writesEnabled: false });
    vi.mocked(api.previewTelling).mockResolvedValue({ items: [{ ...artikel, aantal: 0, huidig: 0, nieuw: 0 }], fouten: [] });
    render(<InventarisWerkblad defaultArtnr={artikel.artnr} />);
    fireEvent.change(screen.getByLabelText("Tellerlabel"), { target: { value: "ABC" } });
    fireEvent.change(screen.getByLabelText("Aantal"), { target: { value: "0" } });
    fireEvent.click(screen.getByRole("button", { name: "Regel toevoegen" }));
    fireEvent.click(screen.getByRole("button", { name: "Telling controleren" }));
    expect(await screen.findByRole("link", { name: artikel.artnr })).toHaveAttribute("href", "/voorraad/100%25%2B");
    expect(screen.getByRole("button", { name: "Telling bevestigen" })).toBeDisabled();
    expect(api.previewTelling).toHaveBeenCalledWith("ABC", [{ artnr: artikel.artnr, aantal: 0 }]);
    expect(api.registreerTelling).not.toHaveBeenCalled();
  });

  it("commits the aggregated, versioned preview only after confirmation", async () => {
    vi.mocked(api.previewTelling).mockResolvedValue({ items: [{ ...artikel, aantal: 1, huidig: 2, nieuw: 3 }], fouten: [] });
    vi.mocked(api.registreerTelling).mockResolvedValue({ opgeslagen: 1 });
    render(<InventarisWerkblad defaultArtnr={artikel.artnr} />);
    fireEvent.change(screen.getByLabelText("Tellerlabel"), { target: { value: "ABC" } });
    fireEvent.click(screen.getByRole("button", { name: "Regel toevoegen" }));
    fireEvent.click(screen.getByRole("button", { name: "Telling controleren" }));
    const confirm = await screen.findByRole("button", { name: "Telling bevestigen" });
    expect(api.registreerTelling).not.toHaveBeenCalled();
    fireEvent.click(confirm);
    expect(await screen.findByText(/Telling opgeslagen/)).toBeInTheDocument();
    expect(api.registreerTelling).toHaveBeenCalledWith("ABC", [{ artnr: artikel.artnr, aantal: 1, version: artikel.version }]);
  });

  it("keeps the count draft after a rejected write and requires a fresh preview", async () => {
    vi.mocked(api.previewTelling).mockResolvedValue({ items: [{ ...artikel, aantal: 1, huidig: 2, nieuw: 3 }], fouten: [] });
    vi.mocked(api.registreerTelling).mockRejectedValue(new ApiError(409, "Telling is gewijzigd."));
    render(<InventarisWerkblad defaultArtnr={artikel.artnr} />);
    fireEvent.change(screen.getByLabelText("Tellerlabel"), { target: { value: "ABC" } });
    fireEvent.click(screen.getByRole("button", { name: "Regel toevoegen" }));
    fireEvent.click(screen.getByRole("button", { name: "Telling controleren" }));
    fireEvent.click(await screen.findByRole("button", { name: "Telling bevestigen" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Telling is gewijzigd.");
    expect(screen.getByText(`${artikel.artnr} · 1`)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Telling bevestigen" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Telling controleren" }));
    expect(await screen.findByRole("button", { name: "Telling bevestigen" })).toBeEnabled();
    expect(api.previewTelling).toHaveBeenLastCalledWith("ABC", [{ artnr: artikel.artnr, aantal: 1 }]);
    expect(api.registreerTelling).toHaveBeenCalledTimes(1);
  });

  it("blocks replay after an unknown write outcome until explicitly unlocked or cleared", async () => {
    vi.mocked(api.previewTelling).mockResolvedValue({ items: [{ ...artikel, aantal: 1, huidig: 2, nieuw: 3 }], fouten: [] });
    vi.mocked(api.registreerTelling).mockRejectedValue(new TypeError("Connection lost"));
    render(<InventarisWerkblad defaultArtnr={artikel.artnr} />);
    fireEvent.change(screen.getByLabelText("Tellerlabel"), { target: { value: "ABC" } });
    fireEvent.click(screen.getByRole("button", { name: "Regel toevoegen" }));
    fireEvent.click(screen.getByRole("button", { name: "Telling controleren" }));
    fireEvent.click(await screen.findByRole("button", { name: "Telling bevestigen" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Uitkomst onbekend. Controleer in de vergelijking");
    expect(screen.getByText(`${artikel.artnr} · 1`)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Telling controleren" })).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Telling bevestigen" })).not.toBeInTheDocument();
    expect(api.previewTelling).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Vergelijken / hertellen" }));
    fireEvent.click(screen.getByRole("button", { name: "Laden" }));
    expect(await screen.findByRole("button", { name: "Hertellen" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Tellen", exact: true }));
    expect(screen.getByRole("button", { name: "Telling controleren" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Gecontroleerd: niet geboekt, opnieuw voorvertonen" }));
    expect(screen.getByText(`${artikel.artnr} · 1`)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Telling bevestigen" })).not.toBeInTheDocument();
    expect(api.previewTelling).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Telling controleren" }));
    expect(await screen.findByRole("button", { name: "Telling bevestigen" })).toBeEnabled();
    expect(api.previewTelling).toHaveBeenCalledTimes(2);
    expect(api.previewTelling).toHaveBeenLastCalledWith("ABC", [{ artnr: artikel.artnr, aantal: 1 }]);
    fireEvent.click(screen.getByRole("button", { name: "Telling bevestigen" }));
    expect(await screen.findByRole("button", { name: "Gecontroleerd: niet geboekt, opnieuw voorvertonen" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Invoer wissen" }));
    expect(screen.queryByText(`${artikel.artnr} · 1`)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Regel toevoegen" })).toBeEnabled();
    expect(api.registreerTelling).toHaveBeenCalledTimes(2);
  });

  it("hertelt alleen het geselecteerde artikel met de gelezen versie", async () => {
    vi.mocked(api.hertel).mockResolvedValue({ geteld: 3 });
    render(<InventarisWerkblad />);
    fireEvent.click(screen.getByRole("button", { name: "Vergelijken / hertellen" }));
    fireEvent.change(screen.getByLabelText("Groep"), { target: { value: "NOMA" } });
    fireEvent.change(screen.getByLabelText("Aantal (%)"), { target: { value: "2,5" } });
    fireEvent.click(screen.getByRole("button", { name: "Laden" }));
    fireEvent.click(await screen.findByRole("button", { name: "Hertellen" }));
    fireEvent.change(screen.getByLabelText("Nieuw geteld aantal"), { target: { value: "3" } });
    fireEvent.click(screen.getByRole("button", { name: "Hertelling bevestigen" }));
    expect(await screen.findByText(/Hertelling opgeslagen/)).toBeInTheDocument();
    expect(api.getVergelijking).toHaveBeenCalledWith(expect.objectContaining({ groep: "NOMA", aantalPerc: "2.5", waardePerc: "0" }));
    expect(api.hertel).toHaveBeenCalledWith({ artnr: artikel.artnr, version: row.version, aantal: 3 });
    expect(api.verwerkTelling).not.toHaveBeenCalled();
  });

  it("resets the recount quantity when selecting another article", async () => {
    const other = { ...row, artnr: "OTHER", version: "andere-versie", geteld: 5 };
    vi.mocked(api.getVergelijking).mockResolvedValue({ items: [row, other], nextAfter: "" });
    vi.mocked(api.hertel).mockResolvedValue({ geteld: 5 });
    render(<InventarisWerkblad />);
    fireEvent.click(screen.getByRole("button", { name: "Vergelijken / hertellen" }));
    fireEvent.click(screen.getByRole("button", { name: "Laden" }));
    const [first, second] = await screen.findAllByRole("button", { name: "Hertellen" });
    fireEvent.click(first);
    fireEvent.change(screen.getByLabelText("Nieuw geteld aantal"), { target: { value: "3" } });
    fireEvent.click(second);
    expect(screen.getByLabelText("Nieuw geteld aantal")).toHaveValue("5");
    fireEvent.click(screen.getByRole("button", { name: "Hertelling bevestigen" }));
    expect(await screen.findByText(/Hertelling opgeslagen/)).toBeInTheDocument();
    expect(api.hertel).toHaveBeenCalledExactlyOnceWith({ artnr: other.artnr, version: other.version, aantal: 5 });
  });

  it("requires confirmation to post a counted zero and clears a stale selection without retry", async () => {
    vi.mocked(api.verwerkTelling).mockRejectedValue(new ApiError(409, "Telling is gewijzigd."));
    render(<InventarisWerkblad />);
    fireEvent.click(screen.getByRole("button", { name: "Vergelijken / hertellen" }));
    fireEvent.click(screen.getByRole("button", { name: "Laden" }));
    fireEvent.click(await screen.findByRole("button", { name: "Verwerken" }));
    expect(screen.getByRole("form", { name: "Bevestiging" })).toHaveTextContent("telling 0");
    expect(api.verwerkTelling).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Voorraadboeking bevestigen" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Telling is gewijzigd.");
    expect(api.verwerkTelling).toHaveBeenCalledExactlyOnceWith({ artnr: artikel.artnr, version: row.version });
    expect(screen.queryByRole("button", { name: "Verwerken" })).not.toBeInTheDocument();
  });

  it("keeps stock-list totals separate by currency", () => {
    expect(voorraadwaarden([
      { ...artikel, lijstAantal: 16, lijstWaarde: 160 },
      { ...artikel, lijstAantal: 5, lijstWaarde: 0, oud: true },
      { ...artikel, lijstAantal: 1, lijstWaarde: 3, munt: "USD" },
    ])).toEqual([["EUR", 160], ["USD", 3]]);
  });

  it("shows a printable live winkel list with a per-currency subtotal, not a telresultaat", async () => {
    vi.mocked(api.getInventarisLijst).mockResolvedValue({ items: [{ ...artikel, lijstAantal: 1, lijstWaarde: 10 }], nextAfter: "" });
    render(<InventarisWerkblad />);
    fireEvent.click(screen.getByRole("button", { name: "Inventarislijst" }));
    fireEvent.change(screen.getByLabelText("Voorraadtype"), { target: { value: "winkel" } });
    fireEvent.click(screen.getByRole("button", { name: "Laden" }));
    expect(await screen.findByText("Waarde van geladen regels: 10 EUR")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Geladen lijst afdrukken" })).toBeEnabled();
    expect(api.getInventarisLijst).toHaveBeenCalledWith(expect.objectContaining({ mode: "winkel" }));
  });
});

describe("voorraadcorrectie", () => {
  it("opens the article from its detail action and does not enable writes without the flag", async () => {
    vi.mocked(api.getInventarisConfig).mockResolvedValue({ ...config, writesEnabled: false });
    render(<VoorraadCorrectie defaultArtnr={artikel.artnr} />);
    expect(await screen.findByRole("link", { name: artikel.artnr })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Correctie controleren" })).toBeDisabled();
    expect(api.getInventarisArtikel).toHaveBeenCalledWith({ artnr: artikel.artnr });
  });

  it("resolves a scan, rejects excessive subtraction, and supports a confirmed correction to zero", async () => {
    vi.mocked(api.corrigeerVoorraad).mockResolvedValue({ ...artikel, vrij: 0, delta: -8, laatsteLijnnr: 43 });
    render(<VoorraadCorrectie />);
    fireEvent.change(screen.getByLabelText("Artikelnummer of scan"), { target: { value: "1200" } });
    fireEvent.click(screen.getByRole("button", { name: "Artikel opzoeken" }));
    const form = await screen.findByRole("form", { name: "Correctie" });
    const button = within(form).getByRole("button", { name: "Correctie controleren" });
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.change(within(form).getByLabelText("Bewerking"), { target: { value: "-" } });
    fireEvent.change(within(form).getByLabelText("Aantal"), { target: { value: "9" } });
    fireEvent.change(within(form).getByLabelText("Reden"), { target: { value: "Magazijntelling" } });
    fireEvent.click(button);
    expect(await screen.findByRole("alert")).toHaveTextContent(/Onvoldoende vrije voorraad/);
    fireEvent.change(within(form).getByLabelText("Bewerking"), { target: { value: "=" } });
    fireEvent.change(within(form).getByLabelText("Aantal"), { target: { value: "0" } });
    fireEvent.click(button);
    expect(api.corrigeerVoorraad).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Correctie bevestigen" }));
    expect(await screen.findByText(/S-regel 43/)).toBeInTheDocument();
    expect(api.getInventarisArtikel).toHaveBeenCalledWith({ scan: "1200" });
    expect(api.corrigeerVoorraad).toHaveBeenCalledExactlyOnceWith({
      artnr: artikel.artnr, version: artikel.version, aantal: 0, type: "=", opm: "Magazijntelling", magazijn: "A1",
    });
  });
});
