import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OffertesPage } from "../offertes-page";
import type { OfferteItem } from "@/lib/api-client";

const pushMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock }),
}));

const mockItems: OfferteItem[] = [
  {
    offnr: 2167769,
    versie: 1,
    datum: "2026-08-07",
    klnr: 14644,
    naam: "CONE LIGHTING BV",
    adres: "CATERSHOFLAAN 70-76",
    postnr: "2170",
    stad: "MERKSEM (ANTWERPEN)",
    munt: "EUR",
    bedrag: 624.49,
    btw: 108.38,
    offgroep: "",
    soort: "DNOM",
    passief: false,
    verloren: false,
    verkocht: false,
    verkoopkans: 0,
    uRef: "Test met kleuren voor RAL setup kost",
    besteldatum: null,
    verkochtdatum: null,
    opm: "",
    stempel: "O",
  },
];

describe("OffertesPage", () => {

  it("uses a light-green background for the table's column headings", () => {
    render(<OffertesPage items={mockItems} page={1} hasMore={false} />);
    expect(screen.getByRole("columnheader", { name: "Klant" }).closest("thead")).toHaveClass("[&_th]:bg-green-100!");
  });

  it("prioritizes 3 mobile columns while retaining matching headings, data and row identity", () => {
    render(<OffertesPage items={mockItems} page={1} hasMore={false} />);
    const table = screen.getByRole("table");
    const headings = table.querySelectorAll("thead th");
    const cells = table.querySelectorAll("tbody tr:first-child td");
    expect(table).toHaveAttribute("data-mobile-columns", "priority");
    expect(cells).toHaveLength(headings.length);
    expect(headings[0]).not.toHaveAttribute("data-mobile-secondary");
    expect(cells[0]).not.toHaveAttribute("data-mobile-secondary");
    expect([...headings].filter((head) => !head.hasAttribute("data-mobile-secondary"))).toHaveLength(3);
    headings.forEach((head, index) => {
      expect(cells[index].hasAttribute("data-mobile-secondary")).toBe(head.hasAttribute("data-mobile-secondary"));
    });
  });
  it("keeps the exact quotation overview context on opening a detail", () => {
    render(<OffertesPage items={mockItems} page={4} hasMore offnr="216" naam="CONE" />);
    fireEvent.click(screen.getByRole("link", { name: "Open offerte 2167769/1" }));
    const detail = new URL(pushMock.mock.lastCall![0], "https://luna.invalid");
    expect(detail.searchParams.get("returnTo")).toBe("/offertes/alle?page=4&offnr=216&naam=CONE");
  });

  it("renders the page heading", () => {
    render(<OffertesPage items={mockItems} page={1} hasMore={false} />);
    expect(screen.getByRole("heading", { name: "Alle offertes" })).toBeInTheDocument();
  });

  it("renders every item's offnr and naam", () => {
    render(<OffertesPage items={mockItems} page={1} hasMore={false} />);
    for (const item of mockItems) {
      expect(screen.getByText(String(item.offnr))).toBeInTheDocument();
      expect(screen.getByText(item.naam)).toBeInTheDocument();
    }
  });

  it("shows an empty state when there are no items", () => {
    render(<OffertesPage items={[]} page={1} hasMore={false} />);
    expect(screen.getByText("Geen offertes gevonden.")).toBeInTheDocument();
  });

  it("shows a disabled 'Vorige' link on the first page and an enabled 'Volgende' link when there is more data", () => {
    render(<OffertesPage items={mockItems} page={1} hasMore={true} />);
    expect(screen.queryByRole("link", { name: /vorige/i })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /volgende/i })).toHaveAttribute("href", "/offertes/alle?page=2");
  });

  it("shows an enabled 'Vorige' link on subsequent pages", () => {
    render(<OffertesPage items={mockItems} page={2} hasMore={false} />);
    expect(screen.getByRole("link", { name: /vorige/i })).toHaveAttribute("href", "/offertes/alle?page=1");
    expect(screen.queryByRole("link", { name: /volgende/i })).not.toBeInTheDocument();
  });

  describe("filters", () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it("renders the Offnr and Klant filter inputs with correct labels/values", () => {
      render(<OffertesPage items={mockItems} page={1} hasMore={false} offnr="216" naam="Cone" />);
      expect(screen.getByLabelText("Offnr")).toHaveValue("216");
      expect(screen.getByLabelText("Klant")).toHaveValue("Cone");
    });

    it("debounces typing in the Offnr filter before navigating and resets to page 1", () => {
      pushMock.mockClear();
      render(<OffertesPage items={mockItems} page={3} hasMore={false} />);

      fireEvent.change(screen.getByPlaceholderText("Offnr."), { target: { value: "2167" } });
      expect(pushMock).not.toHaveBeenCalled();

      act(() => {
        vi.advanceTimersByTime(400);
      });
      expect(pushMock).toHaveBeenCalledWith("/offertes/alle?page=1&offnr=2167");
    });

    it("debounces typing in the Klant filter before navigating and resets to page 1", () => {
      pushMock.mockClear();
      render(<OffertesPage items={mockItems} page={2} hasMore={false} />);

      fireEvent.change(screen.getByPlaceholderText("Klant"), { target: { value: "Cone" } });
      act(() => {
        vi.advanceTimersByTime(400);
      });
      expect(pushMock).toHaveBeenCalledWith("/offertes/alle?page=1&naam=Cone");
    });

    it("resyncs local filter state when props change externally (e.g. browser back/forward) without re-pushing to the URL", () => {
      pushMock.mockClear();
      const { rerender } = render(
        <OffertesPage items={mockItems} page={2} hasMore={false} offnr="216" naam="Cone" />
      );

      // Simulate the browser back button: Next.js re-renders the server
      // component with different props from a URL we did NOT just push
      // ourselves.
      rerender(<OffertesPage items={mockItems} page={1} hasMore={false} offnr="" naam="" />);

      expect(screen.getByLabelText("Offnr")).toHaveValue("");
      expect(screen.getByLabelText("Klant")).toHaveValue("");

      act(() => {
        vi.advanceTimersByTime(400);
      });

      expect(pushMock).not.toHaveBeenCalled();
    });

    it("preserves the current filters when navigating between pages", () => {
      render(<OffertesPage items={mockItems} page={2} hasMore={true} offnr="216" naam="Cone" />);

      expect(screen.getByRole("link", { name: /vorige/i })).toHaveAttribute(
        "href",
        "/offertes/alle?page=1&offnr=216&naam=Cone"
      );
      expect(screen.getByRole("link", { name: /volgende/i })).toHaveAttribute(
        "href",
        "/offertes/alle?page=3&offnr=216&naam=Cone"
      );
    });
  });

  it("navigates to the offerte detail page when a row is clicked", () => {
    pushMock.mockClear();
    render(<OffertesPage items={mockItems} page={1} hasMore={false} />);
    const row = screen.getByRole("link", { name: /open offerte 2167769\/1/i });
    row.click();
    expect(pushMock).toHaveBeenCalledWith("/offertes/2167769/1");
  });

  it("navigates to the offerte detail page when Enter is pressed on a focused row", () => {
    pushMock.mockClear();
    render(<OffertesPage items={mockItems} page={1} hasMore={false} />);
    const row = screen.getByRole("link", { name: /open offerte 2167769\/1/i });
    row.focus();
    row.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    expect(pushMock).toHaveBeenCalledWith("/offertes/2167769/1");
  });

  it("keeps a 'Nieuwe offerte' button on the overview, even when the list is empty", () => {
    render(<OffertesPage items={[]} page={1} hasMore={false} />);
    expect(screen.getByRole("link", { name: "Nieuwe offerte" })).toHaveAttribute("href", "/offertes/nieuw");
  });
});
