import type { HerstelConfig, HerstelPage, HerstelRapport, HerstelWerkbon } from "@/lib/api/herstel";

export const enabled: HerstelConfig = {
  writesEnabled: true,
  capabilities: {
    herstelRapportWrite: true, herstelRapportStockWrite: true, herstelBonWrite: true, herstelRmaWrite: true,
  },
};
export const disabled: HerstelConfig = {
  writesEnabled: false,
  capabilities: {
    herstelRapportWrite: false, herstelRapportStockWrite: false, herstelBonWrite: false, herstelRmaWrite: false,
  },
};
export const rapport: HerstelRapport = {
  rapnr: 35, datum: "2026-12-30", stempel: "O", naam: "Testklant", land: "BE",
  netFax: "", fax: "", benaming: "", artnr: "ART-1", omschr: "Lamp", lot: "",
  levDatum: "", verzendnota: "", aantal: 1, probleem: "Lamp start niet", actie: false, actieOpm: "",
  maatregelen: false, nummer: 0, opgesteld: "", goedgekeurd: "", datumAfsluiting: null,
  afsluitOpm: "", stock: false, klassementmap: "", klnr: 22,
};
export const werkbon: HerstelWerkbon = {
  bonnr: 42, klnr: 22, klantNaam: "Testklant", artnr: "ART-1", omschr: "Lamp", probleem: "Start niet",
  stempel: "DIAGNOSE", locatie: "MAGAZIJN", datum: "2026-12-30", herstelDatum: null,
  herstelLocatieDatum: null, technieker: "A", prior: false, garantie: true, bestek: false, rapnr: 0, facnr: 17, ordnr: 45,
};
export const page = <T,>(items: T[], hasMore = false): HerstelPage<T> => ({ items, limit: 50, offset: 0, hasMore });
