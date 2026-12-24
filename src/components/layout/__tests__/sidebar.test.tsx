import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Sidebar } from "../sidebar";

const pathname = vi.hoisted(() => vi.fn(() => "/"));
vi.mock("next/navigation", () => ({
  usePathname: pathname,
}));

describe("Sidebar", () => {
  it("renders 'Offertes' collapsed by default with its submenu hidden", () => {
    render(<Sidebar />);
    expect(screen.getByRole("button", { name: /offertes/i })).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("link", { name: /alle offertes/i })).not.toBeInTheDocument();
  });

  it("expands the 'Offertes' submenu on click, revealing 'Alle offertes'", () => {
    render(<Sidebar />);

    fireEvent.click(screen.getByRole("button", { name: /offertes/i }));

    expect(screen.getByRole("button", { name: /offertes/i })).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("link", { name: /alle offertes/i })).toHaveAttribute("href", "/offertes/alle");
  });

  it("collapses the submenu again on a second click", () => {
    render(<Sidebar />);

    const toggle = screen.getByRole("button", { name: /offertes/i });
    fireEvent.click(toggle);
    fireEvent.click(toggle);

    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("link", { name: /alle offertes/i })).not.toBeInTheDocument();
  });

  it("expands the 'Orders & Productie' submenu on click, revealing 'Alle orders' and 'Lakproduktie'", () => {
    render(<Sidebar />);

    fireEvent.click(screen.getByRole("button", { name: /orders & productie/i }));

    expect(screen.getByRole("button", { name: /orders & productie/i })).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("link", { name: /alle orders/i })).toHaveAttribute("href", "/orders/alle");
    expect(screen.getByRole("link", { name: /^lakproduktie$/i })).toHaveAttribute("href", "/lakproduktie");
  });

  it.each([
    ["/voorraad/inventaris", "Voorraad", "Inventaris"],
    ["/voorraad/artikelbeheer/formulier", "Voorraad", "Artikelbeheer"],
    ["/projecten/nieuw", "Projecten", "Nieuw project"],
    ["/bestellingen/open-inkoop", "Bestellingen", "Open inkoop"],
    ["/lakproduktie/opvolging", "Orders & Productie", "Lakproduktie opvolging"],
    ["/voorraad/123", "Voorraad", "Stocklijst"],
  ])("marks only the most specific link as current on %s", (route, section, activeLink) => {
    pathname.mockReturnValueOnce(route);
    render(<Sidebar />);

    expect(screen.getByRole("button", { name: section })).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("link", { current: "page" })).toHaveAccessibleName(activeLink);
  });

  it("does not mark a sibling with a partial path segment as current", () => {
    pathname.mockReturnValueOnce("/voorraad/inventaris-archief");
    render(<Sidebar />);

    expect(screen.getByRole("link", { current: "page" })).toHaveAccessibleName("Stocklijst");
  });

  it("shows the 'Users (dev)' nav item outside production", () => {
    vi.stubEnv("NODE_ENV", "development");
    render(<Sidebar />);
    expect(screen.getByRole("link", { name: /users \(dev\)/i })).toHaveAttribute("href", "/dev-users");
    vi.unstubAllEnvs();
  });

  it("opens Orders & Productie and marks Herstel active on a report detail", () => {
    pathname.mockReturnValueOnce("/herstel/rapporten/35");
    render(<Sidebar />);
    expect(screen.getByRole("button", { name: /orders & productie/i })).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("link", { name: "Herstel" })).toHaveAttribute("href", "/herstel");
    expect(screen.getByRole("link", { name: "Herstel" })).toHaveAttribute("aria-current", "page");
  });

  it("opens Rapportage and marks Documenten afdrukken active on the document page", () => {
    pathname.mockReturnValueOnce("/rapportage/documenten");
    render(<Sidebar />);
    expect(screen.getByRole("button", { name: "Rapportage" })).toHaveAttribute("aria-expanded", "true");
    const link = screen.getByRole("link", { name: "Documenten afdrukken" });
    expect(link).toHaveAttribute("href", "/rapportage/documenten");
    expect(link).toHaveAttribute("aria-current", "page");
  });

  it.each([
    ["Omzet en marge", "/rapportage/omzet-marge"],
    ["Reservaties", "/rapportage/reservaties"],
    ["Inventarisverschillen", "/rapportage/inventarisverschillen"],
    ["Recupel-aangifte", "/rapportage/recupel-aangifte"],
  ])("opens Rapportage and marks %s as the current report", (label, route) => {
    pathname.mockReturnValueOnce(route);
    render(<Sidebar />);

    expect(screen.getByRole("button", { name: "Rapportage" })).toHaveAttribute("aria-expanded", "true");
    const link = screen.getByRole("link", { name: label });
    expect(link).toHaveAttribute("href", route);
    expect(link).not.toHaveAttribute("aria-disabled", "true");
    expect(screen.getByRole("link", { current: "page" })).toBe(link);
  });

  it("offers Export lak productie under Speciaal", () => {
    render(<Sidebar />);
    fireEvent.click(screen.getByRole("button", { name: "Speciaal" }));
    expect(screen.getByRole("link", { name: "Export lak productie" })).toHaveAttribute("href", "/speciaal/lakexport");
  });

  it("hides the 'Users (dev)' nav item when NODE_ENV=production", () => {
    vi.stubEnv("NODE_ENV", "production");
    render(<Sidebar />);
    expect(screen.queryByRole("link", { name: /users \(dev\)/i })).not.toBeInTheDocument();
    vi.unstubAllEnvs();
  });
});
