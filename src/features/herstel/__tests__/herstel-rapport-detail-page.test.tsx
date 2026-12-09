import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as api from "@/lib/api/herstel";
import { HerstelRapportDetailPage } from "../herstel-rapport-detail-page";
import { disabled, enabled, rapport } from "./fixtures";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/lib/api/herstel");

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(api.getHerstelConfig).mockResolvedValue(enabled);
  vi.mocked(api.getHerstelRapport).mockResolvedValue(rapport);
  vi.mocked(api.getHerstelRapportPreview).mockResolvedValue(rapport);
});

describe("Herstelrapport detail", () => {
  it("renders linked customer and fetches an explicitly read-only preview with writes off", async () => {
    const user = userEvent.setup();
    vi.mocked(api.getHerstelConfig).mockResolvedValue(disabled);
    render(<HerstelRapportDetailPage rapnr={35} />);
    expect(await screen.findByRole("link", { name: "Klant 22" })).toHaveAttribute("href", "/klanten/22");
    expect(screen.getByRole("link", { name: "Terug naar herstelrapporten" })).toHaveAttribute("href", "/herstel?tab=rapporten");
    expect(screen.getByRole("button", { name: "Bewerken" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Vrijgeven (O → V)" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Sluiten (→ D)" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Verwijderen" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Afdrukvoorbeeld (alleen lezen)" }));
    expect(within(await screen.findByRole("region", { name: "Afdrukvoorbeeld" })).getByText("Lamp start niet")).toBeVisible();
    expect(api.getHerstelRapportPreview).toHaveBeenCalledWith(35);
    expect(api.vrijgevenHerstelRapport).not.toHaveBeenCalled();
  });

  it("requires confirmation for release, updates actions and can cancel release", async () => {
    const user = userEvent.setup();
    vi.mocked(api.vrijgevenHerstelRapport).mockResolvedValue({ ...rapport, stempel: "V" });
    vi.mocked(api.annulerenHerstelRapport).mockResolvedValue(rapport);
    render(<HerstelRapportDetailPage rapnr={35} />);
    await user.click(await screen.findByRole("button", { name: "Vrijgeven (O → V)" }));
    expect(api.vrijgevenHerstelRapport).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Bevestigen" }));
    expect(api.vrijgevenHerstelRapport).toHaveBeenCalledWith(35);
    await user.click(await screen.findByRole("button", { name: "Annuleren (V → O)" }));
    await user.click(screen.getByRole("button", { name: "Bevestigen" }));
    expect(api.annulerenHerstelRapport).toHaveBeenCalledWith(35);
    expect(await screen.findByRole("button", { name: "Bewerken" })).toBeEnabled();
  });

  it("edits an open report, then closes with a note and reopens without editing the note", async () => {
    const user = userEvent.setup();
    const updated = { ...rapport, naam: "Gewijzigd" };
    vi.mocked(api.updateHerstelRapport).mockResolvedValue(updated);
    vi.mocked(api.sluitenHerstelRapport).mockResolvedValue({ ...updated, stempel: "D", afsluitOpm: "Afgerond" });
    vi.mocked(api.heropenenHerstelRapport).mockResolvedValue({ ...updated, stempel: "V", afsluitOpm: "Afgerond" });
    render(<HerstelRapportDetailPage rapnr={35} />);
    await user.click(await screen.findByRole("button", { name: "Bewerken" }));
    const input = screen.getByLabelText("Naam", { exact: true });
    await user.clear(input);
    await user.type(input, "Gewijzigd");
    await user.click(screen.getByRole("button", { name: "Opslaan" }));
    expect(api.updateHerstelRapport).toHaveBeenCalledWith(35, { naam: "Gewijzigd" });
    await user.click(screen.getByRole("button", { name: "Sluiten (→ D)" }));
    await user.type(screen.getByLabelText("Afsluitopmerking"), "Afgerond");
    await user.click(screen.getByRole("button", { name: "Bevestigen" }));
    expect(api.sluitenHerstelRapport).toHaveBeenCalledWith(35, { datumAfsluiting: undefined, afsluitOpm: "Afgerond" });
    expect(screen.queryByRole("button", { name: "Bewerken" })).not.toBeInTheDocument();
    await user.click(await screen.findByRole("button", { name: "Heropenen (D → V)" }));
    await user.click(screen.getByRole("button", { name: "Bevestigen" }));
    expect(api.heropenenHerstelRapport).toHaveBeenCalledWith(35);
    expect(screen.getByText("Afgerond")).toBeVisible();
  });

  it("deletes an eligible report only after confirmation and returns to the report list", async () => {
    const user = userEvent.setup();
    vi.mocked(api.deleteHerstelRapport).mockResolvedValue(undefined);
    render(<HerstelRapportDetailPage rapnr={35} />);
    await user.click(await screen.findByRole("button", { name: "Verwijderen" }));
    expect(api.deleteHerstelRapport).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Bevestigen" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/herstel?tab=rapporten"));
    expect(api.deleteHerstelRapport).toHaveBeenCalledWith(35);
  });

  it("requires stock capability for a stock report and locks retry after an unknown outcome", async () => {
    const user = userEvent.setup();
    vi.mocked(api.getHerstelRapport).mockResolvedValue({ ...rapport, stock: true });
    vi.mocked(api.getHerstelConfig).mockResolvedValue({ ...enabled, capabilities: { ...enabled.capabilities, herstelRapportStockWrite: false } });
    vi.mocked(api.sluitenHerstelRapport).mockRejectedValue(new Error("netwerk"));
    render(<HerstelRapportDetailPage rapnr={35} />);
    expect(await screen.findByRole("button", { name: "Vrijgeven (O → V)" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Sluiten (→ D)" }));
    await user.click(screen.getByRole("button", { name: "Bevestigen" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Uitkomst onbekend");
    expect(screen.getByRole("button", { name: "Bevestigen" })).toBeDisabled();
  });

  it("lets a user clear and replace a populated numeric field", async () => {
    const user = userEvent.setup();
    vi.mocked(api.updateHerstelRapport).mockResolvedValue({ ...rapport, aantal: 2.5 });
    render(<HerstelRapportDetailPage rapnr={35} />);
    await user.click(await screen.findByRole("button", { name: "Bewerken" }));
    const aantal = screen.getByRole("spinbutton", { name: "Aantal" });
    expect(aantal).toHaveValue(1);
    await user.clear(aantal);
    expect(aantal).toHaveDisplayValue("");
    await user.type(aantal, "2.5");
    await user.click(screen.getByRole("button", { name: "Opslaan" }));
    expect(api.updateHerstelRapport).toHaveBeenCalledWith(35, { naam: rapport.naam, aantal: 2.5 });
  });
});
