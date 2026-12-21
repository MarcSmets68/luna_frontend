import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { ProductieplanningPage } from "../productieplanning-page";
import type { PlanningEntry } from "../../lib/build-planning";

const TODAY = new Date(2026, 9, 22);

const entries: PlanningEntry[] = [
  {
    key: "led-1",
    afdeling: "led-montage",
    bonnr: 101,
    groepnr: 2,
    klant: "Acme",
    artnr: "LED1",
    omschrijving: "Ledstrip",
    aantal: 3,
    datum: "2026-10-23",
    datumSoort: "leverdatum",
    href: "/orders/101",
    referentieLabel: "101 / 2",
    kleur: null,
    status: null,
  },
  {
    key: "lak-1",
    afdeling: "lak",
    bonnr: 202,
    groepnr: null,
    klant: "Beta",
    artnr: "ALU1",
    omschrijving: "Profiel",
    aantal: 6,
    datum: "2026-10-01",
    datumSoort: "lak-deadline",
    href: "/orders/202",
    referentieLabel: "202",
    kleur: "ANO · Brons",
    status: "Nog te bestellen",
  },
  {
    key: "inkoop-1",
    afdeling: "inkoop",
    bonnr: 101,
    groepnr: null,
    klant: "Alu NV",
    artnr: "PROF-1",
    omschrijving: "Profiel · Klant: Acme",
    aantal: 10,
    datum: "2026-10-18",
    datumSoort: "inkoop-leverdatum",
    href: "/bestellingen/9001",
    referentieLabel: "Best. 9001/1",
    secondaryLink: { label: "Bon 101", href: "/orders/101" },
    labels: [
      { text: "Te laat", tone: "warning" },
      { text: "Impact op lak", tone: "warning" },
    ],
    kleur: null,
    status: null,
  },
  {
    key: "plaatsing-1",
    afdeling: "plaatsing",
    bonnr: 101,
    groepnr: null,
    klant: "Acme",
    artnr: "Project X",
    omschrijving: "Te plaatsen",
    aantal: null,
    datum: "2026-10-24",
    datumSoort: "plaatsingsdatum",
    href: "/plaatsingen/300",
    referentieLabel: "Plaatsing 300",
    labels: [{ text: "Open dossier", tone: "default" }],
    kleur: null,
    status: null,
  },
];

describe("ProductieplanningPage", () => {
  it("groups lines per week with distinct date kinds, labels and direct returnTo links", () => {
    render(
      <ProductieplanningPage
        entries={entries}
        datumVan="2026-10-01"
        datumTot="2026-11-30"
        today={TODAY}
      />
    );

    expect(screen.getByRole("heading", { name: "Planning" })).toBeInTheDocument();
    const overdue = screen.getByRole("region", { name: "Achterstallig" });
    expect(within(overdue).getByText("Beta")).toBeInTheDocument();
    expect(within(overdue).getByText("ANO · Brons")).toBeInTheDocument();
    expect(within(overdue).getByText("Inkoop leverdatum")).toBeInTheDocument();
    expect(within(overdue).getByText("Impact op lak")).toBeInTheDocument();
    expect(within(overdue).getByRole("link", { name: "Best. 9001/1" })).toHaveAttribute(
      "href",
      "/bestellingen/9001?returnTo=%2Fplanning%3FdatumVan%3D2026-10-01%26datumTot%3D2026-11-30"
    );

    const week = screen.getByRole("region", { name: "Deze week (week 43)" });
    expect(within(week).getByRole("link", { name: "101 / 2" })).toHaveAttribute(
      "href",
      "/orders/101?returnTo=%2Fplanning%3FdatumVan%3D2026-10-01%26datumTot%3D2026-11-30"
    );
    expect(within(week).getByRole("link", { name: "Plaatsing 300" })).toHaveAttribute(
      "href",
      "/plaatsingen/300?returnTo=%2Fplanning%3FdatumVan%3D2026-10-01%26datumTot%3D2026-11-30"
    );
  });

  it("filters by source", async () => {
    render(<ProductieplanningPage entries={entries} today={TODAY} />);

    await userEvent.click(screen.getByRole("button", { name: "Lak (1)" }));
    expect(screen.queryByText("Alu NV")).not.toBeInTheDocument();
    expect(screen.getByText("Beta")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Inkoop (1)" }));
    expect(screen.getByText("Alu NV")).toBeInTheDocument();
    expect(screen.queryByText("Beta")).not.toBeInTheDocument();
  });

  it("shows per-source load errors and an empty state", () => {
    render(
      <ProductieplanningPage
        entries={[]}
        errors={[
          { afdeling: "lak", message: "Boem" },
          { afdeling: "kantoorplanning", message: "Timeout" },
        ]}
        today={TODAY}
      />
    );
    const alerts = screen.getAllByRole("alert");
    expect(alerts[0]).toHaveTextContent("Lak kon niet geladen worden: Boem");
    expect(alerts[1]).toHaveTextContent("Kantoorplanning kon niet geladen worden: Timeout");
    expect(screen.getByText("Geen open planningslijnen.")).toBeInTheDocument();
  });
});
