import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ArtikelDetailPage } from "../artikel-detail-page";
import type { ArtikelBeschikbaarheid, ArtikelItem } from "@/lib/api-client";

const mockArtikel: ArtikelItem = {
  artnr: "AB123",
  omschrijvingNl: "Testartikel",
  omschrijvingFr: "Article de test",
  merk: "MERK",
  groep: "GRP1",
  barcode: "1234567890123",
  munt: "EUR",
  btwKode: "1",
  aankoopprijs: 10,
  verkoopprijs: 15.5,
  verkoopprijsIncl: 18.76,
  voorraad: 42,
  voorraadMin: 5,
  voorraadMax: 100,
  stock: true,
  geblokkeerd: false,
  leverancierNr: 1,
  gewicht: 1.2,
  type: "STD",
  datum: "2026-01-01",
};

const component = {
  componentArtnr: "LED-01",
  componentOmschrijving: "Ledmodule",
  benodigdPerEenheid: 3,
  componentVoorraad: 10,
  bouwbaarUitDitComponent: 3.333,
  isBottleneck: true,
};

const beschikbaarheid: ArtikelBeschikbaarheid = {
  artnr: mockArtikel.artnr,
  isSamengesteld: true,
  bouwbareEenheden: 3.333,
  siktaUitzonderingToegepast: false,
  componenten: [
    component,
    { ...component, componentArtnr: "DRV-01", componentOmschrijving: "Driver" },
    { ...component, componentArtnr: "BEH-01", isBottleneck: false },
  ],
};

describe("ArtikelDetailPage", () => {
  it("shows the fractional quantity and every flagged bottleneck, not other components", () => {
    render(<ArtikelDetailPage artikel={mockArtikel} beschikbaarheid={beschikbaarheid} />);
    expect(screen.getByText("3,333")).toBeVisible();
    expect(screen.getByRole("table", { name: "Beperkende componenten" })).toBeVisible();
    expect(screen.getByText("LED-01")).toBeVisible();
    expect(screen.getByText("DRV-01")).toBeVisible();
    expect(screen.queryByText("BEH-01")).not.toBeInTheDocument();
    expect(screen.queryByText(/montageonderdelen/)).not.toBeInTheDocument();
  });

  it("shows a zero-stock bottleneck and the Sikta Spot exception", () => {
    render(<ArtikelDetailPage artikel={mockArtikel} beschikbaarheid={{
      ...beschikbaarheid, bouwbareEenheden: 0, siktaUitzonderingToegepast: true,
      componenten: [{ ...component, componentVoorraad: 0, bouwbaarUitDitComponent: 0 }],
    }} />);
    expect(screen.getByText(/bouwbaar uit vrije componentvoorraad/)).toHaveTextContent("0 bouwbaar");
    expect(screen.getByText(/montageonderdelen tellen niet mee/)).toBeVisible();
    expect(screen.getByText("LED-01")).toBeVisible();
  });

  it.each([null, 999999])("does not present an unknown Sikta quantity (%s) as buildable stock", (bouwbareEenheden) => {
    render(<ArtikelDetailPage artikel={mockArtikel} beschikbaarheid={{
      ...beschikbaarheid, bouwbareEenheden, siktaUitzonderingToegepast: true, componenten: [],
    }} />);
    expect(screen.getByText("Geen bouwbaar aantal beschikbaar.")).toBeVisible();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("hides buildability for articles outside both calculation paths", () => {
    render(<ArtikelDetailPage artikel={mockArtikel} beschikbaarheid={{
      ...beschikbaarheid, isSamengesteld: false, bouwbareEenheden: null, componenten: [],
    }} />);
    expect(screen.queryByText("Bouwbaarheid")).not.toBeInTheDocument();
  });

  it("shows availability failure without hiding the article", () => {
    render(<ArtikelDetailPage artikel={mockArtikel} beschikbaarheid={null} />);
    expect(screen.getByRole("alert")).toHaveTextContent("De bouwbaarheid kon niet worden geladen.");
    expect(screen.getByRole("heading", { name: "Testartikel" })).toBeVisible();
  });

  it("keeps the view link available but hides the copy action by default", () => {
    render(<ArtikelDetailPage artikel={mockArtikel} />);
    expect(screen.getByRole("link", { name: "Stamdata bekijken" })).toBeVisible();
    expect(screen.queryByRole("link", { name: "Stamdata kopiëren" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Artikeletiket-PDF" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Prijsetiket-PDF" })).toBeEnabled();
  });

  it("carries the exact SKU and filtered overview to the enabled copy form", () => {
    const backHref = "/voorraad?page=3&artnr=100%25";
    render(<ArtikelDetailPage artikel={{ ...mockArtikel, artnr: "100%.ABC" }} backHref={backHref} writesEnabled />);
    expect(screen.getByRole("link", { name: "Stamdata wijzigen" })).toBeVisible();
    const url = new URL(screen.getByRole("link", { name: "Stamdata kopiëren" }).getAttribute("href")!, "https://luna.invalid");
    expect(Object.fromEntries(url.searchParams)).toEqual({ mode: "kopie", artnr: "100%.ABC", returnTo: backHref });
  });
  it("returns to the exact filtered overview when context is supplied", () => {
    render(<ArtikelDetailPage artikel={mockArtikel} backHref="/voorraad?page=3&artnr=AB&lageVoorraad=true" />);
    expect(screen.getByRole("link", { name: /Terug naar overzicht/ })).toHaveAttribute("href", "/voorraad?page=3&artnr=AB&lageVoorraad=true");
  });
  it("renders the omschrijving as heading and the artnr", () => {
    render(<ArtikelDetailPage artikel={mockArtikel} />);
    expect(screen.getByRole("heading", { name: "Testartikel" })).toBeInTheDocument();
    expect(screen.getByText("Artikelnr AB123")).toBeInTheDocument();
  });

  it("renders artikel detail fields", () => {
    render(<ArtikelDetailPage artikel={mockArtikel} />);
    expect(screen.getByText("MERK")).toBeInTheDocument();
    expect(screen.getByText("1234567890123")).toBeInTheDocument();
    expect(screen.getByText("Article de test")).toBeInTheDocument();
  });

  it("renders the algemeen, prijzen and voorraadinformatie sections", () => {
    render(<ArtikelDetailPage artikel={mockArtikel} />);
    expect(screen.getByText("Algemeen")).toBeInTheDocument();
    expect(screen.getByText("Prijzen")).toBeInTheDocument();
    expect(screen.getByText("Voorraadinformatie")).toBeInTheDocument();
  });

  it("shows a Stock badge when the artikel is in stock and no Geblokkeerd badge when it isn't blocked", () => {
    render(<ArtikelDetailPage artikel={mockArtikel} />);
    expect(screen.getByText("Stock")).toBeInTheDocument();
    expect(screen.queryByText("Geblokkeerd")).not.toBeInTheDocument();
  });

  it("shows a Geblokkeerd badge when the artikel is blocked", () => {
    render(<ArtikelDetailPage artikel={{ ...mockArtikel, geblokkeerd: true }} />);
    expect(screen.getByText("Geblokkeerd")).toBeInTheDocument();
  });

  it("renders a back link to the voorraad overview", () => {
    render(<ArtikelDetailPage artikel={mockArtikel} />);
    expect(screen.getByRole("link", { name: /Terug naar overzicht/ })).toHaveAttribute(
      "href",
      "/voorraad"
    );
  });

  it("opens the inventory count or correction with the exact article preselected", () => {
    render(<ArtikelDetailPage artikel={{ ...mockArtikel, artnr: "100%+" }} />);
    expect(screen.getByRole("link", { name: "Inventaris" })).toHaveAttribute("href", "/voorraad/inventaris?artnr=100%25%2B");
    expect(screen.getByRole("link", { name: "Voorraadcorrectie" })).toHaveAttribute("href", "/voorraad/correctie?artnr=100%25%2B");
  });
});
