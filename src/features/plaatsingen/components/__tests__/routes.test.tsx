import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Plaatsingen from "@/app/plaatsingen/page";
import PlaatsingDetail from "@/app/plaatsingen/[planr]/page";
import { getPlaatsing, getPlaatsingen } from "@/lib/api-client";
import { MOCK_PLAATSINGEN } from "../../data/mock-plaatsingen";

vi.mock("@/components/layout/app-shell", () => ({ AppShell: ({ children }: { children: React.ReactNode }) => children }));
vi.mock("@/lib/api-client", () => ({ getPlaatsing: vi.fn(), getPlaatsingen: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
beforeEach(() => vi.clearAllMocks());

describe("plaatsingen server routes", () => {
  it("loads real API list metadata with customer filtering", async () => {
    vi.mocked(getPlaatsingen).mockResolvedValue({ items: [MOCK_PLAATSINGEN[0]], page: 2, pageSize: 25, hasMore: true });
    render(await Plaatsingen({ searchParams: Promise.resolve({ page: "2", naam: "Damme", klnr: "10423", planr: "24" }) }));
    expect(getPlaatsingen).toHaveBeenCalledWith({ page: 2, pageSize: 25, naam: "Damme", klnr: 10423, planr: "24" });
    expect(screen.getByText("Pagina 2")).toBeInTheDocument();
    expect(screen.getByText("Interieur Van Damme bvba")).toBeInTheDocument();
  });

  it("does not silently substitute fixtures on list errors", async () => {
    vi.mocked(getPlaatsingen).mockRejectedValue(new Error("offline"));
    await expect(Plaatsingen({ searchParams: Promise.resolve({}) })).rejects.toThrow("offline");
  });

  it.each(["x", "0", "-1", "1.5", "Infinity"])("rejects invalid planr %s without a backend request", async (planr) => {
    render(await PlaatsingDetail({ params: Promise.resolve({ planr }) }));
    expect(getPlaatsing).not.toHaveBeenCalled();
    expect(screen.getByText(/niet gevonden/i)).toBeInTheDocument();
  });

  it("shows a real 404 as missing and propagates non-404 detail failures", async () => {
    vi.mocked(getPlaatsing).mockResolvedValue(null);
    render(await PlaatsingDetail({ params: Promise.resolve({ planr: "999" }), searchParams: Promise.resolve({ returnTo: "/plaatsingen?page=2&klnr=10423" }) }));
    expect(screen.getByText(/niet gevonden/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Terug naar overzicht" })).toHaveAttribute("href", "/plaatsingen?page=2&klnr=10423");
    vi.mocked(getPlaatsing).mockRejectedValue(new Error("unavailable"));
    await expect(PlaatsingDetail({ params: Promise.resolve({ planr: "999" }) })).rejects.toThrow("unavailable");
  });

  it("passes the filtered overview back to the live detail", async () => {
    vi.mocked(getPlaatsing).mockResolvedValue(MOCK_PLAATSINGEN[0]);
    render(await PlaatsingDetail({ params: Promise.resolve({ planr: "24001" }), searchParams: Promise.resolve({ returnTo: "/plaatsingen?page=2&naam=Damme" }) }));
    expect(screen.getByRole("heading", { name: "Plaatsing 24001" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Terug naar overzicht" })).toHaveAttribute("href", "/plaatsingen?page=2&naam=Damme");
  });
});
