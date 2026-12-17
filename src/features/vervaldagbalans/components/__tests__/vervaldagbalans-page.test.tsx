// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { VervaldagbalansResponse } from "@/lib/api-client";
import { VervaldagbalansPage } from "../vervaldagbalans-page";

const mockGetVervaldagbalans = vi.fn();

vi.mock("@/lib/api-client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api-client")>();
  return {
    ...actual,
    getVervaldagbalans: (...args: unknown[]) => mockGetVervaldagbalans(...args),
  };
});

afterEach(() => {
  cleanup();
  mockGetVervaldagbalans.mockReset();
});

const EXACT_RESPONSE: VervaldagbalansResponse = {
  peildatum: "2026-12-17",
  generatedAt: "2026-12-17T06:30:00Z",
  filters: {
    modus: "openstaand-vervallen",
    vervalDatum: null,
    alleenVoorschot: false,
    klnr: null,
  },
  exactTotaal: true,
  waarschuwingen: [],
  valutas: ["EUR"],
  aantalFacturen: 2,
  aantalKlanten: 1,
  totalen: {
    vervallen: { totaal: 1000, tot30: 0, d30_60: 1000, d60_90: 0, d90Plus: 0 },
    openstaand: { totaal: 0, tot30: 0, d30_60: 0, d60_90: 0, d90Plus: 0 },
    totaal: { totaal: 1000, tot30: 0, d30_60: 1000, d60_90: 0, d90Plus: 0 },
  },
  items: [
    {
      klnr: 1001,
      klantNaam: "Lichtstudio Alpha",
      telefoon: "03/111.22.33",
      facnr: 260001,
      stempel: "F26-001",
      type: "FAC",
      factuurDatum: "2026-10-01",
      vervalDatum: "2026-10-31",
      termijnDagen: 30,
      dagenVervallen: 47,
      vervallen: true,
      bucket: "d30_60",
      bedrag: 1250.5,
      saldo: 1250.5,
      munt: "EUR",
      voorschot: false,
    },
    {
      klnr: 1001,
      klantNaam: "Lichtstudio Alpha",
      telefoon: "03/111.22.33",
      facnr: 260002,
      stempel: "C26-002",
      type: "CRE",
      factuurDatum: "2026-10-15",
      vervalDatum: "2026-11-14",
      termijnDagen: 30,
      dagenVervallen: 33,
      vervallen: true,
      bucket: "d30_60",
      bedrag: -250.5,
      saldo: -250.5,
      munt: "EUR",
      voorschot: false,
    },
  ],
};

describe("VervaldagbalansPage", () => {
  it("renders exact V12 totals and click-through links to klant and factuur", () => {
    render(<VervaldagbalansPage initialData={EXACT_RESPONSE} />);

    expect(screen.getByText("Exact totaal (V12-pariteit)")).toBeTruthy();
    expect(screen.queryByTestId("exactness-warning")).toBeNull();

    const klantLinks = screen.getAllByRole("link", { name: /1001 — Lichtstudio Alpha/i });
    expect(klantLinks[0].getAttribute("href")).toBe("/klanten/1001");

    const facLink = screen.getByRole("link", { name: "260001" });
    expect(facLink.getAttribute("href")).toBe("/facturatie/260001");

    const creLink = screen.getByRole("link", { name: "260002" });
    expect(creLink.getAttribute("href")).toBe("/facturatie/260002");
  });

  it("blocks totals and displays a blocking warning when exactTotaal is false", () => {
    const nonExact: VervaldagbalansResponse = {
      ...EXACT_RESPONSE,
      exactTotaal: false,
      waarschuwingen: [
        "Meerdere valuta's gevonden (EUR, USD): totaalbedragen worden niet stilzwijgend opgeteld.",
      ],
    };

    render(<VervaldagbalansPage initialData={nonExact} />);

    const alert = screen.getByTestId("exactness-warning");
    expect(alert.textContent).toContain("Blokkerende waarschuwing");
    expect(alert.textContent).toContain("Meerdere valuta's gevonden");
    expect(screen.getByText("Niet exact")).toBeTruthy();
    expect(screen.queryByText("Exact totaal (V12-pariteit)")).toBeNull();
  });

  it("queries backend when V12 selection mode changes", async () => {
    mockGetVervaldagbalans.mockResolvedValueOnce({
      ...EXACT_RESPONSE,
      filters: { ...EXACT_RESPONSE.filters, modus: "30-60" },
    });

    render(<VervaldagbalansPage initialData={EXACT_RESPONSE} />);

    const select = screen.getByLabelText("Selectie (V12)");
    fireEvent.change(select, { target: { value: "30-60" } });

    await waitFor(() => {
      expect(mockGetVervaldagbalans).toHaveBeenCalledWith({
        modus: "30-60",
        vervalDatum: undefined,
        alleenVoorschot: undefined,
        klnr: undefined,
      });
    });
  });

  it("filters rows client-side by type and updates CSV export count", () => {
    render(<VervaldagbalansPage initialData={EXACT_RESPONSE} />);

    expect(screen.getByRole("button", { name: /Exporteer CSV \(2\)/i })).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Filter op type"), {
      target: { value: "CRE" },
    });

    expect(screen.getByRole("button", { name: /Exporteer CSV \(1\)/i })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "260001" })).toBeNull();
    expect(screen.getByRole("link", { name: "260002" })).toBeTruthy();
  });

  it("clears stale report data and disables CSV export when filter validation rejects input", () => {
    render(<VervaldagbalansPage initialData={EXACT_RESPONSE} />);

    const exportBtn = screen.getByRole("button", { name: /Exporteer CSV \(2\)/i });
    expect((exportBtn as HTMLButtonElement).disabled).toBe(false);

    fireEvent.change(screen.getByLabelText("Klantnr (optioneel)"), {
      target: { value: "abc" },
    });

    expect(screen.getByText(/Klantnr moet een positief geheel getal zijn/i)).toBeTruthy();
    const disabledExportBtn = screen.getByRole("button", { name: /Exporteer CSV \(0\)/i });
    expect((disabledExportBtn as HTMLButtonElement).disabled).toBe(true);
    expect(screen.queryByRole("link", { name: "260001" })).toBeNull();
  });
});
