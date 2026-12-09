import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as api from "@/lib/api/herstel";
import { HerstelOverzichtPage } from "../herstel-overzicht-page";
import { disabled, enabled, page, rapport, werkbon } from "./fixtures";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/lib/api/herstel");

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(api.getHerstelConfig).mockResolvedValue(disabled);
  vi.mocked(api.getHerstelStatussen).mockResolvedValue(page([{
    stempel: "DIAGNOSE", controletijd: 0, swVast: false, swMagazijn: true, swTerPlaatse: false, volgnr: 1,
  }]));
  vi.mocked(api.getHerstelBonnen).mockResolvedValue(page([werkbon], true));
  vi.mocked(api.getHerstelRapporten).mockResolvedValue(page([rapport]));
});

describe("Hersteloverzicht", () => {
  it("lists default worklist and links directly to repair, customer, invoice and purchase order", async () => {
    render(<HerstelOverzichtPage />);
    expect(await screen.findByRole("link", { name: "Bon 42" })).toHaveAttribute("href", "/orders/42?tab=herstel&returnTo=%2Fherstel");
    expect(screen.getByRole("link", { name: "Testklant" })).toHaveAttribute("href", "/klanten/22");
    expect(screen.getByRole("link", { name: "Factuur 17" })).toHaveAttribute("href", "/facturatie/17");
    expect(screen.getByRole("link", { name: "Bestelling 45" })).toHaveAttribute("href", "/bestellingen/45");
    expect(api.getHerstelBonnen).toHaveBeenCalledWith(expect.objectContaining({ stempel: "ALLES BEHALVE HERSTELD", offset: 0 }));
    expect(await screen.findByText("Alleen lezen: herstelschrijven staat uit.")).toBeInTheDocument();
  });

  it("uses status master data, filters and advances the worklist page", async () => {
    const user = userEvent.setup();
    render(<HerstelOverzichtPage />);
    await user.selectOptions(screen.getByLabelText("Status"), await screen.findByRole("option", { name: "DIAGNOSE" }));
    await user.type(screen.getByLabelText("Locatie"), "MAGAZIJN");
    await user.type(screen.getByLabelText("Technieker"), "A");
    await user.type(screen.getByLabelText("Zoekterm"), "Lamp");
    await user.click(screen.getByRole("button", { name: "Zoeken" }));
    await waitFor(() => expect(api.getHerstelBonnen).toHaveBeenLastCalledWith({
      stempel: "DIAGNOSE", locatie: "MAGAZIJN", technieker: "A", q: "Lamp", offset: 0,
    }));
    await user.click(await screen.findByRole("button", { name: "Volgende" }));
    await waitFor(() => expect(api.getHerstelBonnen).toHaveBeenLastCalledWith(expect.objectContaining({ offset: 50, q: "Lamp" })));
  });

  it("opens and filters reports with their link without allowing creation when writes are off", async () => {
    const user = userEvent.setup();
    render(<HerstelOverzichtPage />);
    await user.click(screen.getByRole("tab", { name: "Herstelrapporten" }));
    expect(await screen.findByRole("link", { name: "Rapport 35" })).toHaveAttribute("href", "/herstel/rapporten/35");
    expect(screen.getByRole("button", { name: "Nieuw rapport" })).toBeDisabled();
    await user.selectOptions(screen.getByLabelText("Stempel"), "V");
    await user.type(screen.getByLabelText("Zoekterm"), "Testklant");
    await user.click(screen.getByRole("button", { name: "Zoeken" }));
    await waitFor(() => expect(api.getHerstelRapporten).toHaveBeenLastCalledWith({ stempel: "V", q: "Testklant", offset: 0 }));
    expect(api.createHerstelRapport).not.toHaveBeenCalled();
  });

  it("requires a name before creating a report and opens the resulting detail", async () => {
    const user = userEvent.setup();
    vi.mocked(api.getHerstelConfig).mockResolvedValue(enabled);
    vi.mocked(api.createHerstelRapport).mockResolvedValue(rapport);
    render(<HerstelOverzichtPage initialTab="rapporten" />);
    await waitFor(() => expect(screen.getByRole("button", { name: "Nieuw rapport" })).toBeEnabled());
    await user.click(screen.getByRole("button", { name: "Nieuw rapport" }));
    expect(screen.getByRole("button", { name: "Opslaan" })).toBeDisabled();
    await user.type(screen.getByLabelText("Naam", { exact: true }), "Testklant");
    await user.click(screen.getByRole("button", { name: "Opslaan" }));
    await waitFor(() => expect(api.createHerstelRapport).toHaveBeenCalledWith({ naam: "Testklant" }));
    expect(push).toHaveBeenCalledWith("/herstel/rapporten/35");
  });

  it("fails closed when configuration is unavailable, without blocking reads", async () => {
    vi.mocked(api.getHerstelConfig).mockRejectedValue(new Error("Geen verbinding"));
    render(<HerstelOverzichtPage initialTab="rapporten" />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Schrijfrechten niet beschikbaar");
    expect(await screen.findByRole("link", { name: "Rapport 35" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Nieuw rapport" })).toBeDisabled();
  });
});
