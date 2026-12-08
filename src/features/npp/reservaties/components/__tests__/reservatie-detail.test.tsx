import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { bevestigNppReservatie, getNppReservatieDetail, scanNppReservatie } from "@/lib/api-client";
import { ReservatieDetail } from "../reservatie-detail";

vi.mock("@/lib/api-client", () => ({
  getNppReservatieDetail: vi.fn(),
  scanNppReservatie: vi.fn(),
  bevestigNppReservatie: vi.fn(),
}));
const mockGet = vi.mocked(getNppReservatieDetail);

describe("ReservatieDetail", () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => vi.unstubAllEnvs());

  it("renders header with LVB and EUR amount, plus rows", async () => {
    mockGet.mockResolvedValue({
      bonnr: 100,
      groepnr: 2,
      nBedrag: 1234.5,
      items: [
        {
          lijnnr: 10,
          groepnr: 2,
          artnr: "ART-1",
          omschrijving: "Profiel",
          teLeveren: 1,
          gereserv: 1,
          effectiefGereserv: 1,
          swEffectief: true,
          effectiefStatus: "volledig_effectief",
          kolomtitel: false,
          infolijn: false,
          subtotaal: false,
        },
      ],
    });
    render(<ReservatieDetail bonnr={100} groepnr={2} />);
    expect(await screen.findByRole("heading")).toHaveTextContent(
      "Bon 100 \u00b7 LVB 2",
    );
    expect(screen.getByText(/1\.234,50/)).toBeInTheDocument();
    expect(screen.getByText("Volledig")).toBeInTheDocument();
  });

  it("omits LVB when groepnr is 0", async () => {
    mockGet.mockResolvedValue({
      bonnr: 100,
      groepnr: 0,
      nBedrag: 0,
      items: [],
    });
    render(<ReservatieDetail bonnr={100} />);
    expect(await screen.findByRole("heading")).toHaveTextContent(/^Bon 100$/);
  });

  it("shows errors", async () => {
    mockGet.mockRejectedValue(new Error("Bon niet gevonden"));
    render(<ReservatieDetail bonnr={1} />);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Bon niet gevonden",
    );
  });

  const siktaDetail = {
    bonnr: 100,
    groepnr: 2,
    nBedrag: 0,
    writesEnabled: true,
    items: [{
      lijnnr: 10, groepnr: 2, artnr: "SPOT-1", omschrijving: "Spot",
      teLeveren: 3, gereserv: 3, effectiefGereserv: 1, swEffectief: true,
      effectiefStatus: "gedeeltelijk_effectief" as const,
      variant: "sikta_stock" as const,
      kolomtitel: false, infolijn: false, subtotaal: false,
    }],
  };

  it.each([[false, true], [true, false]])(
    "does not render writes with frontend flag %s and backend flag %s",
    async (frontendFlag, backendFlag) => {
      vi.stubEnv("NEXT_PUBLIC_NPP_RESERVATIE_WRITES_ENABLED", String(frontendFlag));
      mockGet.mockResolvedValue({ ...siktaDetail, writesEnabled: backendFlag });
      render(<ReservatieDetail bonnr={100} groepnr={2} />);
      await screen.findByText("SPOT-1");
      expect(screen.queryByRole("button", { name: /Scan lijn/ })).not.toBeInTheDocument();
    },
  );

  it("accepts the next scanner input after rejecting a barcode", async () => {
    vi.stubEnv("NEXT_PUBLIC_NPP_RESERVATIE_WRITES_ENABLED", "true");
    mockGet.mockResolvedValue(siktaDetail);
    const mockScan = vi.mocked(scanNppReservatie);
    mockScan
      .mockRejectedValueOnce(new Error("Onjuiste barcode"))
      .mockResolvedValueOnce({ status: "gescand", variant: "sikta_stock", aantal: 2, doel: 3 });
    const user = userEvent.setup();
    render(<ReservatieDetail bonnr={100} groepnr={2} />);
    await user.click(await screen.findByRole("button", { name: "Scan lijn 10" }));
    await user.keyboard("FOUT{Enter}");
    expect(await screen.findByRole("alert")).toHaveTextContent("FOUT: Onjuiste barcode");
    expect(screen.getByLabelText("Barcode")).toHaveFocus();
    await user.keyboard("SPOT-1{Enter}");
    expect(mockScan).toHaveBeenNthCalledWith(2, 100, 10, 2, "SPOT-1");
    expect(await screen.findByLabelText(/Geteld aantal/)).toBeInTheDocument();
  });

  it("confirms only a full Sikta scan and retries with the same bon, line, group and target", async () => {
    vi.stubEnv("NEXT_PUBLIC_NPP_RESERVATIE_WRITES_ENABLED", "true");
    mockGet.mockResolvedValue(siktaDetail);
    vi.mocked(scanNppReservatie).mockResolvedValue({
      status: "gescand", variant: "sikta_stock", aantal: 2, doel: 3,
    });
    vi.mocked(bevestigNppReservatie)
      .mockRejectedValueOnce(new Error("Verbinding verbroken"))
      .mockResolvedValueOnce({ status: "al_bevestigd", variant: "sikta_stock", aantal: 0, doel: 3 });
    const user = userEvent.setup();
    render(<ReservatieDetail bonnr={100} groepnr={2} sikta />);
    await user.click(await screen.findByRole("button", { name: "Scan lijn 10" }));
    expect(screen.getByText("Sikta / FUR · voorraadspot")).toBeInTheDocument();
    await user.type(screen.getByLabelText("Barcode"), "SPOT-1{Enter}");
    expect(scanNppReservatie).toHaveBeenCalledWith(100, 10, 2, "SPOT-1");
    const count = await screen.findByLabelText(/Geteld aantal/);
    const confirm = screen.getByRole("button", { name: "Bevestig reservatie" });
    await user.type(count, "1");
    expect(confirm).toBeDisabled();
    expect(bevestigNppReservatie).not.toHaveBeenCalled();
    await user.clear(count);
    await user.type(count, "2");
    await user.click(confirm);
    expect(await screen.findByRole("alert")).toHaveTextContent("Verbinding verbroken");
    await user.click(confirm);
    expect(await screen.findByRole("status")).toHaveTextContent("niets opnieuw geboekt");
    expect(vi.mocked(bevestigNppReservatie).mock.calls).toEqual([
      [100, 10, 2, "SPOT-1", 2, 3],
      [100, 10, 2, "SPOT-1", 2, 3],
    ]);
    await waitFor(() => expect(mockGet).toHaveBeenCalledTimes(2));
  });
});
