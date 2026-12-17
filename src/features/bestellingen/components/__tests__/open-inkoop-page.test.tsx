import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { OpenInkoopPage } from "../open-inkoop-page";
import { openInkoopCsv } from "../../lib/open-inkoop-csv";
import type { InkoopLeverancier } from "@/lib/api/open-inkoop";

const { push, download } = vi.hoisted(() => ({ push: vi.fn(), download: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/lib/export/download", () => ({ downloadBlob: download }));

const leveranciers: InkoopLeverancier[] = [{
  levnr: 272, naam: "Lumière; België", totaal: 22, munt: "EUR",
  regels: [
    { ordnr: 1234567, lijnnr: 1, artnr: "A+1", omschrijving: "=Armatuur",
      besteldatum: "2026-12-01", leverdatum: null, teLeveren: 3, prijs: 10, bedrag: 27, munt: "EUR" },
    { ordnr: 1234567, lijnnr: 2, artnr: "B-1", omschrijving: "Correctie",
      besteldatum: "2026-12-01", leverdatum: "2026-12-22", teLeveren: -1, prijs: 5, bedrag: -5, munt: "EUR" },
  ],
}];

describe("OpenInkoopPage", () => {
  it("displays the V12 subtotal and recorded/unknown dates, with links retaining the selection", () => {
    render(<OpenInkoopPage filters={{ mode: "open", levnr: "272" }} leveranciers={leveranciers} />);
    expect(screen.getByText("Subtotaal V12: 22,00 EUR")).toBeInTheDocument();
    expect(screen.getByText("Onbekend")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Lumière/ }).getAttribute("href")).toMatch(/^\/leveranciers\/272\?returnTo=/);
    const order = screen.getAllByRole("link", { name: "1234567" })[0];
    const href = new URL(order.getAttribute("href")!, "http://localhost");
    expect(href.pathname).toBe("/bestellingen/1234567");
    expect(href.searchParams.get("returnTo")).toBe("/bestellingen/open-inkoop?mode=open&levnr=272");
    expect(screen.queryByLabelText("Besteldatum van")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "CSV exporteren" }));
    expect(download).toHaveBeenCalledWith(expect.any(Blob), "open-inkoop-open.csv");
  });

  it("uses only the current view's filters for navigation and does not export an empty selection", () => {
    render(<OpenInkoopPage filters={{ mode: "leverancier", levnr: "272", datumVan: "2026-12-01", artnr: "A+1" }} leveranciers={[]} />);
    expect(screen.getByRole("button", { name: "CSV exporteren" })).toBeDisabled();
    expect(screen.getByRole("link", { name: "Bestellingen over tijd" })).toHaveAttribute("href",
      "/bestellingen/open-inkoop?mode=overtijd&levnr=272&datumVan=2026-12-01");
    expect(screen.getByRole("link", { name: "Open bestellingen" })).toHaveAttribute("href",
      "/bestellingen/open-inkoop?mode=open&levnr=272");
    fireEvent.change(screen.getByLabelText("Artikelnr."), { target: { value: "A&B" } });
    fireEvent.click(screen.getByRole("button", { name: "Filter toepassen" }));
    expect(push).toHaveBeenCalledWith("/bestellingen/open-inkoop?mode=leverancier&levnr=272&datumVan=2026-12-01&artnr=A%26B");
  });

  it("clears draft inputs even when there are no applied filters to change", () => {
    render(<OpenInkoopPage filters={{ mode: "leverancier" }} leveranciers={[]} />);
    const draft = [
      { label: "Leveranciersnr.", value: "272" },
      { label: "Besteldatum van", value: "2026-12-01" },
      { label: "Besteldatum tot", value: "2026-12-31" },
      { label: "Artikelnr.", value: "A+1" },
    ];
    for (const { label, value } of draft) {
      fireEvent.change(screen.getByLabelText(label), { target: { value } });
    }
    fireEvent.click(screen.getByRole("link", { name: "Wissen" }));
    for (const { label } of draft) {
      expect(screen.getByLabelText(label)).toHaveValue("");
    }
  });

  it("exports full filtered rows, blank unknown dates, safe text and the server subtotal", () => {
    const csv = openInkoopCsv("open", leveranciers);
    expect(csv).toContain(`Regel;272;"Lumière; België";1234567;1;A+1;'=Armatuur;2026-12-01;;3;10;27;EUR`);
    expect(csv).toContain(";2026-12-22;-1;5;-5;EUR");
    expect(csv).toContain(`Subtotaal;272;"Lumière; België";;;;;;;;;22;EUR`);
    expect(openInkoopCsv("leverancier", leveranciers)).not.toMatch(/Subtotaal|Stukprijs/);
  });
});
