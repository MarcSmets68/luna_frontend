import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FactuurDetailPage } from "../factuur-detail-page";
import type { FactuurItem } from "@/lib/api-client";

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
    render(<FactuurDetailPage factuur={mockFactuur} />);
    expect(screen.getByRole("heading", { name: "Factuur 302145" })).toBeInTheDocument();
  });

  it("renders identification, customer and amount fields", () => {
    render(<FactuurDetailPage factuur={mockFactuur} />);
    expect(screen.getByText("CONE LIGHTING BV")).toBeInTheDocument();
    expect(screen.getByText("Merksem")).toBeInTheDocument();
    expect(screen.getByText("605,00")).toBeInTheDocument();
  });

  it("renders the betaald/status fields and remarks", () => {
    render(<FactuurDetailPage factuur={mockFactuur} />);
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
    render(<FactuurDetailPage factuur={factuur} />);

    expect(screen.getByText("Netto bedrag").nextElementSibling).toHaveTextContent("145,32");
    expect(screen.getByText("Recupel").nextElementSibling).toHaveTextContent("0,02");
    expect(screen.getByText("Totaal BTW").nextElementSibling).toHaveTextContent("30,52");
    expect(screen.getByText("BTW-basis bedrag").nextElementSibling).toHaveTextContent("175,86");
    expect(screen.getByText("Totaal").nextElementSibling).toHaveTextContent("175,86");
  });

  it.each([mockFactuur, { ...mockFactuur, recupelBedrag: null }])(
    "shows unknown Recupel when the amount is not available",
    (factuur) => {
      render(<FactuurDetailPage factuur={factuur} />);
      expect(screen.getByText("Recupel").nextElementSibling).toHaveTextContent("—");
    },
  );
});
