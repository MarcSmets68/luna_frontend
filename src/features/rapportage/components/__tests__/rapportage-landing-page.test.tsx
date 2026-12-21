import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { RapportageLandingPage } from "../rapportage-landing-page";

describe("RapportageLandingPage", () => {
  it("renders the page title and the Verkoop FUR report card with a link to it", () => {
    render(<RapportageLandingPage />);

    expect(screen.getByRole("heading", { name: "Rapportage" })).toBeInTheDocument();

    const link = screen.getByRole("link", { name: /Verkoop FUR/ });
    expect(link).toBeInTheDocument();
    expect(link).toHaveAttribute("href", "/rapportage/verkoop-fur");
    expect(
      screen.getByText(/Overzicht van dealers met NOMALED\.FUR-orders/)
    ).toBeInTheDocument();
  });

  it("renders the Omzetanalyse dealers report card with a link to it", () => {
    render(<RapportageLandingPage />);

    const link = screen.getByRole("link", { name: /Omzetanalyse dealers/ });
    expect(link).toHaveAttribute("href", "/rapportage/omzetanalyse-dealers");
    expect(screen.getByText(/Omzet en aantallen per artikelcategorie/)).toBeInTheDocument();
  });

  it("links to the order and packing slip reports", () => {
    render(<RapportageLandingPage />);
    expect(screen.getByRole("link", { name: /Klantorders en verzendnota/ }))
      .toHaveAttribute("href", "/rapportage/klantorders");
  });

  it("links to Vervaldagbalans", () => {
    render(<RapportageLandingPage />);
    expect(screen.getByRole("link", { name: /Vervaldagbalans/ }))
      .toHaveAttribute("href", "/rapportage/vervaldagbalans");
  });

  it("links to Omzet en marge", () => {
    render(<RapportageLandingPage />);
    expect(screen.getByRole("link", { name: /Omzet en marge/ }))
      .toHaveAttribute("href", "/rapportage/omzet-marge");
  });

  it("links to Reservaties and Inventarisverschillen", () => {
    render(<RapportageLandingPage />);
    expect(screen.getByRole("link", { name: /^Reservaties/ }))
      .toHaveAttribute("href", "/rapportage/reservaties");
    expect(screen.getByRole("link", { name: /^Inventarisverschillen/ }))
      .toHaveAttribute("href", "/rapportage/inventarisverschillen");
  });

  it("links to Recupel-aangifte", () => {
    render(<RapportageLandingPage />);
    expect(screen.getByRole("link", { name: /Recupel-aangifte/ }))
      .toHaveAttribute("href", "/rapportage/recupel-aangifte");
  });
});
