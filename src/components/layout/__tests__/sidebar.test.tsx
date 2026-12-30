import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { clearSession, saveSession } from "@/features/auth/session";
import { lakorderProefBeschikbaar } from "@/features/lakproductie/lakorder-proef";
import { Sidebar, SidebarAvailabilityProvider } from "../sidebar";

const pathname = vi.hoisted(() => vi.fn(() => "/"));
vi.mock("next/navigation", () => ({
  usePathname: pathname,
}));

describe("Sidebar", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    clearSession();
  });

  it.each([
    [1, true, false, true],
    [2, false, false, true],
    [3, false, false, false],
    [3, false, true, true],
  ])("shows Facturatie for niveau %i, admin=%s, test mode=%s: %s", (niveau, admin, everyoneAdminActive, allowed) => {
    saveSession({ kode: "TEST", naam: "Testgebruiker", niveau, admin, everyoneAdminActive, expiresAt: "2099-01-01T00:00:00Z" });
    render(<Sidebar />);
    fireEvent.click(screen.getByRole("button", { name: "Rapportage" }));

    if (allowed) {
      expect(screen.getByRole("button", { name: "Facturatie" })).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Omzet en marge" })).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Vervaldagbalans" })).toBeInTheDocument();
    } else {
      expect(screen.queryByRole("button", { name: "Facturatie" })).not.toBeInTheDocument();
      expect(screen.queryByRole("link", { name: "Omzet en marge" })).not.toBeInTheDocument();
      expect(screen.queryByRole("link", { name: "Vervaldagbalans" })).not.toBeInTheDocument();
    }

    expect(screen.getByRole("link", { name: "Omzetanalyse dealers" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Systeem" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Planning" })).toBeInTheDocument();
  });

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
    ["/bestellingen/open-inkoop", "Bestellingen", "Open inkoop"],
    ["/voorraad/123", "Voorraad", "Stocklijst"],
    ["/systeem/gebruikers", "Systeem", "Gebruikers"],
  ])("marks only the most specific link as current on %s", (route, section, activeLink) => {
    pathname.mockReturnValueOnce(route);
    render(<Sidebar />);

    expect(screen.getByRole("button", { name: section })).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("link", { current: "page" })).toHaveAccessibleName(activeLink);
  });

  it("opens Systeem on the parameters page when an authorised session arrives", () => {
    pathname.mockReturnValue("/systeem/parameters");
    try {
      const { rerender } = render(<Sidebar />);
      expect(screen.queryByRole("link", { name: "Systeemparameters" })).not.toBeInTheDocument();
      saveSession({ kode: "TEST", naam: "Testgebruiker", niveau: 1, everyoneAdminActive: false, expiresAt: "2099-01-01T00:00:00Z" });
      rerender(<Sidebar />);
      expect(screen.getByRole("button", { name: "Systeem" })).toHaveAttribute("aria-expanded", "true");
      expect(screen.getByRole("link", { current: "page" })).toHaveAccessibleName("Systeemparameters");
    } finally {
      pathname.mockReturnValue("/");
    }
  });

  it.each([
    ["development", "1", "Lakproduktie opvolging"],
    ["development", undefined, "Lakproduktie"],
    ["production", "1", "Lakproduktie"],
  ])("uses the Lakproduktie route guard in %s with flag %s", (nodeEnv, flag, activeLink) => {
    vi.stubEnv("NODE_ENV", nodeEnv);
    vi.stubEnv("LAKORDER_OPVOLGING", flag);
    pathname.mockReturnValueOnce("/lakproduktie/opvolging");
    render(
      <SidebarAvailabilityProvider lakorderOpvolgingEnabled={lakorderProefBeschikbaar()}>
        <Sidebar />
      </SidebarAvailabilityProvider>
    );

    expect(screen.getByRole("link", { current: "page" })).toHaveAccessibleName(activeLink);
    const link = screen.queryByRole("link", { name: "Lakproduktie opvolging" });
    if (activeLink === "Lakproduktie opvolging") {
      expect(link).toHaveAttribute("href", "/lakproduktie/opvolging");
    } else {
      expect(link).not.toBeInTheDocument();
    }
  });

  it.each(["true", "false", undefined])("filters the Factureren uit pakbon link with flag %s", (flag) => {
    vi.stubEnv("NEXT_PUBLIC_PAKBON_FACTUUR_ENABLED", flag);
    render(<Sidebar />);
    fireEvent.click(screen.getByRole("button", { name: "Facturatie" }));

    expect(screen.getByRole("link", { name: "Alle facturen" })).toHaveAttribute("href", "/facturatie/alle");
    const link = screen.queryByRole("link", { name: "Factureren uit pakbon" });
    if (flag === "true") {
      expect(link).toHaveAttribute("href", "/facturatie/uit-pakbon");
    } else {
      expect(link).not.toBeInTheDocument();
    }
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
