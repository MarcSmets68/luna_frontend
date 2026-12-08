import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import DetailRoute from "@/app/pakbonnen/[paknr]/page";
import { PakbonnenPage } from "../pakbonnen-page";
import type { PakbonItem } from "@/lib/api-client";

const pushMock = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock }),
}));

vi.mock("@/components/layout/app-shell", () => ({
  AppShell: ({ children }: { children: ReactNode }) => children,
}));
vi.mock("@/lib/api-client", () => ({
  getPakbon: vi.fn(() => mockItems[0]),
  getPaklijnen: vi.fn(() => []),
  updatePakbon: vi.fn(),
  deletePakbon: vi.fn(),
  afhalenPakbon: vi.fn(),
  createPaklijn: vi.fn(),
  updatePaklijn: vi.fn(),
  deletePaklijn: vi.fn(),
}));

const mockItems: PakbonItem[] = [
  {
    paknr: 500,
    stempel: "OPEN",
    datum: "2026-08-07",
    klnr: 14644,
    naam: "CONE LIGHTING BV",
    naam1: "",
    adres: "Straat 1",
    postnr: "2170",
    stad: "MERKSEM",
    lnaam: "",
    ladres: "",
    lpostnr: "",
    lstad: "",
    munt: "EUR",
    nBedrag: 100,
    bBedrag: 0,
    totBtw: 21,
    uRef: "",
    opm: "",
    swProforma: false,
    facnr: 0,
    batchnr: 0,
    validatie: false,
    afgedrukt: false,
    afgehaald: false,
    afgehaaldId: "",
    afgehaaldDatum: null,
    afgehaaldUur: "",
    compleet: false,
    tracknr: "",
    verzending: "",
    projectnr: 0,
  },
];

describe("PakbonnenPage", () => {

  it("prioritizes 3 mobile columns while retaining matching headings, data and row identity", () => {
    render(<PakbonnenPage items={mockItems} page={1} hasMore={false} />);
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
  it("renders the pakbon list with paknr and klant", () => {
    render(<PakbonnenPage items={mockItems} page={1} hasMore={false} />);
    expect(screen.getByRole("heading", { name: "Pakbonnen" })).toBeInTheDocument();
    expect(screen.getByText("500")).toBeInTheDocument();
    expect(screen.getByText("CONE LIGHTING BV")).toBeInTheDocument();
  });

  it("shows an empty state when there are no pakbonnen", () => {
    render(<PakbonnenPage items={[]} page={1} hasMore={false} />);
    expect(screen.getByText("Geen pakbonnen gevonden.")).toBeInTheDocument();
  });

  it("does not reset a restored filtered overview to the first page", () => {
    vi.useFakeTimers();
    pushMock.mockClear();
    try {
      render(<PakbonnenPage items={mockItems} page={2} hasMore={false} naam="Atelier" />);
      act(() => vi.advanceTimersByTime(400));
      expect(pushMock).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it("passes the filtered overview to the detail back link", async () => {
    const { unmount } = render(
      <PakbonnenPage items={mockItems} page={2} hasMore={false} paknr="50" naam="CONE & CO" stempel="OPEN" />,
    );
    fireEvent.click(screen.getByRole("link", { name: /open pakbon 500/i }));
    const detailUrl = new URL(pushMock.mock.lastCall?.[0], "http://localhost");
    unmount();

    render(await DetailRoute({
      params: Promise.resolve({ paknr: "500" }),
      searchParams: Promise.resolve({ returnTo: detailUrl.searchParams.get("returnTo") ?? undefined }),
    }));

    expect(screen.getByRole("link", { name: "Terug naar overzicht" })).toHaveAttribute(
      "href",
      "/pakbonnen?page=2&paknr=50&naam=CONE+%26+CO&stempel=OPEN",
    );
  });

  it("navigates to the pakbon detail page on row click", async () => {
    render(<PakbonnenPage items={mockItems} page={1} hasMore={false} />);
    fireEvent.click(screen.getByRole("link", { name: "Open pakbon 500" }));
    expect(pushMock).toHaveBeenCalledWith("/pakbonnen/500");
  });
});
