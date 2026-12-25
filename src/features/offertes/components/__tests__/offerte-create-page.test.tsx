import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { OfferteCreatePage } from "../offerte-create-page";
import type { KlantItem } from "@/lib/api-client";
import { berekenFormulier } from "@/lib/api/pricing";

const pushMock = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock }),
}));

const createOfferteMock = vi.fn();
const createOfflijnMock = vi.fn();
const getArtikelMock = vi.fn();
vi.mock("@/lib/api-client", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api-client")>("@/lib/api-client");
  return {
    ...actual,
    createOfferte: (...args: unknown[]) => createOfferteMock(...args),
    createOfflijn: (...args: unknown[]) => createOfflijnMock(...args),
    getArtikel: (...args: unknown[]) => getArtikelMock(...args),
  };
});

const mockKlant: KlantItem = {
  klnr: 14644,
  naam: "CONE LIGHTING BV",
  naam1: "",
  contact: "Jan Janssens",
  adres: "Catershoflaan 70-76",
  postnr: "2170",
  stad: "Merksem",
  land: "BE",
  tel: "",
  fax: "",
  gsm: "",
  email: "",
  taal: "N",
  munt: "EUR",
  btwNr: "",
  saldo: 0,
  geblokkeerd: false,
  opm: "",
};

beforeEach(() => {
  pushMock.mockReset();
  createOfferteMock.mockReset();
  createOfflijnMock.mockReset();
  getArtikelMock.mockReset().mockResolvedValue(null);
  sessionStorage.clear();
});

vi.mock("@/lib/api/pricing", async () => ({
  berekenFormulier: vi.fn((await import("@/lib/api/__tests__/pricing-fixture")).pricingFixture),
}));

describe("OfferteCreatePage", () => {
  it("saves the optional K3 line returned by the pricing service", async () => {
    const user = userEvent.setup();
    createOfferteMock.mockResolvedValue({ offnr: 999, versie: 1 });
    createOfflijnMock.mockResolvedValue({ lijnnr: 10 });
    render(<OfferteCreatePage klant={mockKlant} />);

    await user.selectOptions(screen.getByLabelText("Kortingstype"), "K3");
    await user.type(screen.getByLabelText("Korting bedrag"), "25");
    await user.click(screen.getByRole("button", { name: "+ Kortingsregel" }));
    expect(await screen.findByText("Kortingsregel KORTING: -25")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Opslaan" }));

    await waitFor(() => expect(createOfflijnMock).toHaveBeenCalledWith(999, 1, expect.objectContaining({
      artnr: "KORTING", aantal: -1, teLeveren: -1, verkoopprijs: 25, bedrag: -25, btwKode: "3",
    })));
  });

  it("includes a manual quote amount in both the totals and the saved line", async () => {
    const user = userEvent.setup();
    createOfferteMock.mockResolvedValue({ offnr: 999, versie: 1 });
    createOfflijnMock.mockResolvedValue({ lijnnr: 10 });
    render(<OfferteCreatePage klant={mockKlant} />);

    await user.type(screen.getByLabelText("Artnr nieuwe lijn"), "ABC");
    await user.clear(screen.getByLabelText("Aantal nieuwe lijn"));
    await user.type(screen.getByLabelText("Aantal nieuwe lijn"), "2");
    await user.clear(screen.getByLabelText("Vprijs nieuwe lijn"));
    await user.type(screen.getByLabelText("Vprijs nieuwe lijn"), "25");
    const amount = screen.getByLabelText("Bedrag nieuwe lijn");
    await user.clear(amount);
    await user.type(amount, "47");
    await user.click(screen.getByRole("button", { name: "Lijn toevoegen" }));
    expect(await screen.findByLabelText("Bedrag lijn 10")).toHaveValue(47);
    await user.click(screen.getByRole("button", { name: "Opslaan" }));

    await waitFor(() => expect(createOfflijnMock).toHaveBeenCalledWith(999, 1, expect.objectContaining({ bedrag: 47 })));
    expect(createOfferteMock).toHaveBeenCalledWith(expect.objectContaining({ bedrag: 47 }));
  });

  it("keeps the amount typed while the new article lookup is pending", async () => {
    const user = userEvent.setup();
    const article = { artnr: "ABC", verkoopprijs: 25, aankoopprijs: 15, omschrijvingNl: "Article", omschrijvingFr: "" };
    let resolveLookup!: (value: typeof article) => void;
    getArtikelMock.mockReturnValue(new Promise((resolve) => { resolveLookup = resolve; }));
    render(<OfferteCreatePage klant={mockKlant} />);

    await user.type(screen.getByLabelText("Artnr nieuwe lijn"), "abc");
    const amount = screen.getByLabelText("Bedrag nieuwe lijn");
    await user.clear(amount);
    await user.type(amount, "47");
    await act(async () => resolveLookup(article));
    expect(amount).toHaveValue(47);
    await user.click(screen.getByRole("button", { name: "Lijn toevoegen" }));
    expect(await screen.findByLabelText("Bedrag lijn 10")).toHaveValue(47);
  });

  it("does not restore a deleted quote line when a pending add is priced", async () => {
    const user = userEvent.setup();
    render(<OfferteCreatePage klant={mockKlant} />);
    const artnr = screen.getByLabelText("Artnr nieuwe lijn");
    const add = screen.getByRole("button", { name: "Lijn toevoegen" });
    await user.type(artnr, "FIRST");
    await user.click(add);
    await screen.findByLabelText("Artnr lijn 10");
    await user.type(artnr, "SECOND");
    const pricing = vi.mocked(berekenFormulier);
    const fixture = pricing.getMockImplementation()!;
    let finishPricing!: () => void;
    pricing.mockImplementationOnce((...args) => new Promise((resolve) => {
      finishPricing = () => resolve(fixture(...args));
    }));
    await user.click(add);
    await waitFor(() => expect(finishPricing).toBeDefined());
    await user.click(screen.getByRole("button", { name: "Verwijder lijn 10" }));
    finishPricing();
    await waitFor(() => expect(screen.getByLabelText("Artnr lijn 10")).toHaveValue("SECOND"));
    expect(screen.queryByDisplayValue("FIRST")).not.toBeInTheDocument();
  });

  it("waits for a submitted line before allowing the document to save", async () => {
    const user = userEvent.setup();
    let resolveLookup!: (value: null) => void;
    getArtikelMock.mockReturnValue(new Promise((resolve) => { resolveLookup = resolve; }));
    createOfferteMock.mockResolvedValue({ offnr: 999, versie: 1 });
    createOfflijnMock.mockResolvedValue({ lijnnr: 10 });
    render(<OfferteCreatePage klant={mockKlant} />);

    await user.type(screen.getByLabelText("Artnr nieuwe lijn"), "ABC");
    await user.click(screen.getByRole("button", { name: "Lijn toevoegen" }));
    const save = screen.getByRole("button", { name: "Opslaan" });
    await user.click(save);
    expect(createOfferteMock).not.toHaveBeenCalled();
    resolveLookup(null);
    await waitFor(() => expect(save).toBeEnabled());
    await user.click(save);
    await waitFor(() => expect(createOfflijnMock).toHaveBeenCalledWith(999, 1, expect.objectContaining({ artnr: "ABC" })));
  });

  it("renders the heading and prefills naam/adres/postnr/stad/munt from the klant", () => {
    render(<OfferteCreatePage klant={mockKlant} />);
    expect(screen.getByRole("heading", { name: "Nieuwe offerte" })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Naam" })).toHaveValue("CONE LIGHTING BV");
    expect(screen.getByRole("textbox", { name: "Adres" })).toHaveValue("Catershoflaan 70-76");
    expect(screen.getByRole("textbox", { name: "Stad" })).toHaveValue("Merksem");
    expect(screen.getByText("14644")).toBeInTheDocument();
  });

  it("rejects a missing datum without calling the API", async () => {
    const user = userEvent.setup();
    render(<OfferteCreatePage klant={mockKlant} />);

    const datumInput = screen.getByLabelText("Datum") as HTMLInputElement;
    await user.clear(datumInput);
    await user.click(screen.getByRole("button", { name: "Opslaan" }));

    expect(await screen.findByText("Datum is verplicht.")).toBeInTheDocument();
    expect(createOfferteMock).not.toHaveBeenCalled();
  });

  it("creates the offerte and navigates to its detail page on success with no lines", async () => {
    const user = userEvent.setup();
    createOfferteMock.mockResolvedValue({ offnr: 999, versie: 1, klnr: 14644 });

    render(<OfferteCreatePage klant={mockKlant} />);
    await user.click(screen.getByRole("button", { name: "Opslaan" }));

    await waitFor(() => expect(createOfferteMock).toHaveBeenCalledTimes(1));
    expect(createOfferteMock).toHaveBeenCalledWith(
      expect.objectContaining({ klnr: 14644, naam: "CONE LIGHTING BV" })
    );
    expect(createOfflijnMock).not.toHaveBeenCalled();
    expect(pushMock).toHaveBeenCalledWith("/offertes/999/1");
  });

  it("creates offlijnen sequentially after the offerte and navigates to the detail page", async () => {
    const user = userEvent.setup();
    createOfferteMock.mockResolvedValue({ offnr: 999, versie: 1, klnr: 14644 });
    createOfflijnMock.mockResolvedValue({ offnr: 999, versie: 1, lijnnr: 10 });

    render(<OfferteCreatePage klant={mockKlant} />);

    await user.type(screen.getByRole("combobox", { name: "Artnr nieuwe lijn" }), "ABC");
    await user.click(screen.getByRole("button", { name: /lijn toevoegen/i }));
    await user.click(screen.getByRole("button", { name: "Opslaan" }));

    await waitFor(() => expect(createOfflijnMock).toHaveBeenCalledTimes(1));
    expect(createOfflijnMock).toHaveBeenCalledWith(
      999,
      1,
      expect.objectContaining({ artnr: "ABC" })
    );
    expect(pushMock).toHaveBeenCalledWith("/offertes/999/1");
  });

  it("redirects with lijnFout=1 and stashes the failures in sessionStorage when a line fails", async () => {
    const user = userEvent.setup();
    createOfferteMock.mockResolvedValue({ offnr: 999, versie: 1, klnr: 14644 });
    createOfflijnMock.mockRejectedValue(new Error("400 Bad Request"));

    render(<OfferteCreatePage klant={mockKlant} />);

    await user.type(screen.getByRole("combobox", { name: "Artnr nieuwe lijn" }), "ABC");
    await user.click(screen.getByRole("button", { name: /lijn toevoegen/i }));
    await user.click(screen.getByRole("button", { name: "Opslaan" }));

    await waitFor(() =>
      expect(pushMock).toHaveBeenCalledWith("/offertes/999/1?lijnFout=1")
    );
    const stored = sessionStorage.getItem("luna:offerte-lijn-fout:999:1");
    expect(stored).not.toBeNull();
    const parsed = JSON.parse(stored as string);
    expect(parsed.failed[0].error).toBe("400 Bad Request");
  });

  it("shows an error and does not navigate when the header create call fails", async () => {
    const user = userEvent.setup();
    createOfferteMock.mockRejectedValue(new Error("klnr is verplicht"));

    render(<OfferteCreatePage klant={mockKlant} />);
    await user.click(screen.getByRole("button", { name: "Opslaan" }));

    expect(await screen.findByText("klnr is verplicht")).toBeInTheDocument();
    expect(pushMock).not.toHaveBeenCalled();
  });

  it("navigates back to the klant detail page on cancel", async () => {
    const user = userEvent.setup();
    render(<OfferteCreatePage klant={mockKlant} />);

    await user.click(screen.getByRole("button", { name: "Annuleren" }));
    expect(pushMock).toHaveBeenCalledWith("/klanten/14644");
  });

  it("saves the new offerte first and opens the Sikta configurator on it", async () => {
    const user = userEvent.setup();
    createOfferteMock.mockResolvedValue({ offnr: 999, versie: 1 });
    render(<OfferteCreatePage klant={mockKlant} />);

    await user.click(screen.getByRole("button", { name: "Sikta-spot samenstellen" }));

    await waitFor(() => expect(pushMock).toHaveBeenCalledWith("/offertes/999/1?sikta=1"));
    expect(createOfferteMock).toHaveBeenCalledTimes(1);
  });

  it("shows the line failures instead of opening the Sikta configurator", async () => {
    const user = userEvent.setup();
    createOfferteMock.mockResolvedValue({ offnr: 999, versie: 1 });
    createOfflijnMock.mockRejectedValue(new Error("400 Bad Request"));
    render(<OfferteCreatePage klant={mockKlant} />);

    await user.type(screen.getByRole("combobox", { name: "Artnr nieuwe lijn" }), "ABC");
    await user.click(screen.getByRole("button", { name: /lijn toevoegen/i }));
    await user.click(screen.getByRole("button", { name: "Sikta-spot samenstellen" }));

    await waitFor(() => expect(pushMock).toHaveBeenCalledWith("/offertes/999/1?lijnFout=1"));
  });

  it.each([
    ["Sikta-spot samenstellen", "/offertes/999/1?sikta=1"],
    ["Opslaan", "/offertes/999/1"],
  ])("asks about an unadded line before %s creates anything", async (button, url) => {
    const user = userEvent.setup();
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    createOfferteMock.mockResolvedValue({ offnr: 999, versie: 1 });
    render(<OfferteCreatePage klant={mockKlant} />);

    await user.type(screen.getByRole("combobox", { name: "Artnr nieuwe lijn" }), "ABC");
    await user.click(screen.getByRole("button", { name: button }));
    expect(createOfferteMock).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: button })).toBeEnabled();

    confirm.mockClear().mockReturnValue(true);
    await user.click(screen.getByRole("button", { name: button }));
    await waitFor(() => expect(pushMock).toHaveBeenCalledWith(url));
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(createOfferteMock).toHaveBeenCalledTimes(1);
    confirm.mockRestore();
  });
});
