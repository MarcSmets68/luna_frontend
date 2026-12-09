import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import Voorraad from "@/app/voorraad/page";
import { getArtikelen } from "@/lib/api-client";
import { isArtikelBeheerEnabled } from "@/lib/api/artikelbeheer";
import { VoorraadPage } from "../voorraad-page";
import { aanvullingFixtureBron } from "../../lib/aanvulling-fixtures";
import { aanvullingLiveBron } from "../../lib/aanvulling-live.server";

vi.mock("@/lib/api-client", () => ({ getArtikelen: vi.fn() }));
vi.mock("@/lib/api/artikelbeheer", () => ({ isArtikelBeheerEnabled: vi.fn() }));
vi.mock("@/components/layout/app-shell", () => ({ AppShell: ({ children }: { children: ReactNode }) => children }));
vi.mock("../voorraad-page", () => ({ VoorraadPage: vi.fn(() => null) }));

describe("voorraad route search", () => {
  it("passes all URL filters to the backend instead of filtering the current page locally", async () => {
    vi.mocked(getArtikelen).mockResolvedValue({ items: [], page: 3, pageSize: 25, hasMore: false });
    render(await Voorraad({ searchParams: Promise.resolve({ page: "3", artnr: "100%", omschrijving: "LED & wit", lageVoorraad: "true", toonGeblokkeerd: "true" }) }));
    expect(getArtikelen).toHaveBeenCalledWith(3, 25, { lageVoorraad: true, geblokkeerd: undefined, artnr: "100%", omschrijving: "LED & wit" });
    expect(vi.mocked(VoorraadPage).mock.calls[0][0]).toMatchObject({ page: 3, artnr: "100%", omschrijving: "LED & wit", lageVoorraad: true, toonGeblokkeerd: true });
    expect(screen.getByRole("link", { name: "Leveranciersprijslijst" })).toHaveAttribute("href", "/voorraad/leveranciersprijslijst");
  });

  it("passes the backend write gate to the article list", async () => {
    vi.mocked(getArtikelen).mockResolvedValue({ items: [], page: 1, pageSize: 25, hasMore: false });
    vi.mocked(isArtikelBeheerEnabled).mockResolvedValueOnce(true);
    render(await Voorraad({ searchParams: Promise.resolve({}) }));
    expect(vi.mocked(VoorraadPage).mock.lastCall?.[0]).toMatchObject({ writesEnabled: true });
  });
});

describe("voorraad route aanvulling nakijken", () => {
  it("houdt externe voorraad, open inkoop en onbekende levering apart van het dringende signaal", async () => {
    vi.mocked(getArtikelen).mockClear();
    using lees = vi.spyOn(aanvullingLiveBron, "lees").mockImplementationOnce(aanvullingFixtureBron.lees);
    render(await Voorraad({ searchParams: Promise.resolve({ weergave: "aanvulling", zoek: "VB-108" }) }));
    expect(lees).toHaveBeenCalledOnce();
    expect(getArtikelen).not.toHaveBeenCalled();
    expect(screen.getByText("Peildatum: Onbekend")).toBeVisible();
    expect(screen.getByText("Voorbeeldgegevens")).toBeVisible();
    const row = screen.getByRole("row", { name: /VB-108/ });
    expect(within(row).getByText("Dringend")).toBeVisible();
    expect(within(row).getByText("Intern beschikbaar is nul of negatief.")).toBeVisible();
    expect(within(row).getByText("Aantal: 20")).toBeVisible();
    expect(within(row).getByText("Gereserveerd: 4")).toBeVisible();
    expect(within(row).getByText("30")).toBeVisible();
    expect(within(row).getByText("Onbekend")).toBeVisible();
    expect(within(row).getByText("0")).toBeVisible();
  });

  it("toont bij een onbereikbare bron een fout in plaats van een leeg resultaat", async () => {
    const lees = vi.spyOn(aanvullingLiveBron, "lees").mockRejectedValueOnce(new Error("onbereikbaar"));
    try {
      render(await Voorraad({ searchParams: Promise.resolve({ weergave: "aanvulling" }) }));
      expect(within(screen.getByRole("alert")).getByText("Voorraadgegevens niet beschikbaar")).toBeVisible();
      expect(screen.queryByRole("table")).not.toBeInTheDocument();
      expect(screen.queryByText(/geen tekorten|geen artikelen/i)).not.toBeInTheDocument();
    } finally {
      lees.mockRestore();
    }
  });

  it("waarschuwt als de bron afgekapt én verouderd is, ook bij een leeg resultaat", async () => {
    const lees = vi.spyOn(aanvullingLiveBron, "lees").mockResolvedValueOnce({
      artikelen: [], peildatum: "2024-01-02", volledigheid: "afgekapt", actualiteit: "verouderd", bron: "voorbeeld",
    });
    try {
      render(await Voorraad({ searchParams: Promise.resolve({ weergave: "aanvulling" }) }));
      const waarschuwing = within(screen.getByRole("status"));
      expect(waarschuwing.getByText(/Onvolledige werklijst/)).toBeVisible();
      expect(waarschuwing.getByText(/Verouderde voorraadgegevens/)).toBeVisible();
      expect(screen.getByText("2/1/2024")).toHaveAttribute("dateTime", "2024-01-02");
    } finally {
      lees.mockRestore();
    }
  });

  it("toont waarom de werklijst niet beschikbaar is als de pilot niet geconfigureerd is", async () => {
    vi.stubEnv("LUNA_AANVULLING_PILOT_GROEP", "");
    try {
      render(await Voorraad({ searchParams: Promise.resolve({ weergave: "aanvulling" }) }));
      expect(within(screen.getByRole("alert")).getByText("Pilot niet geconfigureerd.")).toBeVisible();
      expect(screen.queryByRole("table")).not.toBeInTheDocument();
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
