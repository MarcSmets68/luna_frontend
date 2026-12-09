import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { kopieerArtikel, maakArtikel, wijzigArtikel, type ArtikelStamdata } from "@/lib/api/artikelbeheer";
import { ArtikelBeheerFormulier } from "../artikel-beheer-formulier";

const { replace } = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));
vi.mock("@/lib/api/artikelbeheer", () => ({ kopieerArtikel: vi.fn(), maakArtikel: vi.fn(), wijzigArtikel: vi.fn() }));

const bron: ArtikelStamdata = {
  artnr: "100%.ABC", nummer: 123, revision: "snapshot",
  velden: { "omschr-n": "Armatuur", barcode: "0012345", minv: 5 },
};
const overzicht = "/voorraad?page=3";
const terug = { backHref: overzicht, overzicht };

describe("ArtikelBeheerFormulier", () => {
  it("renders an explicitly read-only form with no booking or save controls when disabled", () => {
    render(<ArtikelBeheerFormulier {...terug} mode="wijzigen" writesEnabled={false} bron={bron} />);
    expect(screen.getByText(/Alleen-lezen/)).toBeVisible();
    expect(screen.getByLabelText("Omschrijving (N)")).toHaveAttribute("readonly");
    expect(screen.queryByRole("button", { name: "Opslaan" })).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/^voorraad$|^aankoopprijs$|^besteld/i)).not.toBeInTheDocument();
  });

  it("creates a new SKU and returns to detail with the list context", async () => {
    vi.mocked(maakArtikel).mockResolvedValueOnce({ ...bron, artnr: "NIEUW" });
    render(<ArtikelBeheerFormulier {...terug} mode="nieuw" writesEnabled bron={null} />);
    fireEvent.change(screen.getByLabelText("Artikelnummer"), { target: { value: "NIEUW" } });
    fireEvent.change(screen.getByLabelText("Omschrijving (N)"), { target: { value: "Nieuw artikel" } });
    fireEvent.click(screen.getByRole("button", { name: "Opslaan" }));
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/voorraad/NIEUW?returnTo=%2Fvoorraad%3Fpage%3D3"));
    expect(maakArtikel).toHaveBeenCalledWith("NIEUW", { "omschr-n": "Nieuw artikel" });
  });

  it("copies selected source fields under a new key without reusing the source barcode", async () => {
    vi.mocked(kopieerArtikel).mockResolvedValueOnce({ ...bron, artnr: "KOPIE" });
    render(<ArtikelBeheerFormulier {...terug} mode="kopie" writesEnabled bron={bron} />);
    expect(screen.getByLabelText("Omschrijving (N)")).toHaveValue("Armatuur");
    expect(screen.getByLabelText("Barcode")).toHaveValue("");
    fireEvent.change(screen.getByLabelText("Artikelnummer"), { target: { value: "KOPIE" } });
    fireEvent.click(screen.getByRole("button", { name: "Opslaan" }));
    await waitFor(() => expect(kopieerArtikel).toHaveBeenCalledWith("KOPIE", bron, {}));
  });

  it("sends only changed fields and preserves explicit zero; leaves the draft on conflict", async () => {
    vi.mocked(wijzigArtikel).mockRejectedValueOnce(new Error("Stamdata is gewijzigd."));
    render(<ArtikelBeheerFormulier {...terug} mode="wijzigen" writesEnabled bron={bron} />);
    expect(screen.getByLabelText("Artikelnummer")).toHaveAttribute("readonly");
    const minimum = screen.getByLabelText("Minimumvoorraad (grenswaarde)");
    fireEvent.change(minimum, { target: { value: "0" } });
    fireEvent.click(screen.getByRole("button", { name: "Opslaan" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Stamdata is gewijzigd.");
    expect(wijzigArtikel).toHaveBeenCalledWith(bron, { minv: 0 });
    expect(minimum).toHaveValue(0);
  });
});
