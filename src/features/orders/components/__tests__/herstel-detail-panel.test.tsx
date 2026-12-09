import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getHerstelConfig } from "@/lib/api/herstel";
import type { BonHerstelItem, HerstelAfkeur } from "@/lib/api/orders";
import { getBonHerstel, createBonHerstel, updateBonHerstel } from "@/lib/api-client";
import { getHerstelAfkeur, createHerstelAfkeur, updateHerstelPlanning } from "@/lib/api/orders";
import { formatDatum } from "@/lib/format";
import { HerstelDetailPanel } from "../herstel-detail-panel";

vi.mock("@/lib/api/herstel", () => ({ getHerstelConfig: vi.fn() }));
vi.mock("@/lib/api-client", () => ({
  getBonHerstel: vi.fn(), createBonHerstel: vi.fn(), updateBonHerstel: vi.fn(),
  bonHerstelNaarDiagnose: vi.fn(), bonHerstelOnderdelenBestellen: vi.fn(), bonHerstelHersteld: vi.fn(),
}));
vi.mock("@/lib/api/orders", () => ({
  getHerstelAfkeur: vi.fn(), createHerstelAfkeur: vi.fn(), updateHerstelPlanning: vi.fn(),
}));

const dossier: BonHerstelItem = {
  bonnr: 42, artnr: "ART-1", omschr: "Lamp", probleem: "Werkt niet", facnr: 17,
  facDatum: null, ordnr: 7, levDatum: null, bestek: false, bestekKosten: 0,
  stempel: "ONTVANGST", herstelling: "ZELF", datum: "2026-12-29", refLev: "",
  rapnr: 0, levnr: 20, locatie: "MAGAZIJN", herstelDatum: "2027-01-04",
  herstelLocatieDatum: "2027-01-12", technieker: "", maxKosten: 0, garantie: false, prior: false, opmTechn: "",
};
const afkeur: HerstelAfkeur = {
  rapnr: 55, bonnr: 42, datum: "2027-01-03", stempel: "O", levnr: 20, naam: "Testleverancier",
  netTel: "", tel: "", land: "", artnr: "ART-1", omschr: "Lamp", probleem: "Werkt niet",
  actieOpm: "", levDatum: "", verzendnota: "", klnr: 22, opgesteld: "", aantal: 1, ordnr: 7, lijnnr: 0,
};

function setGate(writesEnabled: boolean) {
  vi.mocked(getHerstelConfig).mockResolvedValue({ writesEnabled, capabilities: {
    herstelRapportWrite: writesEnabled, herstelRapportStockWrite: writesEnabled,
    herstelBonWrite: writesEnabled, herstelRmaWrite: writesEnabled,
  } });
}
beforeEach(() => {
  vi.resetAllMocks();
  setGate(false);
  vi.mocked(getBonHerstel).mockResolvedValue(dossier);
  vi.mocked(getHerstelAfkeur).mockResolvedValue(afkeur);
});

describe("Herstellingsbon", () => {
  it("disables edit, status, planning and RMA writes when off and exposes related documents", async () => {
    render(<HerstelDetailPanel bonnr={42} />);
    expect(await screen.findByText("Alleen lezen: herstelschrijven staat uit.")).toBeVisible();
    for (const name of ["Bewerken", "Naar diagnose", "Planning opslaan", "Leverancier-RMA aanmaken"]) {
      expect(screen.getByRole("button", { name })).toBeDisabled();
    }
    expect(screen.getByText("Statusdatum: " + formatDatum(dossier.datum))).toBeVisible();
    expect(screen.getByRole("link", { name: "Hersteloverzicht" })).toHaveAttribute("href", "/herstel");
    expect(screen.getByRole("link", { name: "Factuur 17" })).toHaveAttribute("href", "/facturatie/17");
    expect(screen.getByRole("link", { name: "Bestelling 7" })).toHaveAttribute("href", "/bestellingen/7");
  });

  it("does not offer an enabled dossier creation action when off", async () => {
    vi.mocked(getBonHerstel).mockResolvedValue(null);
    render(<HerstelDetailPanel bonnr={42} />);
    expect(await screen.findByRole("button", { name: "Herstel-dossier aanmaken" })).toBeDisabled();
    expect(createBonHerstel).not.toHaveBeenCalled();
  });

  it("keeps linked RMA readable without allowing another one", async () => {
    vi.mocked(getBonHerstel).mockResolvedValue({ ...dossier, rapnr: 55 });
    render(<HerstelDetailPanel bonnr={42} />);
    expect(await screen.findByRole("link", { name: "Testleverancier" })).toHaveAttribute("href", "/leveranciers/20");
    expect(getHerstelAfkeur).toHaveBeenCalledWith(42);
    expect(screen.queryByRole("button", { name: "Leverancier-RMA aanmaken" })).not.toBeInTheDocument();
  });

  it("saves only the planning dates, leaving status date unaffected", async () => {
    const user = userEvent.setup();
    setGate(true);
    vi.mocked(updateHerstelPlanning).mockResolvedValue({ ...dossier, herstelDatum: "2027-01-20", herstelLocatieDatum: null });
    render(<HerstelDetailPanel bonnr={42} />);
    fireEvent.change(await screen.findByLabelText("Hersteldatum", { exact: true }), { target: { value: "2027-01-20" } });
    fireEvent.change(screen.getByLabelText("Hersteldatum ter plaatse"), { target: { value: "" } });
    await user.click(screen.getByRole("button", { name: "Planning opslaan" }));
    expect(updateHerstelPlanning).toHaveBeenCalledWith(42, { herstelDatum: "2027-01-20", herstelLocatieDatum: null });
    expect(updateBonHerstel).not.toHaveBeenCalled();
    expect(screen.getByText("Statusdatum: " + formatDatum(dossier.datum))).toBeVisible();
  });

  it("creates a supplier RMA only through the separate RMA action and shows the linked dossier", async () => {
    const user = userEvent.setup();
    setGate(true);
    vi.mocked(createHerstelAfkeur).mockResolvedValue(afkeur);
    render(<HerstelDetailPanel bonnr={42} />);
    await user.click(await screen.findByRole("button", { name: "Leverancier-RMA aanmaken" }));
    await user.type(screen.getByLabelText("Opmerking bij actie"), "Inspectie");
    await user.click(screen.getByRole("button", { name: "RMA opslaan" }));
    await waitFor(() => expect(createHerstelAfkeur).toHaveBeenCalledWith(42, { aantal: 1, probleem: "Werkt niet", actieOpm: "Inspectie" }));
    expect(await screen.findByText("55")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Leverancier-RMA aanmaken" })).not.toBeInTheDocument();
  });
});
