import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import FactuurDetail from "@/app/facturatie/[facnr]/page";
import { getFactuur, getFactuurLijnen } from "@/lib/api-client";
import { FactuurDetailPage } from "../factuur-detail-page";
import type { FactuurItem } from "@/lib/api-client";

vi.mock("@/lib/api-client", () => ({
  getFactuur: vi.fn(),
  getFactuurLijnen: vi.fn(),
}));

vi.mock("@/components/layout/app-shell", () => ({
  AppShell: ({ children }: { children: React.ReactNode }) => children,
}));

const mockFactuur: FactuurItem = {
  facnr: 302145,
  type: true,
  stempel: "F",
  datum: "2026-08-07",
  klnr: 14644,
  naam: "CONE LIGHTING BV",
  adres: "Catershoflaan 70-76",
  postnr: "2170",
  stad: "Merksem",
  munt: "EUR",
  uRef: "PO-123",
  oRef: "",
  vervaldat: "2026-09-06",
  swBetaald: false,
  bdatum: null,
  nBedrag: 500,
  bBedrag: 500,
  totBtw: 105,
  totaal: 605,
  voorschot: 0,
  swFactuur: true,
  projectnr: 0,
  opm: "Some remark",
};

describe("FactuurDetailPage", () => {
  it("renders the facnr as heading", () => {
    render(<FactuurDetailPage factuur={mockFactuur} lijnen={[]} />);
    expect(screen.getByRole("heading", { name: "Factuur 302145" })).toBeInTheDocument();
  });

  it("renders identification, customer and amount fields", () => {
    render(<FactuurDetailPage factuur={mockFactuur} lijnen={[]} />);
    expect(screen.getByText("CONE LIGHTING BV")).toBeInTheDocument();
    expect(screen.getByText("Merksem")).toBeInTheDocument();
    expect(screen.getByText("605,00")).toBeInTheDocument();
  });

  it("renders the betaald/status fields and remarks", () => {
    render(<FactuurDetailPage factuur={mockFactuur} lijnen={[]} />);
    expect(screen.getByText("Nee")).toBeInTheDocument();
    expect(screen.getByText("Some remark")).toBeInTheDocument();
  });

  it("shows Recupel in the balanced amounts for invoice 2280323", () => {
    const factuur = {
      ...mockFactuur,
      facnr: 2280323,
      nBedrag: 145.32,
      recupelBedrag: 0.02,
      totBtw: 30.52,
      bBedrag: 175.86,
      totaal: 175.86,
    };
    render(<FactuurDetailPage factuur={factuur} lijnen={[]} />);

    expect(screen.getByText("Netto bedrag").nextElementSibling).toHaveTextContent("145,32");
    expect(screen.getByText("Recupel").nextElementSibling).toHaveTextContent("0,02");
    expect(screen.getByText("Totaal BTW").nextElementSibling).toHaveTextContent("30,52");
    expect(screen.getByText("BTW-basis bedrag").nextElementSibling).toHaveTextContent("175,86");
    expect(screen.getByText("Totaal").nextElementSibling).toHaveTextContent("175,86");
  });

  it.each([mockFactuur, { ...mockFactuur, recupelBedrag: null }])(
    "shows unknown Recupel when the amount is not available",
    (factuur) => {
      render(<FactuurDetailPage factuur={factuur} lijnen={[]} />);
      expect(screen.getByText("Recupel").nextElementSibling).toHaveTextContent("—");
    },
  );
});

describe("FactuurDetail route invoice lines", () => {
  beforeEach(() => {
    vi.mocked(getFactuur).mockResolvedValue(mockFactuur);
  });

  async function renderDetail() {
    render(await FactuurDetail({ params: Promise.resolve({ facnr: String(mockFactuur.facnr) }) }));
  }

  it("fetches and renders the invoice lines with stored prices", async () => {
    vi.mocked(getFactuurLijnen).mockResolvedValue({
      items: [{
        lijnnr: 10, artnr: "LED-007", omschrijving: "Wandlamp", aantal: 2,
        verkoopprijs: 24.5, korting: 10, bedrag: 44.1, btwKode: "21", paknr: 0,
        bonnr: 0, subtotaal: false, kolomtitel: false, infolijn: false,
      }],
    });
    await renderDetail();

    expect(getFactuurLijnen).toHaveBeenCalledWith(mockFactuur.facnr);
    const row = screen.getByRole("row", { name: /LED-007/ });
    expect(within(row).getAllByRole("cell").map((cell) => cell.textContent))
      .toEqual(["10", "LED-007", "Wandlamp", "2", "24,50", "10%", "44,10"]);
  });

  it("reports an empty list for a factuur without lines", async () => {
    vi.mocked(getFactuurLijnen).mockResolvedValue({ items: [] });
    await renderDetail();

    expect(screen.getByText("Geen factuurlijnen")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("reports a line API error without hiding the invoice header", async () => {
    vi.mocked(getFactuurLijnen).mockRejectedValue(new Error("API unavailable"));
    await renderDetail();

    expect(screen.getByRole("heading", { name: "Factuur 302145" })).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("Factuurlijnen konden niet worden geladen.");
    expect(screen.queryByText("Geen factuurlijnen")).not.toBeInTheDocument();
  });
});
