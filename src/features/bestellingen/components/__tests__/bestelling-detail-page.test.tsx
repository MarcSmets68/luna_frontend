import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BestellingDetailPage } from "../bestelling-detail-page";
import * as apiClient from "@/lib/api-client";
import * as ontvangstApi from "@/lib/api/ontvangst-pick";
import * as etikettenApi from "@/lib/api/etiketten";
import * as etiketPdf from "../../lib/etiket-pdf";
import type { BestelorderItem, BestelorderLijnItem } from "@/lib/api-client";

const mockBestelling: BestelorderItem = {
  ordnr: 2169001,
  stempel: "V",
  datum: "2026-07-17",
  levnr: 655,
  naam: "Alcom electronics nv",
  stad: "Kontich",
  munt: "USD",
  bedrag: 205.7,
  levDatum: null,
  geparkeerd: false,
  uRef: "PO-456",
  opm: "Some remark",
};

const mockOpenBestelling: BestelorderItem = {
  ...mockBestelling,
  stempel: "O",
  levDatum: "2026-08-01",
};

const mockLijnen: BestelorderLijnItem[] = [
  {
    ordnr: 2169001,
    lijnnr: 10,
    artnr: "ART-1",
    omschrijving: "Testartikel",
    aantal: 5,
    teLeveren: 5,
    vprijs: 10.5,
    korting: 0,
    btwKode: "1",
    bedrag: 52.5,
    stempel: "O",
    levnr: 655,
    levDatum: "2026-08-01",
    gewijzigd: false,
    bonnr: 12345,
    blijnnr: 1000,
    volgnr: 0,
    opm: "",
  },
];

describe("BestellingDetailPage", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("dates a partial stock receipt label at booking, not at the expected delivery date", async () => {
    const bookedAt = new Date("2026-07-18T10:00:00.000Z");
    vi.setSystemTime(bookedAt);
    const artikel = { artnr: "ART-1", nummer: 123, barcodeType: "99012" } as etikettenApi.ArtikelEtiket;
    vi.spyOn(etikettenApi, "getArtikelEtiket").mockResolvedValue(artikel);
    vi.spyOn(etikettenApi, "getBestelregelEtiket").mockResolvedValue({ bonnr: 0 } as etikettenApi.BestelregelEtiket);
    const pdf = vi.spyOn(etiketPdf, "artikelEtiketPdf").mockReturnValue({ save: vi.fn() } as unknown as ReturnType<typeof etiketPdf.artikelEtiketPdf>);
    vi.spyOn(ontvangstApi, "getOntvangstSaldo").mockResolvedValue({ teLeveren: 5, ontvangbaar: 5, wachtOpVerzending: 0 });
    vi.spyOn(ontvangstApi, "boekOntvangst").mockResolvedValue({
      aantal: 2, teLeveren: 3, levDatum: "2026-08-01", lijnStempel: "B", orderStempel: "B",
      voorraad: 2, gereserveerd: 0, mailControle: false, printEtiket: true,
    });
    try {
      render(<BestellingDetailPage bestelling={mockBestelling} lijnen={[{ ...mockLijnen[0], bonnr: 0 }]} ontvangstEnabled writesEnabled />);
      fireEvent.click(await screen.findByRole("button", { name: "Ontvangen" }));
      const field = await screen.findByRole("spinbutton", { name: "Aantal ontvangen" });
      await waitFor(() => expect(field).toHaveValue(5));
      fireEvent.change(field, { target: { value: "2" } });
      fireEvent.click(screen.getByRole("button", { name: "Ontvangst boeken" }));
      fireEvent.click(await screen.findByRole("button", { name: "Ontvangstetiket-PDF" }));
      await waitFor(() => expect(pdf).toHaveBeenCalledWith(artikel, bookedAt.toISOString(), true));
    } finally {
      vi.useRealTimers();
    }
  });

  it("keeps receipt off by default but retains the separate read-only shipment link", () => {
    render(<BestellingDetailPage bestelling={mockBestelling} lijnen={mockLijnen} />);
    expect(screen.queryByRole("button", { name: "Ontvangen" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Etiket besteld aantal" })).toBeEnabled();
    expect(screen.getByText("Ontvangst is tijdelijk uitgeschakeld.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Artikelverzending" })).toHaveAttribute(
      "href", "/bestellingen/verzending?levnr=655&returnTo=%2Fbestellingen%2F2169001",
    );
  });

  it("uses the configured article paper size for a stock label before booking", async () => {
    const artikel = { artnr: "ART-1", nummer: 123, barcodeType: "99012" } as etikettenApi.ArtikelEtiket;
    vi.spyOn(etikettenApi, "getArtikelEtiket").mockResolvedValue(artikel);
    const orderContext = vi.spyOn(etikettenApi, "getBestelregelEtiket");
    const doc = etiketPdf.artikelEtiketPdf(artikel);
    vi.spyOn(doc, "save").mockReturnValue(doc);
    const pdf = vi.spyOn(etiketPdf, "artikelEtiketPdf").mockReturnValue(doc);
    render(<BestellingDetailPage bestelling={mockBestelling} lijnen={[{ ...mockLijnen[0], bonnr: 0 }]} />);
    fireEvent.click(screen.getByRole("button", { name: "Artikeletiket-PDF" }));
    await waitFor(() => expect(pdf).toHaveBeenCalledWith(artikel, undefined, false));
    expect(orderContext).not.toHaveBeenCalled();
    expect(doc.internal.pageSize.getWidth()).toBeCloseTo(89);
    expect(doc.internal.pageSize.getHeight()).toBeCloseTo(36);
  });

  it.each([
    { teLeveren: 10, ontvangbaar: 10, wachtOpVerzending: 0 },
    { teLeveren: 10, ontvangbaar: 3, wachtOpVerzending: 7 },
  ])("blocks above the receivable saldo $ontvangbaar with a visible error", async (saldo) => {
    vi.spyOn(ontvangstApi, "getOntvangstSaldo").mockResolvedValue(saldo);
    const book = vi.spyOn(ontvangstApi, "boekOntvangst");
    render(<BestellingDetailPage bestelling={mockBestelling} lijnen={mockLijnen} ontvangstEnabled />);
    fireEvent.click(await screen.findByRole("button", { name: "Ontvangen" }));
    const field = await screen.findByRole("spinbutton", { name: "Aantal ontvangen" });
    await waitFor(() => expect(field).toHaveValue(saldo.ontvangbaar));
    fireEvent.change(field, { target: { value: String(saldo.ontvangbaar + 1) } });
    expect(screen.getByRole("button", { name: "Ontvangst boeken" })).toBeDisabled();
    expect(field).toHaveAccessibleDescription("Geleverd aantal is te groot!");
    expect(screen.getByText("Geleverd aantal is te groot!")).toBeVisible();
    expect(book).not.toHaveBeenCalled();
  });

  it("explains the pending shipment instead of offering receipt when the receivable saldo is zero", async () => {
    vi.spyOn(ontvangstApi, "getOntvangstSaldo").mockResolvedValue({ teLeveren: 5, ontvangbaar: 0, wachtOpVerzending: 5 });
    render(<BestellingDetailPage bestelling={mockBestelling} lijnen={mockLijnen} ontvangstEnabled />);
    const melding = await screen.findByText("Wacht op verzending");
    expect(melding).toBeVisible();
    expect(melding).toHaveAttribute("title", "Het basisartikel moet nog via Artikelverzending naar de externe leverancier worden verzonden.");
    expect(screen.queryByRole("button", { name: "Ontvangen" })).not.toBeInTheDocument();
  });

  it("posts a partial receipt by purchase-line key and updates the remaining balance and stock allocation", async () => {
    vi.spyOn(ontvangstApi, "getOntvangstSaldo").mockResolvedValue({ teLeveren: 5, ontvangbaar: 5, wachtOpVerzending: 0 });
    const book = vi.spyOn(ontvangstApi, "boekOntvangst").mockResolvedValue({
      aantal: 2, teLeveren: 3, levDatum: "2026-07-20", lijnStempel: "B", orderStempel: "B",
      voorraad: 1, gereserveerd: 1, mailControle: false, printEtiket: true,
    });
    const updatedDate = vi.spyOn(apiClient, "updateBestelorderLijnLeverdatum").mockResolvedValue({
      ...mockLijnen[0], teLeveren: 3, levDatum: "2026-07-20", opm: "Bijgewerkt", lateForCustomerOrder: false,
    });
    render(<BestellingDetailPage bestelling={mockBestelling} lijnen={mockLijnen} ontvangstEnabled writesEnabled />);
    fireEvent.click(await screen.findByRole("button", { name: "Ontvangen" }));
    const field = await screen.findByRole("spinbutton", { name: "Aantal ontvangen" });
    await waitFor(() => expect(field).toHaveValue(5));
    fireEvent.change(field, { target: { value: "2" } });
    fireEvent.click(screen.getByRole("button", { name: "Ontvangst boeken" }));
    expect(await screen.findByText("Ontvangst geboekt: 2. Rest: 3. Gereserveerd: 1. Naar voorraad: 1.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ontvangstetiket-PDF" })).toBeEnabled();
    expect(book).toHaveBeenCalledWith(2169001, 10, expect.objectContaining({ verwachtTeLeveren: 5, aantal: 2 }));
    expect(screen.getByText("Backorder")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Leverdatum wijzigen lijn 10" }));
    expect(screen.getByLabelText("Nieuwe leverdatum lijn 10")).toHaveValue("2026-07-20");
    expect(screen.getByRole("button", { name: "Ontvangen" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Opmerking leverdatum lijn 10"), { target: { value: "Bijgewerkt" } });
    fireEvent.click(screen.getByRole("button", { name: "Datum opslaan" }));
    await waitFor(() => expect(updatedDate).toHaveBeenCalledWith(2169001, 10, {
      levDatum: "2026-07-20", opm: "Bijgewerkt",
    }));
  });

  it("renders the ordnr as heading", () => {
    render(<BestellingDetailPage bestelling={mockBestelling} lijnen={mockLijnen} />);
    expect(screen.getByRole("heading", { name: "Bestelling 2169001" })).toBeInTheDocument();
  });

  it("renders identification, supplier, artikel and klantorder links", () => {
    render(<BestellingDetailPage bestelling={mockBestelling} lijnen={mockLijnen} />);
    expect(screen.getByRole("link", { name: "Alcom electronics nv" })).toHaveAttribute(
      "href",
      "/leveranciers/655",
    );
    expect(screen.getByText("Kontich")).toBeInTheDocument();
    expect(screen.getByText("205,70")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "ART-1" })).toHaveAttribute("href", "/voorraad/ART-1");
    expect(screen.getByRole("link", { name: "12345/1000" })).toHaveAttribute(
      "href",
      "/orders/12345",
    );
  });

  it("renders every orderlijn", () => {
    render(<BestellingDetailPage bestelling={mockBestelling} lijnen={mockLijnen} />);
    expect(screen.getByText("ART-1")).toBeInTheDocument();
    expect(screen.getByText("Testartikel")).toBeInTheDocument();
  });

  it("labels the orderlijnen price columns as inkoopprijs/kost, not verkoopprijs", () => {
    render(<BestellingDetailPage bestelling={mockBestelling} lijnen={mockLijnen} />);
    expect(screen.getByRole("columnheader", { name: "Inkoopprijs" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Kost" })).toBeInTheDocument();
    expect(screen.getByText(/wat aan de leverancier wordt betaald/)).toBeInTheDocument();
  });

  it("renders the Orderlijnen section title as a level-2 heading", () => {
    render(<BestellingDetailPage bestelling={mockBestelling} lijnen={mockLijnen} />);
    expect(screen.getByRole("heading", { name: "Orderlijnen", level: 2 })).toBeInTheDocument();
  });

  it("shows an empty state when there are no orderlijnen", () => {
    render(<BestellingDetailPage bestelling={mockBestelling} lijnen={[]} />);
    expect(screen.getByText("Geen orderlijnen gevonden.")).toBeInTheDocument();
  });

  it("renders a back link preserving overview backHref", () => {
    render(
      <BestellingDetailPage
        bestelling={mockBestelling}
        lijnen={mockLijnen}
        backHref="/bestellingen?page=2&naam=Alcom"
      />,
    );
    expect(screen.getByRole("link", { name: /Terug naar overzicht/ })).toHaveAttribute(
      "href",
      "/bestellingen?page=2&naam=Alcom",
    );
  });

  it("hides all write controls when writesEnabled is false (default)", () => {
    render(<BestellingDetailPage bestelling={mockOpenBestelling} lijnen={mockLijnen} />);
    expect(screen.queryByRole("button", { name: /Bewerken/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Annuleer bestelling/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Lijn toevoegen/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Leverdatum wijzigen/ })).not.toBeInTheDocument();
  });

  it("supports header edit, line add, and order cancel on an open order when writesEnabled is true", async () => {
    const updateSpy = vi.spyOn(apiClient, "updateBestelorder").mockResolvedValue({
      ...mockOpenBestelling,
      uRef: "PO-UPDATED",
    });
    const cancelSpy = vi.spyOn(apiClient, "annuleerBestelorder").mockResolvedValue({
      ...mockOpenBestelling,
      stempel: "D",
    });
    vi.spyOn(apiClient, "getBestelorderLijnen").mockResolvedValue([
      { ...mockLijnen[0], stempel: "D", teLeveren: 0 },
    ]);

    render(
      <BestellingDetailPage
        bestelling={mockOpenBestelling}
        lijnen={mockLijnen}
        writesEnabled={true}
      />,
    );

    expect(screen.getByText(/Definitieve orderbevestiging/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Bewerken/ }));
    fireEvent.change(screen.getByLabelText("Uw referentie"), {
      target: { value: "PO-UPDATED" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Opslaan" }));

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith(
        2169001,
        expect.objectContaining({ uRef: "PO-UPDATED" }),
      );
    });

    fireEvent.click(screen.getByRole("button", { name: /Annuleer bestelling/ }));
    fireEvent.change(screen.getByLabelText("Reden (optioneel)"), {
      target: { value: "Dubbele aanvraag" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Bevestig annulatie" }));

    await waitFor(() => {
      expect(cancelSpy).toHaveBeenCalledWith(2169001, { reden: "Dubbele aanvraag" });
    });
    expect(screen.getByText("Bestelling is geannuleerd (status D).")).toBeInTheDocument();
  });

  it("supports WijzOrd delivery-date update on processed (V) orders and warns when late for customer order", async () => {
    const levSpy = vi
      .spyOn(apiClient, "updateBestelorderLijnLeverdatum")
      .mockResolvedValue({
        ...mockLijnen[0],
        levDatum: "2026-09-15",
        gewijzigd: true,
        lateForCustomerOrder: true,
      });

    render(
      <BestellingDetailPage
        bestelling={mockBestelling}
        lijnen={mockLijnen}
        writesEnabled={true}
      />,
    );

    expect(screen.queryByRole("button", { name: /Bewerken/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Lijn toevoegen/ })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Leverdatum wijzigen lijn 10" }));
    fireEvent.change(screen.getByLabelText("Nieuwe leverdatum lijn 10"), {
      target: { value: "2026-09-15" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Datum opslaan" }));

    await waitFor(() => {
      expect(levSpy).toHaveBeenCalledWith(2169001, 10, {
        levDatum: "2026-09-15",
        opm: "",
      });
    });

    expect(screen.getByText("Gewijzigd")).toBeInTheDocument();
    expect(screen.getByText(/valt na de projectdatum van de gekoppelde klantorder/)).toBeInTheDocument();
  });
});
