import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getNppReservatieDetail } from "@/lib/api-client";
import NppReservatieDetailPage from "../page";

let search = "";
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/npp/reservaties/100",
  useParams: () => ({ bonnr: "100" }),
  useSearchParams: () => new URLSearchParams(search),
}));
vi.mock("@/lib/api-client", () => ({ getNppReservatieDetail: vi.fn() }));
const mockGet = vi.mocked(getNppReservatieDetail);

describe("Npp Reservatie detail page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({
      bonnr: 100,
      groepnr: 0,
      nBedrag: 0,
      items: [],
    });
  });
  afterEach(() => vi.unstubAllEnvs());

  it("fetches without groepnr and links back to the queue", async () => {
    search = "";
    render(<NppReservatieDetailPage />);
    await screen.findByRole("heading");
    expect(mockGet).toHaveBeenCalledWith(100, undefined);
    expect(screen.getByRole("link", { name: /Terug/ })).toHaveAttribute(
      "href",
      "/npp/reservaties",
    );
  });

  it("passes groepnr and links back to the productie tab", async () => {
    search = "groepnr=2";
    render(<NppReservatieDetailPage />);
    await screen.findByRole("heading");
    expect(mockGet).toHaveBeenCalledWith(100, 2);
    expect(screen.getByRole("link", { name: /Terug/ })).toHaveAttribute(
      "href",
      "/npp/reservaties?mode=productie",
    );
  });

  it("shows only group zero when explicitly requested on a mixed-group order", async () => {
    const row = { lijnnr: 1, groepnr: 0, artnr: "A", omschrijving: "Groep nul onderdeel",
      teLeveren: 1, gereserv: 0, effectiefGereserv: 0, swEffectief: false,
      kolomtitel: false, infolijn: false, subtotaal: false, effectiefStatus: "niet_effectief" as const };
    mockGet.mockResolvedValue({
      bonnr: 100, groepnr: 0, nBedrag: 0,
      items: [row, { ...row, lijnnr: 2, groepnr: 2, omschrijving: "Andere groep onderdeel" }],
    });
    search = "groepnr=0&mode=productie";
    render(<NppReservatieDetailPage />);
    expect(await screen.findByText("Groep nul onderdeel")).toBeInTheDocument();
    expect(screen.queryByText("Andere groep onderdeel")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Terug/ })).toHaveAttribute("href", "/npp/reservaties?mode=productie");
  });

  it("passes the LVB group and returns from the Sikta worklist to the Sikta filter", async () => {
    vi.stubEnv("NEXT_PUBLIC_NPP_RESERVATIE_WRITES_ENABLED", "true");
    search = "groepnr=2&mode=sikta";
    render(<NppReservatieDetailPage />);
    expect(await screen.findByRole("heading")).toHaveTextContent("Sikta / FUR");
    expect(mockGet).toHaveBeenCalledWith(100, 2);
    expect(screen.getByRole("link", { name: /Terug/ })).toHaveAttribute(
      "href",
      "/npp/reservaties?mode=sikta",
    );
  });

  it("keeps the shared Sikta/FUR queue when reservation writes are off", async () => {
    vi.stubEnv("NEXT_PUBLIC_NPP_RESERVATIE_WRITES_ENABLED", "false");
    search = "groepnr=2&mode=sikta";
    render(<NppReservatieDetailPage />);
    expect(await screen.findByRole("heading")).toHaveTextContent("Sikta / FUR");
    expect(mockGet).toHaveBeenCalledWith(100, 2);
    expect(screen.getByRole("link", { name: /Terug/ })).toHaveAttribute("href", "/npp/reservaties?mode=sikta");
  });
});
