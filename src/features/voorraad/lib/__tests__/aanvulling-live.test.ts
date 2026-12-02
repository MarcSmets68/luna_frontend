import { redirect } from "next/navigation";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { request } from "@/lib/api/http";
import type { AanvullingSnapshotArtikel } from "@/lib/api/voorraad";
import { aanvullingLiveBron } from "../aanvulling-live.server";
import { laadAanvullingWerklijst } from "../aanvulling-werklijst";

vi.mock("@/lib/api/http", () => ({ request: vi.fn() }));

const artikel: AanvullingSnapshotArtikel = {
  artnr: "A",
  omschrijvingNl: "Testartikel",
  groep: "Type & maat",
  leverancierNr: 42,
  leverancier: null,
  stock: true,
  geblokkeerd: false,
  voorraad: 5,
  gereserveerd: 2,
  voorraadMin: 0,
  minimumBewustIngesteld: null,
  externAantal: 40,
  externGereserveerd: 0,
  openInkoop: null,
  bevestigdeLeverdatum: null,
};

describe("live aanvullingbron", () => {
  beforeEach(() => {
    vi.stubEnv("LUNA_AANVULLING_PILOT_GROEP", " Type & maat ");
    vi.stubEnv("LUNA_AANVULLING_PILOT_LEVNR", "42");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.mocked(request).mockReset();
  });

  it("leest de geconfigureerde pilot en houdt nulminimum, negatieve saldi en onbekenden apart", async () => {
    const peildatum = "2026-10-02T09:15:00+02:00";
    vi.mocked(request).mockResolvedValueOnce({
      items: [
        artikel,
        { ...artikel, artnr: "B", minimumBewustIngesteld: true },
        { ...artikel, artnr: "C", gereserveerd: 7, externGereserveerd: null },
        { ...artikel, artnr: "D", voorraad: null, voorraadMin: null, externAantal: null },
      ],
      peildatum,
      afgekapt: true,
    });

    const resultaat = await laadAanvullingWerklijst(aanvullingLiveBron, { groep: "Type & maat" });

    expect(request).toHaveBeenCalledExactlyOnceWith("GET", "/artikel/aanvulling/snapshot?groep=Type%20%26%20maat&levnr=42");
    expect(resultaat).toMatchObject({
      status: "beschikbaar",
      metadata: { peildatum, volledigheid: "afgekapt", actualiteit: "actueel", bron: "live" },
      artikelen: [
        { artnr: "C", beschikbaar: -2, voorraadMin: null, signaal: "dringend", externAantal: 40, externGereserveerd: null },
        { artnr: "A", beschikbaar: 3, voorraadMin: null, signaal: "te-controleren", externGereserveerd: 0, leverancier: null, openInkoop: null, bevestigdeLeverdatum: null },
        { artnr: "D", beschikbaar: null, voorraadMin: null, signaal: "te-controleren", externAantal: null },
        { artnr: "B", beschikbaar: 3, voorraadMin: 0, signaal: "geen-signaal" },
      ],
    });
  });

  it.each([
    ["", "42"],
    ["Profielen", ""],
    ["Profielen", "4.2"],
    ["Profielen", "0"],
  ])("vraagt geen voorraad op met ongeldige pilotscope (%s, %s)", async (groep, levnr) => {
    vi.stubEnv("LUNA_AANVULLING_PILOT_GROEP", groep);
    vi.stubEnv("LUNA_AANVULLING_PILOT_LEVNR", levnr);
    await expect(laadAanvullingWerklijst(aanvullingLiveBron, {})).resolves.toMatchObject({
      status: "niet-beschikbaar",
      reden: "pilot-niet-geconfigureerd",
    });
    expect(request).not.toHaveBeenCalled();
  });

  it("classificeert decimale saldi precies op of net onder het minimum", async () => {
    vi.mocked(request).mockResolvedValueOnce({
      items: [
        { ...artikel, artnr: "A", voorraad: 0.3, gereserveerd: 0.2, voorraadMin: 0.1 },
        { ...artikel, artnr: "B", voorraad: 0.3, gereserveerd: 0.2, voorraadMin: 0.10000000000000002 },
      ],
      peildatum: null,
      afgekapt: false,
    });

    await expect(laadAanvullingWerklijst(aanvullingLiveBron, {})).resolves.toMatchObject({
      artikelen: [
        { artnr: "B", beschikbaar: 0.1, signaal: "onder-minimum" },
        { artnr: "A", beschikbaar: 0.1, signaal: "geen-signaal" },
      ],
    });
  });

  it("laat een redirect bij een verlopen sessie door", async () => {
    vi.mocked(request).mockImplementationOnce(() => redirect("/api/auth/session-expired"));
    await expect(laadAanvullingWerklijst(aanvullingLiveBron, {})).rejects.toMatchObject({
      digest: expect.stringContaining("/api/auth/session-expired"),
    });
  });
});
