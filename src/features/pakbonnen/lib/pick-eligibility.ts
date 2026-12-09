import type { PakbonItem, PaklijnItem } from "@/lib/api/pakbonnen";

export function heeftOpenPick(pakbon: PakbonItem) {
  return pakbon.validatie === false && pakbon.afgehaald === false && pakbon.facnr <= 0;
}

export function heeftLeverbarePaklijn(lijnen: PaklijnItem[]) {
  return lijnen.some((lijn) => !lijn.kolomtitel && !lijn.infolijn && !lijn.subtotaal
    && Number.isFinite(lijn.teLeveren) && lijn.teLeveren !== 0 && lijn.bonnr > 0 && lijn.blijnnr > 0);
}
