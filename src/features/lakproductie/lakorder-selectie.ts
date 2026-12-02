import { ONBEKEND, type TeBestellenRegel } from "./lakorder-werklijst";

const saldoFormaat = new Intl.NumberFormat("nl-BE", {
  useGrouping: false,
  maximumSignificantDigits: 21,
});

function bekendeWaarde(waarde: string | null) {
  const tekst = waarde?.trim();
  return tekst && tekst.toLowerCase() !== ONBEKEND.toLowerCase() ? tekst : null;
}

type Bestelcontrole = { reden: string } | { leverancier: string; afwerking: string; maximum: string };

export function controleerBestelregel(
  regel: Pick<TeBestellenRegel, "leverancier" | "kleurTechniekAfwerking" | "kleurOnbepaald" | "maatBevestigd" | "openSaldo">,
): Bestelcontrole {
  const redenen: string[] = [];
  const leverancier = bekendeWaarde(regel.leverancier);
  const afwerking = bekendeWaarde(regel.kleurTechniekAfwerking);
  const { openSaldo } = regel;
  if (!leverancier) redenen.push("Leverancier ontbreekt.");
  if (!afwerking || regel.kleurOnbepaald) redenen.push("Kleur / techniek / afwerking onbepaald.");
  if (regel.maatBevestigd === false) redenen.push("Vereiste maat niet bevestigd.");
  if (openSaldo === null || !Number.isFinite(openSaldo)) redenen.push("Open saldo onbekend.");
  else if (openSaldo <= 0) redenen.push("Geen positief open saldo.");

  if (redenen.length || !leverancier || !afwerking || openSaldo === null) {
    return { reden: redenen.join(" ") };
  }
  return { leverancier, afwerking, maximum: saldoFormaat.format(openSaldo) };
}

function splitsAantal(tekst: string) {
  if (!/^(?:\d+|\d*[.,]\d+)$/.test(tekst)) return null;
  const [geheel, decimalen = ""] = tekst.split(/[.,]/);
  return [(geheel || "0").replace(/^0+(?=\d)/, ""), decimalen.replace(/0+$/, "")] as const;
}

export function geldigBestelaantal(tekst: string, maximum: string): string | null {
  const invoer = splitsAantal(tekst.trim());
  const grens = splitsAantal(maximum);
  if (!invoer || !grens) return null;
  const [geheel, fractie] = invoer;
  const [maxGeheel, maxFractie] = grens;
  if (geheel === "0" && !fractie) return null;
  if (geheel.length > maxGeheel.length || (
    geheel.length === maxGeheel.length &&
    (geheel > maxGeheel || (geheel === maxGeheel && fractie > maxFractie))
  )) return null;
  return fractie ? `${geheel},${fractie}` : geheel;
}
