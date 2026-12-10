import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ArtikelDetailPage } from "../artikel-detail-page";
import type { ArtikelItem } from "@/lib/api-client";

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

describe("ArtikelDetailPage", () => {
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
