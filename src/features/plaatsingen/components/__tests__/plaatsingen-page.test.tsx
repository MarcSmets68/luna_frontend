import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { StrictMode } from "react";
import userEvent from "@testing-library/user-event";
import DetailRoute from "@/app/plaatsingen/[planr]/page";
import NewRoute from "@/app/plaatsingen/nieuw/page";
import { getDossierConfig, saveDossier } from "@/lib/api/dossiers";
import { PlaatsingDossierEditor } from "../plaatsing-dossier-editor";
import { PlaatsingenPage } from "../plaatsingen-page";
import type { PlaatsingItem } from "../../types";

const pushMock = vi.fn();
const replaceMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock, replace: replaceMock, refresh: vi.fn() }),
}));

vi.mock("@/components/layout/app-shell", () => ({
  AppShell: ({ children }: { children: ReactNode }) => children,
}));
vi.mock("@/lib/api-client", () => ({
  getPlaatsing: vi.fn(() => mockItems[0]),
}));
vi.mock("@/lib/api/dossiers", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/api/dossiers")>(),
  getDossier: vi.fn(async () => null),
  getDossierConfig: vi.fn(async () => null),
  saveDossier: vi.fn(),
}));

const mockItems: PlaatsingItem[] = [
  {
    planr: 24001,
    datum: "2026-03-04",
    klnr: 10423,
    klantNaam: "Interieur Van Damme bvba",
    vrtgw: "JVH",
    vrtgwNaam: "Jan Van Herck",
    project: "1042",
    bonnr: 219034,
    factuur: true,
    datumAfsluiting: "2026-04-18",
    naam: "Interieur Van Damme bvba",
    naam1: "",
    adres: "Steenweg op Gent 112",
    postnr: "9300",
    stad: "Aalst",
    land: "BE",
    lnaam: "Showroom Van Damme",
    lnaam1: "",
    ladres: "Nijverheidslaan 8",
    lpostnr: "9300",
    lstad: "Aalst",
    telefoon: "053/12.34.56",
    gsm: "0475/11.22.33",
    gsm2: "",
    email: "info@vandamme-interieur.be",
    email2: "",
    plaatsingswijze: "Aan uurloon",
    plaatsingsdatum: "2026-04-15",
    prijs: 480,
    locatie: "MAG1",
    swVoorbereiding: true,
    voorbereiding: "",
    swOpvolging: false,
    opvolging: "",
    opm: "",
    facturatie: "",
    klassementmap: "",
    werkbonmap: "",
  },
];

describe("PlaatsingenPage", () => {
  it("returns to the same filtered overview on cancel and from the newly saved detail", async () => {
    const user = userEvent.setup();
    vi.mocked(getDossierConfig).mockResolvedValue({ writesEnabled: true, geenTimingDefault: true, klantContactEnabled: false });
    vi.mocked(saveDossier).mockResolvedValue({ kop: { planr: 24001 } });
    try {
      const list = render(<PlaatsingenPage items={mockItems} page={2} hasMore={true} planr="240" naam="Damme" klnr={10423} sourceHref="/orders/219034" />);
      const link = await screen.findByRole("link", { name: "Nieuwe plaatsing" });
      const createUrl = new URL(link.getAttribute("href")!, "https://luna.invalid");
      const overview = "/plaatsingen?page=2&planr=240&naam=Damme&klnr=10423&returnTo=%2Forders%2F219034";
      expect(createUrl.pathname).toBe("/plaatsingen/nieuw");
      expect(createUrl.searchParams.get("klnr")).toBe("10423");
      expect(createUrl.searchParams.get("returnTo")).toBe(overview);
      list.unmount();

      const route = await NewRoute({ searchParams: Promise.resolve(Object.fromEntries(createUrl.searchParams)) });
      const editor = render(await PlaatsingDossierEditor(route.props));
      expect(screen.getByRole("link", { name: "Annuleren" })).toHaveAttribute("href", overview);
      await user.selectOptions(screen.getByRole("combobox", { name: "Plaatsingswijze" }), "Gratis");
      await user.click(screen.getByRole("button", { name: "Opslaan" }));
      const [detailHref] = replaceMock.mock.calls.at(-1)!;
      const detailUrl = new URL(detailHref, "https://luna.invalid");
      expect(detailUrl.pathname).toBe("/plaatsingen/24001");
      editor.unmount();

      render(await DetailRoute({ params: Promise.resolve({ planr: "24001" }),
        searchParams: Promise.resolve(Object.fromEntries(detailUrl.searchParams)) }));
      expect(screen.getByRole("link", { name: "Terug naar overzicht" })).toHaveAttribute("href", overview);
    } finally {
      vi.mocked(getDossierConfig).mockResolvedValue(null);
    }
  });

  it("broadens only the customer scope without discarding a placement search", () => {
    render(<PlaatsingenPage items={[]} page={3} hasMore={false} klnr={10423} planr="861" naam="Damme" />);
    expect(screen.getByRole("link", { name: "Alle klanten" })).toHaveAttribute("href", "/plaatsingen?page=1&planr=861&naam=Damme");
  });
  it("keeps customer, filters, page and dossier source in the detail's return URL", () => {
    pushMock.mockClear();
    render(<PlaatsingenPage items={mockItems} page={2} hasMore={true} naam="Damme" klnr={10423} sourceHref="/orders/219034" />);
    fireEvent.keyDown(screen.getByRole("link", { name: /open plaatsing 24001/i }), { key: "Enter" });
    const url = new URL(pushMock.mock.calls[0][0], "https://luna.invalid");
    expect(url.pathname).toBe("/plaatsingen/24001");
    const overview = new URL(url.searchParams.get("returnTo")!, url.origin);
    expect(Object.fromEntries(overview.searchParams)).toEqual({ page: "2", naam: "Damme", klnr: "10423", returnTo: "/orders/219034" });
    expect(screen.getByRole("link", { name: "Terug naar dossier" })).toHaveAttribute("href", "/orders/219034");
    expect(screen.getByRole("link", { name: /volgende/i })).toHaveAttribute("href", "/plaatsingen?page=3&naam=Damme&klnr=10423&returnTo=%2Forders%2F219034");
    expect(screen.getByRole("link", { name: "Alle klanten" })).not.toHaveAttribute("href", expect.stringContaining("klnr="));
  });
  it("renders the page heading", () => {
    render(<PlaatsingenPage items={mockItems} page={1} hasMore={false} />);
    expect(screen.getByRole("heading", { name: "Plaatsingen" })).toBeInTheDocument();
    expect(screen.getByRole("note")).toHaveTextContent("Alleen bekijken");
  });

  it("renders every item's planr, klant and status", () => {
    render(<PlaatsingenPage items={mockItems} page={1} hasMore={false} />);
    for (const item of mockItems) {
      expect(screen.getByText(String(item.planr))).toBeInTheDocument();
      expect(screen.getByText(item.klantNaam)).toBeInTheDocument();
    }
    expect(screen.getByText("Afgesloten")).toBeInTheDocument();
  });

  it("shows an empty state when there are no items", () => {
    render(<PlaatsingenPage items={[]} page={1} hasMore={false} />);
    expect(screen.getByText("Geen plaatsingen gevonden.")).toBeInTheDocument();
  });

  it("navigates to the plaatsing detail page when a row is clicked", () => {
    pushMock.mockClear();
    render(<PlaatsingenPage items={mockItems} page={1} hasMore={false} />);
    const row = screen.getByRole("link", { name: /open plaatsing 24001/i });
    row.click();
    expect(pushMock).toHaveBeenCalledWith("/plaatsingen/24001");
  });

  it("passes the filtered overview to the detail back link", async () => {
    const { unmount } = render(
      <PlaatsingenPage items={mockItems} page={2} hasMore={false} planr="240" naam="Damme" />,
    );
    fireEvent.click(screen.getByRole("link", { name: /open plaatsing 24001/i }));
    const detailUrl = new URL(pushMock.mock.lastCall?.[0], "http://localhost");
    unmount();

    render(await DetailRoute({
      params: Promise.resolve({ planr: "24001" }),
      searchParams: Promise.resolve({ returnTo: detailUrl.searchParams.get("returnTo") ?? undefined }),
    }));

    expect(screen.getByRole("link", { name: "Terug naar overzicht" })).toHaveAttribute(
      "href",
      "/plaatsingen?page=2&planr=240&naam=Damme",
    );
  });

  describe("filters", () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it("does not reset the page when a scoped overview remounts in StrictMode", () => {
      pushMock.mockClear();
      render(<StrictMode><PlaatsingenPage items={mockItems} page={2} hasMore={false} planr="86" naam="Atlas" klnr={10423} /></StrictMode>);
      act(() => { vi.advanceTimersByTime(500); });
      expect(pushMock).not.toHaveBeenCalled();
    });

    it("renders the Planr and Klant filter inputs", () => {
      render(<PlaatsingenPage items={mockItems} page={1} hasMore={false} />);
      expect(screen.getByPlaceholderText("Planr.")).toBeInTheDocument();
      expect(screen.getByPlaceholderText("Klant")).toBeInTheDocument();
    });

    it("debounces typing in the Planr filter before navigating and resets to page 1", () => {
      pushMock.mockClear();
      render(<PlaatsingenPage items={mockItems} page={3} hasMore={false} />);

      fireEvent.change(screen.getByPlaceholderText("Planr."), { target: { value: "2400" } });
      expect(pushMock).not.toHaveBeenCalled();

      act(() => {
        vi.advanceTimersByTime(400);
      });
      expect(pushMock).toHaveBeenCalledWith("/plaatsingen?page=1&planr=2400");
    });

    it("preserves the current filters when navigating between pages", () => {
      render(
        <PlaatsingenPage items={mockItems} page={2} hasMore={true} planr="240" naam="Damme" />
      );

      expect(screen.getByRole("link", { name: /vorige/i })).toHaveAttribute(
        "href",
        "/plaatsingen?page=1&planr=240&naam=Damme"
      );
      expect(screen.getByRole("link", { name: /volgende/i })).toHaveAttribute(
        "href",
        "/plaatsingen?page=3&planr=240&naam=Damme"
      );
    });
  });
});
