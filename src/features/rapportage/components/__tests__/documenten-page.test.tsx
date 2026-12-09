import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DocumentenPage } from "../documenten-page";
import * as api from "@/lib/api/documenten";

vi.mock("@/lib/api/documenten", async (importOriginal) => ({
  ...(await importOriginal<typeof api>()),
  getDocumentWerklijst: vi.fn(),
  getDocumentPreview: vi.fn(),
  getDocumentPdf: vi.fn(),
}));

const sleutel = { soort: "offerte", nummer: 123, versie: 2 } as const;
const fixture: api.DocumentVoorbeeld = {
  ...sleutel,
  titel: "Offre",
  stempel: "O",
  datum: "2026-12-09",
  merk: "nomaled",
  taal: "fr",
  metPrijs: false,
  adres: ["Client"],
  leveradres: [],
  labels: { open: "Document ouvert", artikel: "Article", omschrijving: "Description", aantal: "Quantité", bedrag: "Montant", layout: "Modèles V12 manquants" },
  info: [],
  regels: [{ type: "artikel", lijn: 1, artikel: "LED-1", omschrijving: "Lampe", aantal: 3 }],
  ontbrekendeV12Layouts: ["offerte-variant"],
};

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("Documenten afdrukken", () => {
  it("opens the exact quote version from the worklist with the chosen layout and no price column", async () => {
    const user = userEvent.setup();
    vi.mocked(api.getDocumentWerklijst).mockResolvedValue({ items: [{ ...sleutel, code: "OFF", stempel: "O" }], hasMore: false });
    vi.mocked(api.getDocumentPreview).mockResolvedValue(fixture);
    render(<DocumentenPage />);

    await user.selectOptions(screen.getByLabelText("Merk"), "nomaled");
    await user.selectOptions(screen.getByLabelText("Taal"), "fr");
    await user.selectOptions(screen.getByLabelText("Prijzen"), "zonder");
    await user.click(await screen.findByRole("button", { name: "OFF 123-2" }));

    expect(api.getDocumentPreview).toHaveBeenCalledWith(expect.objectContaining(sleutel), {
      merk: "nomaled", taal: "fr", prijs: "zonder", prijsBasis: "",
    });
    const doc = within(await screen.findByRole("article", { name: "Offre" }));
    expect(doc.getByRole("heading", { name: "Offre 123-2" })).toBeVisible();
    expect(doc.getByText("Document ouvert")).toBeVisible();
    expect(doc.getByText("offerte-variant")).toBeVisible();
    expect(doc.getByText("Lampe")).toBeVisible();
    expect(doc.queryByRole("columnheader", { name: "Montant" })).not.toBeInTheDocument();
  });

  it("downloads and opens the generated PDF from the same preview options without any finalisation", async () => {
    const user = userEvent.setup();
    vi.mocked(api.getDocumentWerklijst).mockResolvedValue({ items: [], hasMore: false });
    vi.mocked(api.getDocumentPreview).mockResolvedValue(fixture);
    vi.mocked(api.getDocumentPdf).mockResolvedValue({ bestandsnaam: "offerte-123-2.pdf", mediaType: "application/pdf", base64: btoa("%PDF-1.4") });
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    const replace = vi.fn();
    vi.spyOn(window, "open").mockReturnValue({ location: { replace } } as unknown as Window);
    vi.stubGlobal("URL", Object.assign(class extends URL {}, { createObjectURL: vi.fn().mockReturnValue("blob:document"), revokeObjectURL: vi.fn() }));
    render(<DocumentenPage />);

    await user.type(screen.getByLabelText("Documentnummer"), "123");
    await user.type(screen.getByLabelText("Versie"), "2");
    await user.click(screen.getByRole("button", { name: "Voorbeeld bekijken" }));
    await user.click(await screen.findByRole("button", { name: "PDF downloaden" }));
    await user.click(screen.getByRole("button", { name: "Herdruk openen" }));

    expect(api.getDocumentPdf).toHaveBeenNthCalledWith(1, fixture, expect.objectContaining({ prijs: "" }), false);
    expect(api.getDocumentPdf).toHaveBeenNthCalledWith(2, fixture, expect.objectContaining({ prijs: "" }), true);
    expect(click.mock.instances[0]).toHaveProperty("download", "offerte-123-2.pdf");
    expect(replace).toHaveBeenCalledWith("blob:document");
    expect(screen.queryByRole("button", { name: /definitief|verwerken/i })).not.toBeInTheDocument();
  });
});
