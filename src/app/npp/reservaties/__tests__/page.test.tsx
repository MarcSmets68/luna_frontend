import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getNppReservatieQueue } from "@/lib/api-client";
import NppReservaties from "../page";

let search = "";
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/npp/reservaties",
  useSearchParams: () => new URLSearchParams(search),
}));
vi.mock("@/lib/api-client", () => ({ getNppReservatieQueue: vi.fn() }));
const mockGet = vi.mocked(getNppReservatieQueue);

describe("Npp Reservaties page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ mode: "direct", dringendDagen: 3, items: [] });
  });
  afterEach(() => vi.unstubAllEnvs());

  it("defaults to direct mode", async () => {
    search = "";
    render(<NppReservaties />);
    expect(
      screen.getByRole("button", { name: "Uitloggen" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Direct" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await screen.findByText("Geen reservaties");
    expect(mockGet).toHaveBeenCalledWith("direct");
  });

  it("reads mode=productie from the URL", async () => {
    search = "mode=productie";
    render(<NppReservaties />);
    await screen.findByText("Geen reservaties");
    expect(mockGet).toHaveBeenCalledWith("productie");
  });

  it("selects the shared Sikta/FUR queue on return even when reservation writes are off", async () => {
    vi.stubEnv("NEXT_PUBLIC_NPP_RESERVATIE_WRITES_ENABLED", "false");
    search = "mode=sikta";
    mockGet.mockResolvedValue({ mode: "sikta", dringendDagen: 3, items: [] });
    render(<NppReservaties />);
    await screen.findByText("Geen reservaties");
    expect(mockGet).toHaveBeenCalledWith("sikta");
    expect(screen.getByRole("tab", { name: "Sikta / FUR" })).toHaveAttribute("aria-selected", "true");
  });
});
