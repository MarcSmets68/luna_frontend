import { getAanvullingSnapshot, type AanvullingSnapshotArtikel } from "@/lib/api/voorraad";
import { AanvullingPilotNietGeconfigureerd, type AanvullingArtikel, type AanvullingBron } from "./aanvulling-werklijst";

function bekendAantal(waarde: number | null) {
  return typeof waarde === "number" && Number.isFinite(waarde) ? waarde : null;
}

function bekendeDatum(waarde: string | null) {
  return typeof waarde === "string" && Number.isFinite(Date.parse(waarde)) ? waarde : null;
}

function mapArtikel(artikel: AanvullingSnapshotArtikel): AanvullingArtikel {
  const minimum = bekendAantal(artikel.voorraadMin);
  return {
    artnr: artikel.artnr,
    omschrijvingNl: artikel.omschrijvingNl ?? "",
    groep: artikel.groep,
    leverancier: artikel.leverancier?.trim() || null,
    stock: artikel.stock,
    geblokkeerd: artikel.geblokkeerd,
    voorraad: bekendAantal(artikel.voorraad),
    gereserveerd: bekendAantal(artikel.gereserveerd),
    voorraadMin: minimum !== null && (minimum > 0 || (minimum === 0 && artikel.minimumBewustIngesteld === true))
      ? minimum : null,
    externAantal: bekendAantal(artikel.externAantal),
    externGereserveerd: bekendAantal(artikel.externGereserveerd),
    openInkoop: bekendAantal(artikel.openInkoop),
    bevestigdeLeverdatum: bekendeDatum(artikel.bevestigdeLeverdatum),
  };
}

export const aanvullingLiveBron: AanvullingBron = {
  async lees() {
    const groep = process.env.LUNA_AANVULLING_PILOT_GROEP?.trim();
    const levnr = process.env.LUNA_AANVULLING_PILOT_LEVNR?.trim();
    if (!groep || !levnr || !/^\d+$/.test(levnr) || Number(levnr) < 1 || Number(levnr) > 2_147_483_647) {
      throw new AanvullingPilotNietGeconfigureerd();
    }

    const { items, peildatum, afgekapt } = await getAanvullingSnapshot(groep, levnr);
    if (!Array.isArray(items) || typeof afgekapt !== "boolean") return null;
    const datum = bekendeDatum(peildatum);
    return {
      artikelen: items.map(mapArtikel),
      peildatum: datum,
      volledigheid: afgekapt ? "afgekapt" : "volledig",
      actualiteit: datum ? "actueel" : "onbekend",
      bron: "live",
    };
  },
};
