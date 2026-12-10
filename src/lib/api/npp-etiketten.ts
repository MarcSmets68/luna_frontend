import { pathSegment, request } from "./http";

export type ProductieEtiketSoort =
  | "led"
  | "ce"
  | "spot-ce"
  | "qc"
  | "sikta"
  | "box"
  | "spot-box"
  | "tekening"
  | "preproductie"
  | "zaagbon"
  | "montagebon";

export type ProductieEtiketFormaat = "DYMO_101x54" | "GODEX_100x10" | "A4_LANDSCAPE";

interface ProductieEtiketBasis {
  soort: ProductieEtiketSoort;
  formaat: ProductieEtiketFormaat;
  alleenLezen: boolean;
  bonnr: number;
  groepnr: number;
}

export interface LedEtiketItem {
  volgnr: number;
  productienummer: string;
  lijnnr: number;
  lengte: number;
  vermogen: number;
  sturing: string;
  kleur: string;
  spanning: number;
  profieltype: string;
  opgeslagenSerienummer: string;
}

export interface LedEtiketData extends ProductieEtiketBasis {
  soort: "led";
  klant: string;
  referentie: string;
  subreferentie: string;
  profiel: string;
  profieltype: string;
  etiketten: LedEtiketItem[];
}

export interface CeEtiketItem {
  volgnr: number;
  barcode: string;
  serienummerTekst: string;
  datum: string;
  vermogen: number;
  voedingInProfiel: boolean;
  zonderVoeding: boolean;
  geenCeGegevens: boolean;
  kleur: string;
  cri: string;
  website: string;
}

export interface CeEtiketData extends ProductieEtiketBasis {
  soort: "ce";
  profiel: string;
  ceLabelActief: boolean;
  etiketten: CeEtiketItem[];
}

export interface SpotCeEtiketData extends ProductieEtiketBasis {
  soort: "spot-ce";
  subgroepnr: number;
  lijnnr: number;
  spotType: string;
  artnr: string;
  omschrijving: string;
  aantal: number;
  ip: string;
  cri: string;
  lichtkleur: string;
  vermogen: string;
  stroom: string;
  vierDraads: boolean;
  datum: string;
  barcode: string;
  waarschuwing: string;
  website: string;
}

export interface QcEtiketData extends ProductieEtiketBasis {
  soort: "qc";
  klant: string;
  referentie: string;
  subreferentie: string;
  orderTekst: string;
  profiel: string;
  gebruikerDatum: string;
}

export interface SiktaEtiketData extends ProductieEtiketBasis {
  soort: "sikta";
  lijnnr: number;
  artnr: string;
  omschrijving: string;
  extraRegels: string[];
  aantal: number;
}

export interface BoxEtiketData extends ProductieEtiketBasis {
  soort: "box";
  klant: string;
  referentie: string;
  subreferentie: string;
  bonGroepWeergave: string;
  barcode: string;
  labelTekst: string;
  badgeLetter: string;
}

export interface SpotBoxEtiketData extends ProductieEtiketBasis {
  soort: "spot-box";
  subgroepnr: number;
  spotType: string;
  klant: string;
  referentie: string;
  subreferentie: string;
  bonGroepWeergave: string;
  barcode: string;
  labelTekst: string;
  badgeLetter: string;
  heeftLedProductie: boolean;
  prodGroep: string;
}

export interface TekeningEtiketData extends ProductieEtiketBasis {
  soort: "tekening";
  klant: string;
  referentie: string;
  subreferentie: string;
  profiel: string;
  bonGroepWeergave: string;
  barcode: string;
  labelTekst: string;
  badgeLetter: string;
}

export interface PreProductieEtiketData extends ProductieEtiketBasis {
  soort: "preproductie";
  aantal: number;
  klant: string;
  referentie: string;
  subreferentie: string;
  profiel: string;
  bonGroepWeergave: string;
  barcode: string;
  labelTekst: string;
  badgeLetter: string;
}

export interface ZaagbonRegel {
  type: string;
  artnr: string;
  omschrijving: string;
  aantal: number;
  lengte: number;
  voorraad: number;
  magazijn: string;
}

export interface ZaagbonMaat {
  lijnnr: number;
  aantal: number;
  lengte: number;
  opm: string;
}

export interface ZaagbonData extends ProductieEtiketBasis {
  soort: "zaagbon";
  bonGroepWeergave: string;
  barcode: string;
  klant: string;
  referentie: string;
  subreferentie: string;
  profiel: string;
  profielOmschrijving: string;
  profielKleur: string;
  complexeConfiguratie: boolean;
  info: string;
  datum: string;
  regels: ZaagbonRegel[];
  zaagmaten: ZaagbonMaat[];
}

export interface MontagebonData extends ProductieEtiketBasis {
  soort: "montagebon";
  serienummersAlleenLezen: boolean;
  serienummersAanwezig: boolean;
  v12Afwijking: string;
  barcode: string;
  profielnummer: string;
  profiel: string;
  profielOmschrijving: string;
  profielKleur: string;
  subreferentie: string;
  bon: {
    bonnr: number;
    klant: string;
    klantnr: number;
    referentie: string;
    locatie: string;
    datum: string;
    levDatum: string;
    vertegenwoordiger: string;
    transport: string;
    plaatsingWijze: string;
    plaatsingPrijs: string;
  };
  samenvatting: {
    aantalProfielen: number;
    totaleLengte: number;
    aantalCircuits: number;
    totaalVermogen: number;
  };
  montage: {
    type: string;
    orientatie: string;
    positieKabel: string;
    opmerking: string;
    semiMontage: boolean;
    voedingInProfiel: boolean;
    waterRepellent: boolean;
    complexeConfiguratie: boolean;
  };
  artikels: {
    lijnnr: number;
    artnr: string;
    omschrijving: string;
    aantal: number;
    gereserveerd: number;
    voorraad: number;
  }[];
  afmetingen: {
    lijnnr: number;
    aantal: number;
    lengte: number;
    opgeslagenSerienummer: string;
    barcode: string;
  }[];
  componenten: {
    sectie: string;
    ledLijn: number;
    lijnnr: number;
    artnr: string;
    omschrijving: string;
    aantal: number;
    lengte: number;
    compartiment: string;
    circuit: number;
    sturing: string;
    opm: string;
    voorraad: number;
    gereserveerd: number;
  }[];
}

export type ProductieEtiketPayload =
  | LedEtiketData
  | CeEtiketData
  | SpotCeEtiketData
  | QcEtiketData
  | SiktaEtiketData
  | BoxEtiketData
  | SpotBoxEtiketData
  | TekeningEtiketData
  | PreProductieEtiketData
  | ZaagbonData
  | MontagebonData;

export function getProductieEtiket(
  soort: ProductieEtiketSoort,
  bonnr: number,
  groepnr: number,
  options?: { lijnnr?: number; spotType?: string; aantal?: number },
): Promise<ProductieEtiketPayload> {
  const segments = ["npp", "taken", "etiket", soort, bonnr, groepnr];
  if (options?.lijnnr && options.lijnnr > 0) {
    segments.push(options.lijnnr);
  }
  const params = new URLSearchParams();
  if (options?.spotType) params.set("spotType", options.spotType);
  if (options?.aantal && options.aantal > 0) params.set("aantal", String(options.aantal));
  const query = params.toString();
  const path = `/${segments.map(pathSegment).join("/")}${query ? `?${query}` : ""}`;
  return request<ProductieEtiketPayload>("GET", path);
}
