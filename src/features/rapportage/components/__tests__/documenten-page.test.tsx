import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DocumentenPage } from "../documenten-page";
import * as api from "@/lib/api/documenten";
import { ApiError } from "@/lib/api/http";

vi.mock("@/lib/api/documenten", async (importOriginal) => ({
  ...(await importOriginal<typeof api>()),
  getDocumentWerklijst: vi.fn(),
  getDocumentPreview: vi.fn(),
  getDocumentPdf: vi.fn(),
  getDocumentenConfig: vi.fn(),
  getOpvolglijst: vi.fn(),
  getAanmaningSelectie: vi.fn(),
  registreerAanmaning: vi.fn(),
  finaliseerHandelsdocument: vi.fn(),
  finaliseerOrderbevestiging: vi.fn(),
  boekAfkeur: vi.fn(),
  getAfkeurConfig: vi.fn(),
  getAfkeurRappel: vi.fn(),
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
const order = { ...fixture, soort: "orderbevestiging", titel: "Orderbevestiging", versie: 0 } as const;
const afkeur = { ...fixture, soort: "afkeurrapport", titel: "Afkeurrapport", versie: 0 } as const;
const reminder = { ...fixture, soort: "aanmaning", titel: "Aanmaning", nummer: 11790, versie: 0, taal: "nl" } as const;
const belrij = { nummer: 91001, klnr: 11790, naam: "ZTEST", bedrag: 98, saldo: 98, datum: "2026-12-01", swProforma: false, kanRegistrerenAanmaning: true };

async function openHerinnering(enabled: boolean) {
  const user = userEvent.setup();
  vi.mocked(api.getDocumentWerklijst).mockResolvedValue({ items: [], hasMore: false });
  vi.mocked(api.getOpvolglijst).mockResolvedValueOnce({ items: [belrij], hasMore: false })
    .mockResolvedValue({ items: [], hasMore: false });
  vi.mocked(api.getDocumentPreview).mockResolvedValue(reminder);
  vi.mocked(api.getDocumentenConfig).mockResolvedValue({ aanmaningWritesEnabled: enabled });
  vi.mocked(api.getAanmaningSelectie).mockResolvedValue({ selectie: "snapshot" });
  render(<DocumentenPage />);
  await user.click(screen.getByRole("button", { name: "Bellijst" }));
  const lijst = within(screen.getByRole("region", { name: "Bellijst" }));
  await user.click(await lijst.findByRole("button", { name: "Voorbeeld bekijken" }));
  return { user, lijst };
}

async function openOrder(user: ReturnType<typeof userEvent.setup>) {
  await user.selectOptions(screen.getByLabelText("Documenttype"), "orderbevestiging");
  await user.type(screen.getByLabelText("Documentnummer"), "123");
  await user.click(screen.getByRole("button", { name: "Voorbeeld bekijken" }));
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("Documenten afdrukken", () => {
  it("registers only after the dispatch checkbox and refreshes preview and bellijst", async () => {
    vi.mocked(api.registreerAanmaning).mockResolvedValue({ klnr: 11790, niveau: 1, bijgewerkt: 1 });
    const { user, lijst } = await openHerinnering(true);
    const confirmatie = await screen.findByRole("checkbox", { name: "Ik bevestig dat de aanmaning al verzonden is." });
    const registreer = screen.getByRole("button", { name: "Aanmaning registreren" });
    expect(registreer).toBeDisabled();
    expect(api.registreerAanmaning).not.toHaveBeenCalled();
    await user.click(confirmatie);
    await user.click(registreer);
    expect(await screen.findByText("Aanmaning 1 geregistreerd voor klant 11790.")).toBeVisible();
    expect(api.registreerAanmaning).toHaveBeenCalledExactlyOnceWith(11790, { facnr: 91001, niveau: 1 }, "snapshot");
    expect(await lijst.findByText("Geen resultaten voor deze fase.")).toBeVisible();
    expect(api.getDocumentPreview).toHaveBeenCalledTimes(2);
  });

  it("leaves registration disabled when the feature flag is off", async () => {
    await openHerinnering(false);
    expect(await screen.findByText("Aanmaningen registreren is uitgeschakeld.")).toBeVisible();
    expect(screen.getByRole("button", { name: "Aanmaning registreren" })).toBeDisabled();
    expect(api.getAanmaningSelectie).not.toHaveBeenCalled();
    expect(api.registreerAanmaning).not.toHaveBeenCalled();
  });

  it("keeps ineligible bellijst rows visible without a registration entry point", async () => {
    const user = userEvent.setup();
    vi.mocked(api.getDocumentWerklijst).mockResolvedValue({ items: [], hasMore: false });
    vi.mocked(api.getOpvolglijst).mockResolvedValue({ items: [{ ...belrij, kanRegistrerenAanmaning: false }], hasMore: false });
    render(<DocumentenPage />);
    await user.click(screen.getByRole("button", { name: "Bellijst" }));
    const lijst = within(screen.getByRole("region", { name: "Bellijst" }));
    expect(await lijst.findByText("Factuur 91001")).toBeVisible();
    expect(lijst.queryByRole("button", { name: "Voorbeeld bekijken" })).not.toBeInTheDocument();
  });

  it("opens and pages the read-only afhaallijst", async () => {
    const user = userEvent.setup();
    const rij = { nummer: 92001, klnr: 11790, naam: "ZTEST", bedrag: 90, datum: null, plaatsing: false };
    vi.mocked(api.getDocumentWerklijst).mockResolvedValue({ items: [], hasMore: false });
    vi.mocked(api.getOpvolglijst).mockResolvedValueOnce({ items: [rij], hasMore: true })
      .mockResolvedValueOnce({ items: [], hasMore: false });
    render(<DocumentenPage />);
    await user.click(screen.getByRole("button", { name: "Afhaallijst" }));
    expect(await screen.findByText("Pakbon 92001")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Volgende pagina" }));
    expect(await screen.findByText("Geen resultaten voor deze fase.")).toBeVisible();
    expect(api.getOpvolglijst).toHaveBeenLastCalledWith("afhaallijst", 1, false, rij);
    expect(api.registreerAanmaning).not.toHaveBeenCalled();
  });

  it("does not carry planned follow-up into the bellijst's already-called filter", async () => {
    const user = userEvent.setup();
    vi.mocked(api.getDocumentWerklijst).mockResolvedValue({ items: [], hasMore: false });
    vi.mocked(api.getOpvolglijst).mockResolvedValue({ items: [], hasMore: false });
    render(<DocumentenPage />);
    await user.click(screen.getByRole("button", { name: "Bellijst" }));
    await user.click(screen.getByRole("checkbox", { name: "Ook geplande opvolging" }));
    expect(api.getOpvolglijst).toHaveBeenLastCalledWith("bellijst", 4, true, undefined);
    await user.selectOptions(screen.getByLabelText("Fase"), "1");
    expect(screen.getByRole("checkbox", { name: "Al gebeld" })).not.toBeChecked();
    expect(api.getOpvolglijst).toHaveBeenLastCalledWith("bellijst", 1, false, undefined);
  });

  it("omits the pickup filter when the new phase does not support it", async () => {
    const user = userEvent.setup();
    vi.mocked(api.getDocumentWerklijst).mockResolvedValue({ items: [], hasMore: false });
    vi.mocked(api.getOpvolglijst).mockResolvedValue({ items: [], hasMore: false });
    render(<DocumentenPage />);
    await user.click(screen.getByRole("button", { name: "Afhaallijst" }));
    await user.click(screen.getByRole("checkbox", { name: "Plaatsingen" }));
    await user.selectOptions(screen.getByLabelText("Fase"), "2");
    expect(api.getOpvolglijst).toHaveBeenLastCalledWith("afhaallijst", 2, true, undefined);
    await user.selectOptions(screen.getByLabelText("Fase"), "3");
    expect(screen.queryByRole("checkbox", { name: "Plaatsingen" })).not.toBeInTheDocument();
    expect(api.getOpvolglijst).toHaveBeenLastCalledWith("afhaallijst", 3, undefined, undefined);
    await user.selectOptions(screen.getByLabelText("Fase"), "2");
    expect(screen.getByRole("checkbox", { name: "Plaatsingen" })).not.toBeChecked();
    expect(api.getOpvolglijst).toHaveBeenLastCalledWith("afhaallijst", 2, false, undefined);
  });

  it("books afkeur only after explicit confirmation and reloads the processed preview", async () => {
    const user = userEvent.setup();
    const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
    vi.mocked(api.getDocumentWerklijst).mockResolvedValue({ items: [], hasMore: false });
    vi.mocked(api.getDocumentPreview).mockResolvedValueOnce(afkeur).mockResolvedValueOnce({ ...afkeur, stempel: "V" });
    vi.mocked(api.getAfkeurConfig).mockResolvedValue({ afkeurWritesEnabled: true });
    vi.mocked(api.boekAfkeur).mockResolvedValue({ rapnr: 123, stempel: "V", stockGeboekt: true });
    render(<DocumentenPage />);

    await user.selectOptions(screen.getByLabelText("Documenttype"), "afkeurrapport");
    await user.type(screen.getByLabelText("Rapportnummer"), "123");
    await user.click(screen.getByRole("button", { name: "Voorbeeld bekijken" }));
    const action = await screen.findByRole("button", { name: "Afkeur boeken" });
    expect(api.getAfkeurConfig).toHaveBeenCalledWith(123);
    expect(api.boekAfkeur).not.toHaveBeenCalled();
    await user.click(action);
    expect(confirm).toHaveBeenLastCalledWith(expect.stringContaining("stempel gaat van O naar V"));
    expect(api.boekAfkeur).not.toHaveBeenCalled();
    await user.click(action);
    expect(await screen.findByText("Afkeurrapport 123 is geboekt (stempel V). Voorraad afgeboekt.")).toBeVisible();
    expect(api.boekAfkeur).toHaveBeenCalledExactlyOnceWith(123);
    expect(await screen.findByRole("article", { name: "Afkeurrapport" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Afkeur boeken" })).not.toBeInTheDocument();
  });

  it("keeps writes off for a disabled report and opens the rappel with its day filter", async () => {
    const user = userEvent.setup();
    vi.mocked(api.getDocumentWerklijst).mockResolvedValue({ items: [], hasMore: false });
    vi.mocked(api.getDocumentPreview).mockResolvedValueOnce(afkeur)
      .mockResolvedValueOnce({ ...afkeur, nummer: 124, titel: "Rappel afkeurrapport", stempel: "V", rappel: true });
    vi.mocked(api.getAfkeurConfig).mockResolvedValue({ afkeurWritesEnabled: false });
    vi.mocked(api.getAfkeurRappel).mockResolvedValue({ items: [{ rapnr: 124, datum: "2026-11-25", leverancier: "Leverancier", artnr: "123.206227" }], hasMore: false });
    render(<DocumentenPage />);
    await user.selectOptions(screen.getByLabelText("Documenttype"), "afkeurrapport");
    await user.type(screen.getByLabelText("Rapportnummer"), "123");
    await user.click(screen.getByRole("button", { name: "Voorbeeld bekijken" }));
    expect(await screen.findByText("Afkeur boeken is uitgeschakeld.")).toBeVisible();
    expect(screen.getByRole("button", { name: "PDF downloaden" })).toBeEnabled();
    await user.click(screen.getByRole("button", { name: "Rappel tonen" }));
    expect(api.getAfkeurRappel).toHaveBeenCalledExactlyOnceWith(14, undefined);
    await user.click(await screen.findByRole("button", { name: "Rappel 124" }));
    expect(await screen.findByRole("article", { name: "Rappel afkeurrapport" })).toBeVisible();
    expect(api.getDocumentPreview).toHaveBeenLastCalledWith(
      { soort: "afkeurrapport", nummer: 124, versie: 0, rappelDagen: 14 }, expect.any(Object),
    );
    expect(api.boekAfkeur).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Afkeur boeken" })).not.toBeInTheDocument();
  });

  it("keeps rappel preview, PDF and herdruk after changing layout, but clears rappel when the selection changes", async () => {
    const user = userEvent.setup();
    const rappel = { ...afkeur, nummer: 124, titel: "Rappel afkeurrapport", stempel: "V", rappel: true };
    vi.mocked(api.getDocumentWerklijst).mockResolvedValue({ items: [], hasMore: false });
    vi.mocked(api.getAfkeurRappel).mockResolvedValue({ items: [{ rapnr: 124, datum: "2026-11-25", leverancier: "Leverancier", artnr: "123.206227" }], hasMore: false });
    vi.mocked(api.getDocumentPreview).mockResolvedValueOnce(rappel).mockResolvedValueOnce(rappel)
      .mockResolvedValueOnce(afkeur).mockResolvedValueOnce(rappel).mockResolvedValueOnce({ ...afkeur, nummer: 124 });
    vi.mocked(api.getDocumentPdf).mockResolvedValue({ bestandsnaam: "rappel-afkeurrapport-124.pdf", mediaType: "application/pdf", base64: btoa("%PDF-1.4") });
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    vi.spyOn(window, "open").mockReturnValue({ location: { replace: vi.fn() } } as unknown as Window);
    vi.stubGlobal("URL", Object.assign(class extends URL {}, { createObjectURL: vi.fn().mockReturnValue("blob:document"), revokeObjectURL: vi.fn() }));
    render(<DocumentenPage />);

    const type = screen.getByLabelText("Documenttype");
    await user.selectOptions(type, "afkeurrapport");
    const openRappel = async () => {
      await user.click(screen.getByRole("button", { name: "Rappel tonen" }));
      await user.click(await screen.findByRole("button", { name: "Rappel 124" }));
      expect(await screen.findByRole("article", { name: "Rappel afkeurrapport" })).toBeVisible();
    };
    const submit = screen.getByRole("button", { name: "Voorbeeld bekijken" });
    const layout = expect.objectContaining({ taal: "fr" });
    await openRappel();
    await user.selectOptions(screen.getByLabelText("Taal"), "fr");
    await user.click(submit);
    expect(api.getDocumentPreview).toHaveBeenLastCalledWith(
      { soort: "afkeurrapport", nummer: 124, versie: 0, rappelDagen: 14 }, layout,
    );
    await user.click(await screen.findByRole("button", { name: "PDF downloaden" }));
    await user.click(screen.getByRole("button", { name: "Herdruk openen" }));
    expect(api.getDocumentPdf).toHaveBeenNthCalledWith(1, { ...rappel, rappelDagen: 14 }, layout, false);
    expect(api.getDocumentPdf).toHaveBeenNthCalledWith(2, { ...rappel, rappelDagen: 14 }, layout, true);

    const number = screen.getByLabelText("Rapportnummer");
    await user.clear(number);
    await user.type(number, "123");
    await user.click(submit);
    expect(api.getDocumentPreview).toHaveBeenLastCalledWith({ soort: "afkeurrapport", nummer: 123, versie: 0 }, layout);

    await openRappel();
    await user.selectOptions(type, "offerte");
    await user.selectOptions(type, "afkeurrapport");
    await user.click(submit);
    expect(api.getDocumentPreview).toHaveBeenLastCalledWith({ soort: "afkeurrapport", nummer: 124, versie: 0 }, layout);
  });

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

  it.each([
    { prijsBasis: "netto", recupel: 10, terms: ["Hors TVA", "Cotisation Recupel", "TVA", "Total TTC"] },
    { prijsBasis: "netto", recupel: undefined, terms: ["Hors TVA", "TVA", "Total TTC"] },
    { prijsBasis: "inclusief-btw", recupel: 10, terms: ["Total TTC"] },
  ])("shows the expected totals for $prijsBasis with Recupel $recupel", async ({ prijsBasis, recupel, terms }) => {
    const user = userEvent.setup();
    vi.mocked(api.getDocumentWerklijst).mockResolvedValue({ items: [], hasMore: false });
    vi.mocked(api.getDocumentPreview).mockResolvedValue({
      ...fixture,
      soort: "factuur",
      titel: "Facture",
      versie: 0,
      metPrijs: true,
      prijsBasis,
      labels: { ...fixture.labels, netto: "Hors TVA", recupel: "Cotisation Recupel", btw: "TVA", inclusiefBtw: "Total TTC" },
      bedragen: recupel === undefined
        ? { munt: "EUR", netto: 90, btw: 18.9, inclusiefBtw: 108.9 }
        : { munt: "EUR", netto: 90, recupel, btw: 21, inclusiefBtw: 121 },
    });
    render(<DocumentenPage />);

    await user.selectOptions(screen.getByLabelText("Documenttype"), "factuur");
    await user.type(screen.getByLabelText("Documentnummer"), "123");
    await user.selectOptions(screen.getByLabelText("Totalen"), prijsBasis);
    await user.click(screen.getByRole("button", { name: "Voorbeeld bekijken" }));

    const doc = within(await screen.findByRole("article", { name: "Facture" }));
    expect(doc.getAllByRole("term").map((term) => term.textContent)).toEqual(terms);
    if (prijsBasis === "netto" && recupel !== undefined) {
      expect(doc.getByText("Cotisation Recupel").nextElementSibling).toHaveTextContent("10 EUR");
    }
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

  it("requires confirmation and refreshes preview and worklist after finalisation", async () => {
    const user = userEvent.setup();
    const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
    vi.mocked(api.getDocumentWerklijst).mockResolvedValue({ items: [], hasMore: false });
    vi.mocked(api.getDocumentPreview).mockResolvedValueOnce(order).mockResolvedValueOnce({ ...order, stempel: "V" });
    vi.mocked(api.finaliseerOrderbevestiging).mockResolvedValueOnce({ bonnr: 123, stempel: "V" });
    render(<DocumentenPage />);
    await openOrder(user);

    await user.click(await screen.findByRole("button", { name: "Definitief maken" }));
    expect(api.finaliseerOrderbevestiging).not.toHaveBeenCalled();
    expect(confirm).toHaveBeenCalledWith(expect.stringMatching(/onomkeerbaar.*O naar V.*besteltellers/));
    await user.click(screen.getByRole("button", { name: "Definitief maken" }));

    expect(await screen.findByText("Orderbevestiging 123 is definitief (stempel V).")).toBeVisible();
    expect(await screen.findByRole("article", { name: "Orderbevestiging" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Definitief maken" })).not.toBeInTheDocument();
    expect(api.finaliseerOrderbevestiging).toHaveBeenCalledExactlyOnceWith(123);
    expect(api.getDocumentPreview).toHaveBeenCalledTimes(2);
    expect(api.getDocumentWerklijst).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["verzendnota", "Pakbon", "V"],
    ["factuur", "Factuur", "B"],
  ] as const)("makes an open %s definitive only after confirmation", async (soort, titel, stempel) => {
    const user = userEvent.setup();
    const doc = { ...fixture, soort, titel, versie: 0 };
    vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
    vi.mocked(api.getDocumentWerklijst).mockResolvedValue({ items: [], hasMore: false });
    vi.mocked(api.getDocumentPreview).mockResolvedValueOnce(doc).mockResolvedValueOnce({ ...doc, stempel });
    vi.mocked(api.finaliseerHandelsdocument).mockResolvedValueOnce({ stempel });
    render(<DocumentenPage />);
    await user.selectOptions(screen.getByLabelText("Documenttype"), soort);
    await user.type(screen.getByLabelText("Documentnummer"), "123");
    await user.click(screen.getByRole("button", { name: "Voorbeeld bekijken" }));
    const action = await screen.findByRole("button", { name: "Definitief maken" });
    expect(api.finaliseerHandelsdocument).not.toHaveBeenCalled();
    await user.click(action);
    expect(api.finaliseerHandelsdocument).not.toHaveBeenCalled();
    await user.click(action);
    expect(await screen.findByText(`${titel} 123 is definitief (stempel ${stempel}).`)).toBeVisible();
    expect(api.finaliseerHandelsdocument).toHaveBeenCalledExactlyOnceWith(soort, 123);
    expect(await screen.findByRole("article", { name: titel })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Definitief maken" })).not.toBeInTheDocument();
  });

  it.each([
    [409, "De bon is in gebruik. Open het voorbeeld opnieuw."],
    [403, "Definitief maken is uitgeschakeld of niet toegestaan."],
  ])("shows an actionable message on HTTP %i and never retries", async (status, message) => {
    const user = userEvent.setup();
    vi.spyOn(window, "confirm").mockReturnValue(true);
    vi.mocked(api.getDocumentWerklijst).mockResolvedValue({ items: [], hasMore: false });
    vi.mocked(api.getDocumentPreview).mockResolvedValue(order);
    vi.mocked(api.finaliseerOrderbevestiging).mockRejectedValueOnce(new ApiError(status, "Conflict", "De bon is in gebruik."));
    render(<DocumentenPage />);
    await openOrder(user);
    await user.click(await screen.findByRole("button", { name: "Definitief maken" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(api.finaliseerOrderbevestiging).toHaveBeenCalledTimes(1);
  });
});
