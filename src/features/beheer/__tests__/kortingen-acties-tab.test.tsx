import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api-client";
import * as api from "@/lib/api/kortingen-beheer";
import { CodeListPage } from "../components/code-list-page";
import { KortingenActiesTab } from "../components/kortingen-acties-tab";

vi.mock("@/lib/api/kortingen-beheer", () => ({
  getBasisKortingen: vi.fn(), createBasisKorting: vi.fn(), updateBasisKorting: vi.fn(), deleteBasisKorting: vi.fn(),
  applyBasisKorting: vi.fn(), getActies: vi.fn(), createActie: vi.fn(), updateActie: vi.fn(), deleteActie: vi.fn(),
  getGlobaalKortingen: vi.fn(), copyKortingen: vi.fn(),
}));

const basis = { kode: "B/1", korting: 12.5, lijnen: ["VZ"] };
const actie = {
  artnr: "A-1", omschr: "Testarmatuur", basisVprijs: 100, vprijs: 75, vdatum: "2026-01-01", tdatum: "2026-12-31", actief: true,
};
const korting = { klnr: "101", klantNaam: "Bronklant", artnr: "VZ", artikelOmschr: "", korting: 12.5, swGroep: false };
const toepassen = { kode: basis.kode, klnr: 202, klantNaam: "Doelklant", korting: 12.5, total: 2 };
const kopie = { vanKlnr: 101, vanNaam: "Bronklant", naarKlnr: 202, naarNaam: "Doelklant" };
const lijst = <T,>(items: T[], canWrite = true) => ({ items, total: items.length, canWrite });
const globaal = (canWrite = true) => ({
  ...lijst([korting, { ...korting, klnr: "PART", klantNaam: "Particulier", swGroep: true }], canWrite), limit: 50, offset: 0,
});

async function openDialog(name: string) {
  fireEvent.click(await screen.findByRole("button", { name }));
  return within(await screen.findByRole("dialog"));
}
function change(dialog: ReturnType<typeof within>, label: string, value: string) {
  fireEvent.change(dialog.getByLabelText(label), { target: { value } });
}
function click(dialog: ReturnType<typeof within>, name: string) {
  fireEvent.click(dialog.getByRole("button", { name }));
}

describe("Kortingen & Acties", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(api.getBasisKortingen).mockResolvedValue(lijst([basis]));
    vi.mocked(api.getActies).mockResolvedValue(lijst([actie]));
    vi.mocked(api.getGlobaalKortingen).mockResolvedValue(globaal());
  });

  it("is available alongside the existing tabs and can open as the default", async () => {
    const categories = [{ key: "voorwaarden", label: "Voorwaarden & Statussen" }];
    const { unmount } = render(<CodeListPage lists={[]} categories={categories} />);
    expect(screen.getByRole("tab", { name: "Voorwaarden & Statussen" })).toHaveAttribute("aria-selected", "true");
    fireEvent.click(screen.getByRole("tab", { name: "Kortingen & Acties" }));
    expect(await screen.findByRole("table", { name: "Basiskortingen" })).toBeInTheDocument();
    unmount();
    render(<CodeListPage lists={[]} categories={categories} initialCategory="kortingen-acties" />);
    expect(screen.getByRole("tab", { name: "Kortingen & Acties" })).toHaveAttribute("aria-selected", "true");
    expect(await screen.findByRole("table", { name: "Actieprijzen" })).toBeInTheDocument();
  });

  it("displays all three datasets and hides each mutation when canWrite is false", async () => {
    vi.mocked(api.getBasisKortingen).mockResolvedValue(lijst([basis], false));
    vi.mocked(api.getActies).mockResolvedValue(lijst([actie], false));
    vi.mocked(api.getGlobaalKortingen).mockResolvedValue(globaal(false));
    render(<KortingenActiesTab />);
    expect(await screen.findByText("Testarmatuur")).toBeInTheDocument();
    expect(screen.getByText("Actief")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "101" })).toHaveAttribute("href", "/klanten/101");
    expect(screen.getByText("PART")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "PART" })).not.toBeInTheDocument();
    expect(screen.getAllByText("Alleen lezen")).toHaveLength(3);
    expect(screen.queryByRole("button", { name: /toevoegen|Wijzig|Verwijder|Toepassen|Kopiëren/ })).not.toBeInTheDocument();
  });

  it("creates a basis with default percentage and adds/removes prefixes; edits without the key", async () => {
    vi.mocked(api.createBasisKorting).mockResolvedValue(basis);
    vi.mocked(api.updateBasisKorting).mockResolvedValue(basis);
    render(<KortingenActiesTab />);
    const create = await openDialog("Basiskorting toevoegen");
    change(create, "Code", "B2");
    expect(create.getByLabelText("Korting (%)")).toHaveValue(0);
    click(create, "Voorzetsel toevoegen");
    change(create, "Voorzetsel 1", " VZ ");
    click(create, "Voorzetsel toevoegen");
    change(create, "Voorzetsel 2", "Ander");
    click(create, "Verwijder voorzetsel 2");
    click(create, "Opslaan");
    await waitFor(() => expect(api.createBasisKorting).toHaveBeenCalledWith({ kode: "B2", korting: 0, lijnen: ["VZ"] }));
    const edit = await openDialog("Wijzig B/1");
    expect(edit.getByLabelText("Code")).toHaveAttribute("readonly");
    change(edit, "Korting (%)", "15.5");
    click(edit, "Verwijder voorzetsel 1");
    click(edit, "Opslaan");
    await waitFor(() => expect(api.updateBasisKorting).toHaveBeenCalledWith(basis.kode, { korting: 15.5, lijnen: [] }));
  });

  it("requires delete confirmation and keeps the dialog open on a lock conflict", async () => {
    vi.mocked(api.deleteBasisKorting).mockRejectedValue(new ApiError(409, "Conflict", "Deze korting is in gebruik."));
    render(<KortingenActiesTab />);
    const dialog = await openDialog("Verwijder B/1");
    expect(api.deleteBasisKorting).not.toHaveBeenCalled();
    click(dialog, "Verwijderen");
    expect(await dialog.findByRole("alert")).toHaveTextContent("Deze korting is in gebruik.");
    expect(api.deleteBasisKorting).toHaveBeenCalledWith(basis.kode);
  });

  it("previews applying a basis and writes only when the confirm button is clicked", async () => {
    vi.mocked(api.applyBasisKorting)
      .mockResolvedValueOnce({ ...toepassen, confirmed: false, toCreate: 1, toSkip: 1 })
      .mockResolvedValueOnce({ ...toepassen, confirmed: true, createdCount: 1, skippedCount: 1 });
    render(<KortingenActiesTab />);
    const dialog = await openDialog("Toepassen op klant: B/1");
    change(dialog, "Klantnummer", "202");
    click(dialog, "Voorbeeld bekijken");
    expect(await dialog.findByText("Doelklant (202)")).toBeInTheDocument();
    expect(dialog.getByText(/Toe te voegen: 1 · Over te slaan: 1/)).toBeInTheDocument();
    expect(api.applyBasisKorting).toHaveBeenCalledExactlyOnceWith(basis.kode, { klnr: 202, confirm: false });
    fireEvent.submit(dialog.getByRole("button", { name: "Toepassen bevestigen" }).closest("form")!);
    expect(api.applyBasisKorting).toHaveBeenCalledTimes(1);
    click(dialog, "Toepassen bevestigen");
    expect(await screen.findByText("1 kortingen toegevoegd, 1 overgeslagen.")).toBeInTheDocument();
    expect(api.applyBasisKorting).toHaveBeenNthCalledWith(2, basis.kode, { klnr: 202, confirm: true });
    await waitFor(() => expect(api.getGlobaalKortingen).toHaveBeenCalledTimes(2));
  });

  it("warns before replacing target discounts, and changing customer requires a fresh preview", async () => {
    vi.mocked(api.copyKortingen)
      .mockResolvedValueOnce({ ...kopie, confirmed: false, bronAantal: 2, doelAantal: 3 })
      .mockResolvedValueOnce({ ...kopie, naarKlnr: 303, confirmed: false, bronAantal: 2, doelAantal: 0 })
      .mockResolvedValueOnce({ ...kopie, naarKlnr: 303, confirmed: true, deletedCount: 0, copiedCount: 2 });
    render(<KortingenActiesTab />);
    const dialog = await openDialog("Kopiëren naar klant");
    change(dialog, "Bronklantnummer", "101");
    change(dialog, "Doelklantnummer", "202");
    click(dialog, "Voorbeeld bekijken");
    expect(await dialog.findByText("Alle bestaande kortingen van de doelklant worden vervangen.")).toBeInTheDocument();
    expect(dialog.getByText(/Bronklant \(101\) · 2 kortingen/)).toBeInTheDocument();
    expect(dialog.getByText(/Doelklant \(202\) · 3 bestaande kortingen/)).toBeInTheDocument();
    click(dialog, "Aanpassen");
    change(dialog, "Doelklantnummer", "303");
    expect(dialog.queryByRole("button", { name: "Kopiëren bevestigen" })).not.toBeInTheDocument();
    click(dialog, "Voorbeeld bekijken");
    expect(await dialog.findByText(/Doelklant \(303\)/)).toBeInTheDocument();
    expect(api.copyKortingen).toHaveBeenNthCalledWith(1, { vanKlnr: 101, naarKlnr: 202, confirm: false });
    expect(api.copyKortingen).toHaveBeenNthCalledWith(2, { vanKlnr: 101, naarKlnr: 303, confirm: false });
    click(dialog, "Kopiëren bevestigen");
    expect(await screen.findByText("2 kortingen gekopieerd, 0 doelkortingen verwijderd.")).toBeInTheDocument();
    expect(api.copyKortingen).toHaveBeenNthCalledWith(3, { vanKlnr: 101, naarKlnr: 303, confirm: true });
  });

  it("shows a failed copy preview without offering confirmation", async () => {
    vi.mocked(api.copyKortingen).mockRejectedValue(new ApiError(404, "Klant niet gevonden.", "Klant niet gevonden."));
    render(<KortingenActiesTab />);
    const dialog = await openDialog("Kopiëren naar klant");
    change(dialog, "Bronklantnummer", "101");
    change(dialog, "Doelklantnummer", "999");
    click(dialog, "Voorbeeld bekijken");
    expect(await dialog.findByRole("alert")).toHaveTextContent("Klant niet gevonden.");
    expect(dialog.queryByRole("button", { name: "Kopiëren bevestigen" })).not.toBeInTheDocument();
  });

  it("creates, updates and deletes an action, rejecting reversed dates and keeping artnr immutable", async () => {
    vi.mocked(api.createActie).mockResolvedValue(actie);
    vi.mocked(api.updateActie).mockResolvedValue(actie);
    vi.mocked(api.deleteActie).mockResolvedValue({ deleted: true });
    render(<KortingenActiesTab />);
    const create = await openDialog("Actieprijs toevoegen");
    change(create, "Artikelnummer", "A-1");
    change(create, "Actieprijs (€)", "75");
    change(create, "Van", "2026-01-01");
    change(create, "Tot en met", "2025-12-31");
    click(create, "Opslaan");
    expect(await create.findByRole("alert")).toHaveTextContent("geldig datumbereik");
    expect(api.createActie).not.toHaveBeenCalled();
    change(create, "Tot en met", "2026-12-31");
    click(create, "Opslaan");
    await waitFor(() => expect(api.createActie).toHaveBeenCalledWith({
      artnr: actie.artnr, vprijs: 75, vdatum: actie.vdatum, tdatum: actie.tdatum,
    }));
    const edit = await openDialog("Wijzig A-1");
    expect(edit.getByLabelText("Artikelnummer")).toHaveAttribute("readonly");
    change(edit, "Actieprijs (€)", "70");
    click(edit, "Opslaan");
    await waitFor(() => expect(api.updateActie).toHaveBeenCalledWith(actie.artnr, {
      vprijs: 70, vdatum: actie.vdatum, tdatum: actie.tdatum,
    }));
    const remove = await openDialog("Verwijder A-1");
    click(remove, "Verwijderen");
    await waitFor(() => expect(api.deleteActie).toHaveBeenCalledWith(actie.artnr));
  });

  it("passes search and active filters, and resets the global offset when new filters are applied", async () => {
    vi.mocked(api.getActies).mockResolvedValue(lijst([]));
    vi.mocked(api.getGlobaalKortingen)
      .mockResolvedValueOnce({ ...globaal(), total: 100 })
      .mockResolvedValueOnce({ ...globaal(), total: 100, offset: 50 })
      .mockResolvedValue({ ...lijst([]), limit: 50, offset: 0 });
    render(<KortingenActiesTab />);
    expect(await screen.findByText("Geen actieprijzen gevonden.")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Zoek actieprijzen"), { target: { value: "armatuur" } });
    fireEvent.click(screen.getByRole("checkbox", { name: "Alleen actief" }));
    fireEvent.click(screen.getByRole("button", { name: "Actieprijzen zoeken" }));
    await waitFor(() => expect(api.getActies).toHaveBeenLastCalledWith({ q: "armatuur", alleenActief: true }));
    fireEvent.click(screen.getByRole("button", { name: "Volgende" }));
    await waitFor(() => expect(api.getGlobaalKortingen).toHaveBeenLastCalledWith(expect.objectContaining({ offset: 50 })));
    fireEvent.change(screen.getByLabelText("Klant of soort"), { target: { value: "101" } });
    fireEvent.change(screen.getByLabelText("Artikel of voorzetsel"), { target: { value: "VZ" } });
    fireEvent.change(screen.getByLabelText("Zoek kortingen"), { target: { value: "Lampen" } });
    fireEvent.change(screen.getByLabelText("Groepskorting"), { target: { value: "false" } });
    fireEvent.click(screen.getByRole("button", { name: "Kortingen zoeken" }));
    expect(await screen.findByText("Geen klantkortingen gevonden.")).toBeInTheDocument();
    expect(api.getGlobaalKortingen).toHaveBeenLastCalledWith({ klnr: "101", artnr: "VZ", q: "Lampen", swGroep: "false", limit: 50, offset: 0 });
  });

  it("shows a load error and allows retrying to an empty writable list", async () => {
    vi.mocked(api.getBasisKortingen)
      .mockRejectedValueOnce(new ApiError(500, "Lijst niet beschikbaar.", "Lijst niet beschikbaar."))
      .mockResolvedValueOnce(lijst([]));
    render(<KortingenActiesTab />);
    const error = await screen.findByRole("alert");
    expect(error).toHaveTextContent("Lijst niet beschikbaar.");
    click(within(error), "Opnieuw proberen");
    expect(await screen.findByText("Geen basiskortingen gevonden.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Basiskorting toevoegen" })).toBeEnabled();
  });
});

describe("P3 PASOE requests", () => {
  it("singly encodes fallback keys, filters, and both preview routes", async () => {
    const real = await vi.importActual<typeof api>("@/lib/api/kortingen-beheer");
    const fetchMock = vi.fn(async () => new Response("{}"));
    vi.stubGlobal("fetch", fetchMock);
    try {
      for (const key of ["A/B", "A\\B", "A;B", ".", "..", "A\tB"]) {
        await real.deleteBasisKorting(key);
        await real.deleteActie(key);
        await real.applyBasisKorting(key, { klnr: 101, confirm: false });
        const encoded = encodeURIComponent(key);
        expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining(`/korting/basis?kode=${encoded}`), expect.objectContaining({ method: "DELETE" }));
        expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining(`/actie?artnr=${encoded}`), expect.objectContaining({ method: "DELETE" }));
        expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining(`/korting/basis/toepassen?kode=${encoded}`), expect.objectContaining({
          method: "POST", body: '{"klnr":101,"confirm":false}',
        }));
      }
      await real.updateActie("A+ 1", { vprijs: 0, vdatum: "2026-01-01", tdatum: "2026-01-01" });
      await real.getGlobaalKortingen({ q: "A + B", offset: 0 });
      await real.copyKortingen({ vanKlnr: 101, naarKlnr: 202, confirm: false });
      expect(fetchMock).toHaveBeenCalledWith(expect.stringMatching(/\/actie\/A%2B%201$/), expect.objectContaining({ method: "PUT" }));
      expect(fetchMock).toHaveBeenCalledWith(expect.stringMatching(/\/korting\?q=A%20%2B%20B&offset=0$/), expect.objectContaining({ method: "GET" }));
      expect(fetchMock).toHaveBeenCalledWith(expect.stringMatching(/\/korting\/kopieer$/), expect.objectContaining({
        method: "POST", body: '{"vanKlnr":101,"naarKlnr":202,"confirm":false}',
      }));
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
