import JsBarcode from "jsbarcode";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import type {
  BoxEtiketData,
  CeEtiketData,
  LedEtiketData,
  MontagebonData,
  PreProductieEtiketData,
  ProductieEtiketPayload,
  QcEtiketData,
  SiktaEtiketData,
  SpotBoxEtiketData,
  SpotCeEtiketData,
  TekeningEtiketData,
  ZaagbonData,
} from "@/lib/api/npp-etiketten";

const DYMO_101x54: [number, number] = [101, 54];
const GODEX_100x10: [number, number] = [100, 10];
const decFmt = new Intl.NumberFormat("nl-BE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function nieuwEtiket(formaat: [number, number]) {
  return new jsPDF({ unit: "mm", format: formaat, orientation: "landscape" });
}

function nieuwA4Liggend() {
  return new jsPDF({ unit: "mm", format: "a4", orientation: "landscape" });
}

function tekst(
  doc: jsPDF,
  inhoud: string | null | undefined,
  x: number,
  y: number,
  breedte: number,
  grootte: number,
  vet = false,
  align: "left" | "center" | "right" = "left",
) {
  if (!inhoud?.trim()) return;
  const regel = inhoud.replace(/\s+/g, " ").trim();
  doc.setFont("helvetica", vet ? "bold" : "normal").setFontSize(grootte);
  if (doc.getTextWidth(regel) <= breedte) {
    doc.text(regel, x, y, { align });
    return;
  }
  let ingekort = regel;
  while (ingekort && doc.getTextWidth(ingekort + "…") > breedte) {
    ingekort = ingekort.slice(0, -1);
  }
  doc.text(ingekort + "…", x, y, { align });
}

function barcodeCode39(
  doc: jsPDF,
  code: string,
  x: number,
  y: number,
  breedte: number,
  hoogte: number,
  toonTekst = true,
  tekstGrootte = 7.5,
) {
  const schoon = code.trim().toUpperCase().replace(/[^0-9A-Z\-.\s$/+%]/g, "");
  if (!schoon) return;
  const uitvoer: { encodings?: { data: string }[] } = {};
  JsBarcode(uitvoer, schoon, { format: "CODE39", displayValue: false });
  const modules = uitvoer.encodings?.[0]?.data;
  if (!modules) throw new Error(`Barcode kon niet worden gemaakt voor ${code}.`);

  const moduleBreedte = Math.min(0.45, breedte / modules.length);
  const totaleBreedte = modules.length * moduleBreedte;
  doc.setFillColor(0, 0, 0);
  for (const match of modules.matchAll(/1+/g)) {
    doc.rect(x + match.index * moduleBreedte, y, match[0].length * moduleBreedte, hoogte, "F");
  }
  if (toonTekst) {
    doc.setFont("helvetica", "normal").setFontSize(tekstGrootte).setTextColor(0, 0, 0);
    doc.text(`*${schoon}*`, x + totaleBreedte / 2, y + hoogte + 3, { align: "center" });
  }
}

function bedradingTabel(sturing: string): [string, string][] {
  switch (sturing.toUpperCase()) {
    case "RGB":
      return [
        ["+", "Zwart"],
        ["R", "Rood"],
        ["G", "Groen"],
        ["B", "Blauw"],
      ];
    case "RGBW":
      return [
        ["+", "Zwart"],
        ["R", "Rood"],
        ["G", "Groen"],
        ["B", "Blauw"],
        ["W", "Wit"],
      ];
    case "BICOLOR":
    case "TW":
      return [
        ["+", "Zwart"],
        ["WW", "Geel"],
        ["CW", "Wit"],
      ];
    case "INBOUW":
      return [
        ["L", "Bruin"],
        ["N", "Blauw"],
      ];
    default:
      return [
        ["+", "Rood"],
        ["-", "Zwart"],
      ];
  }
}

function tekenCeSymbool(doc: jsPDF, x: number, y: number, schaal = 1) {
  doc.setDrawColor(0, 0, 0).setTextColor(0, 0, 0);
  doc.setFont("helvetica", "bold").setFontSize(8 * schaal);
  doc.text("CE", x, y + 3.2 * schaal);
  // Compact WEEE-symbool (gestreepte container)
  const bx = x + 6.5 * schaal;
  const by = y + 0.3 * schaal;
  doc.setLineWidth(0.22);
  doc.rect(bx, by + 0.6 * schaal, 2.2 * schaal, 2.6 * schaal);
  doc.line(bx - 0.3 * schaal, by + 0.6 * schaal, bx + 2.5 * schaal, by + 0.6 * schaal);
  doc.line(bx - 0.3 * schaal, by + 0.3 * schaal, bx + 2.5 * schaal, by + 3.4 * schaal);
  doc.line(bx + 2.5 * schaal, by + 0.3 * schaal, bx - 0.3 * schaal, by + 3.4 * schaal);
}

/** 1. NPP LED-productielabel (V12 EtiketLed.p — DYMO 101x54 mm) */
export function ledEtiketPdf(data: LedEtiketData): jsPDF {
  const doc = nieuwEtiket(DYMO_101x54);
  const items = data.etiketten.length
    ? data.etiketten
    : [
        {
          volgnr: 1,
          productienummer: `${data.bonnr}-${data.groepnr}-1`,
          lijnnr: 1,
          lengte: 0,
          vermogen: 0,
          sturing: "Mono",
          kleur: "",
          spanning: 24,
          profieltype: data.profieltype || data.profiel,
          opgeslagenSerienummer: "",
        },
      ];

  items.forEach((item, index) => {
    if (index > 0) doc.addPage(DYMO_101x54, "landscape");
    doc.setTextColor(0, 0, 0).setDrawColor(0, 0, 0);
    tekst(doc, item.productienummer, 4, 11, 64, 22, true);
    tekst(doc, data.klant, 4, 18, 64, 11, true);
    tekst(doc, data.referentie, 4, 24, 64, 9.5);
    tekst(doc, data.subreferentie, 4, 29, 64, 9);
    const profielRegel = `${item.profieltype || data.profiel} - ${decFmt.format(item.lengte)} m`;
    tekst(doc, profielRegel, 4, 36, 64, 10, true);
    tekst(doc, `${decFmt.format(item.vermogen)} Watt`, 4, 42, 34, 9.5);
    tekst(doc, item.kleur, 38, 42, 30, 9.5);
    tekst(doc, `${item.spanning}V`, 4, 49, 30, 11, true);

    // Rechterzijde: spanning + bedradingstabel
    doc.setLineWidth(0.3).line(70, 4, 70, 50);
    tekst(doc, `${item.spanning}V`, 85, 11, 26, 13, true, "center");
    tekst(doc, item.sturing, 85, 17, 26, 8.5, true, "center");
    const rijen = bedradingTabel(item.sturing);
    let y = 23;
    for (const [pool, kleur] of rijen) {
      tekst(doc, pool, 73, y, 8, 8.5, true);
      tekst(doc, kleur, 82, y, 16, 8.5);
      y += 5;
    }
  });
  return doc;
}

/** 2. CE-label (V12 EtiketCE.p — GoDex 100x10 mm) */
export function ceEtiketPdf(data: CeEtiketData): jsPDF {
  const doc = nieuwEtiket(GODEX_100x10);
  const items = data.etiketten.length
    ? data.etiketten
    : [
        {
          volgnr: 1,
          barcode: `${data.bonnr}-${data.groepnr}`,
          serienummerTekst: `*${data.bonnr}-${data.groepnr}-1*`,
          datum: "",
          vermogen: 0,
          voedingInProfiel: false,
          zonderVoeding: true,
          geenCeGegevens: false,
          kleur: "",
          cri: "",
          website: "www.NOMALED.be",
        },
      ];

  items.forEach((item, index) => {
    if (index > 0) doc.addPage(GODEX_100x10, "landscape");
    doc.setTextColor(0, 0, 0);
    tekenCeSymbool(doc, 2, 1.5, 0.9);
    tekst(doc, item.zonderVoeding ? "24V DC" : "230V AC", 2, 8.8, 16, 5.5, true);

    if (!item.geenCeGegevens) {
      tekst(doc, item.datum, 19, 3.3, 22, 5.5);
      const spanningTekst = item.zonderVoeding
        ? `24V DC  ${decFmt.format(item.vermogen)}W`
        : `230V AC ${decFmt.format(item.vermogen)}W 50Hz`;
      tekst(doc, spanningTekst, 19, 6.2, 34, 5.8, true);
      const kleurCri = [item.kleur, item.cri ? `CRI${item.cri}` : ""].filter(Boolean).join(" ");
      tekst(doc, kleurCri, 19, 8.9, 34, 5.5);
    }

    barcodeCode39(doc, item.barcode, 54, 1.0, 26, 4.8, false);
    tekst(doc, item.serienummerTekst, 67, 8.8, 28, 5.2, false, "center");
    tekst(doc, item.website || "www.NOMALED.be", 98, 6.0, 17, 5.2, true, "right");
  });
  return doc;
}

/** 3. Spot-CE label (V12 EtiketSpotCE.p — GoDex 100x10 mm) */
export function spotCeEtiketPdf(data: SpotCeEtiketData): jsPDF {
  const doc = nieuwEtiket(GODEX_100x10);
  const aantal = Math.max(1, Math.min(data.aantal || 1, 200));

  for (let i = 0; i < aantal; i++) {
    if (i > 0) doc.addPage(GODEX_100x10, "landscape");
    doc.setTextColor(0, 0, 0);
    if (data.vierDraads) {
      tekst(doc, "W+ RED   W- BLK", 1.5, 3.4, 20, 4.6, true);
      tekst(doc, "C+ BRN   C- WHT", 1.5, 6.6, 20, 4.6, true);
    } else {
      tekst(doc, "+ RED", 1.5, 3.8, 16, 5.2, true);
      tekst(doc, "- BLACK", 1.5, 7.6, 16, 5.2, true);
    }

    tekenCeSymbool(doc, 20, 1.5, 0.85);
    const spec1 = [data.ip, data.cri, data.lichtkleur].filter(Boolean).join(" · ");
    const spec2 = [data.stroom, data.vermogen, data.datum].filter(Boolean).join(" · ");
    tekst(doc, spec1, 32, 3.2, 30, 5.0, true);
    tekst(doc, spec2, 32, 6.0, 30, 4.8);
    tekst(doc, data.waarschuwing || "Do not connect under voltage", 32, 8.8, 34, 4.5, true);

    barcodeCode39(doc, data.barcode, 66, 0.8, 20, 4.4, false);
    tekst(doc, data.artnr, 76, 7.2, 22, 4.6, true, "center");
    tekst(doc, data.website || "www.nomaled.be", 98.5, 9.0, 22, 4.6, false, "right");
  }
  return doc;
}

/** 4. QC-label (V12 EtiketQC.p — DYMO 101x54 mm) */
export function qcEtiketPdf(data: QcEtiketData): jsPDF {
  const doc = nieuwEtiket(DYMO_101x54);
  doc.setTextColor(0, 0, 0);
  tekst(doc, data.klant, 5, 11, 91, 17, true);
  tekst(doc, data.referentie, 5, 19, 91, 13);
  tekst(doc, data.subreferentie, 5, 25, 91, 11);
  tekst(doc, data.orderTekst || `Order ${data.bonnr}-${data.groepnr}`, 5, 34, 62, 16, true);
  tekst(doc, data.profiel, 5, 42, 62, 12);
  tekst(doc, data.gebruikerDatum, 5, 50, 56, 9.5);
  doc.setFont("helvetica", "bold").setFontSize(38);
  doc.text("QC", 96, 48, { align: "right" });
  return doc;
}

/** 5. Sikta-etiket (V12 EtiketSikta.p — DYMO 101x54 mm) */
export function siktaEtiketPdf(data: SiktaEtiketData): jsPDF {
  const doc = nieuwEtiket(DYMO_101x54);
  const aantal = Math.max(1, Math.min(data.aantal || 1, 200));

  for (let i = 0; i < aantal; i++) {
    if (i > 0) doc.addPage(DYMO_101x54, "landscape");
    doc.setTextColor(0, 0, 0);
    tekst(doc, data.artnr, 5, 10, 91, 15, true);
    doc.setFont("helvetica", "normal").setFontSize(10);
    const regels = doc.splitTextToSize(data.omschrijving || "", 90) as string[];
    let y = 17;
    for (const r of regels.slice(0, 4)) {
      doc.text(r, 5, y);
      y += 4.5;
    }
    for (const extra of data.extraRegels.slice(0, 2)) {
      tekst(doc, extra, 5, y, 90, 9, true);
      y += 4.3;
    }
    tekenCeSymbool(doc, 5, 44, 1.1);
    doc.setFont("helvetica", "bold").setFontSize(13);
    doc.text("NOMALED", 96, 49, { align: "right" });
  }
  return doc;
}

function tekenStandaardLabelMetBadge(
  doc: jsPDF,
  opts: {
    klant: string;
    referentie: string;
    subreferentie: string;
    profiel?: string;
    bonGroepWeergave: string;
    barcode: string;
    labelTekst: string;
    badgeLetter: string;
    prodGroep?: string;
  },
) {
  doc.setTextColor(0, 0, 0).setDrawColor(0, 0, 0);
  tekst(doc, opts.klant, 4, 9, 82, 15, true);
  tekst(doc, opts.referentie ? `Ref: ${opts.referentie}` : "", 4, 15, 82, 10);
  tekst(doc, opts.subreferentie, 4, 20, 82, 9.5);
  if (opts.profiel) {
    tekst(doc, `Profiel: ${opts.profiel}`, 4, 25, 82, 10, true);
  }
  if (opts.prodGroep) {
    tekst(doc, opts.prodGroep, 82, 25, 22, 9.5, true, "right");
  }
  tekst(doc, opts.bonGroepWeergave, 4, 36, 78, 25, true);
  barcodeCode39(doc, opts.barcode, 4, 39, 72, 10, true, 7.5);

  // Gekantelde labeltekst rechts + zwart vierkant met witte letter (zoals V12)
  doc.setFont("helvetica", "bold").setFontSize(8.5);
  doc.text(opts.labelTekst, 95, 33, { angle: 90 });

  doc.setFillColor(0, 0, 0);
  doc.rect(83, 37, 14, 14, "F");
  doc.setTextColor(255, 255, 255).setFont("helvetica", "bold").setFontSize(22);
  doc.text(opts.badgeLetter || "B", 90, 47.5, { align: "center" });
  doc.setTextColor(0, 0, 0);
}

/** 6. Boxlabel (V12 LstBoxLabel.p — DYMO 101x54 mm) */
export function boxEtiketPdf(data: BoxEtiketData): jsPDF {
  const doc = nieuwEtiket(DYMO_101x54);
  tekenStandaardLabelMetBadge(doc, data);
  return doc;
}

/** 7. Spot-boxlabel (V12 LstSpotBoxLabel.p — DYMO 101x54 mm) */
export function spotBoxEtiketPdf(data: SpotBoxEtiketData): jsPDF {
  const doc = nieuwEtiket(DYMO_101x54);
  tekenStandaardLabelMetBadge(doc, {
    ...data,
    prodGroep: data.heeftLedProductie ? data.prodGroep : undefined,
  });
  return doc;
}

/** 8. Productietekening-label (V12 LstProductietekeningLabel.p — DYMO 101x54 mm) */
export function tekeningEtiketPdf(data: TekeningEtiketData): jsPDF {
  const doc = nieuwEtiket(DYMO_101x54);
  tekenStandaardLabelMetBadge(doc, data);
  return doc;
}

/** 9. Préproductie-label (V12 LstPréProductieLabel.p — DYMO 101x54 mm) */
export function preProductieEtiketPdf(data: PreProductieEtiketData): jsPDF {
  const doc = nieuwEtiket(DYMO_101x54);
  const aantal = Math.max(1, Math.min(data.aantal || 1, 100));
  for (let i = 0; i < aantal; i++) {
    if (i > 0) doc.addPage(DYMO_101x54, "landscape");
    tekenStandaardLabelMetBadge(doc, data);
  }
  return doc;
}

/** 10. Zaagbon / Zaaglijst (V12 LstZaagBon.p — A4 liggend) */
export function zaagbonPdf(data: ZaagbonData): jsPDF {
  const doc = nieuwA4Liggend();
  doc.setTextColor(0, 0, 0);

  tekst(doc, "NOMALED", 14, 15, 60, 18, true);
  tekst(doc, "ZAAGLIJST", 148, 15, 80, 18, true, "center");
  barcodeCode39(doc, data.barcode, 220, 8, 63, 10, true, 8);

  tekst(doc, data.bonGroepWeergave, 14, 26, 90, 20, true);
  tekst(doc, `Klant: ${data.klant}`, 108, 22, 105, 11, true);
  tekst(doc, `Ref: ${data.referentie}${data.subreferentie ? ` · ${data.subreferentie}` : ""}`, 108, 28, 105, 9.5);
  tekst(
    doc,
    `Profiel: ${data.profiel}${data.profielKleur ? ` (${data.profielKleur})` : ""}`,
    14,
    35,
    180,
    11,
    true,
  );
  if (data.profielOmschrijving) {
    tekst(doc, data.profielOmschrijving, 14, 40, 260, 9.5);
  }

  let y = 45;
  if (data.complexeConfiguratie) {
    doc.setFillColor(220, 38, 38);
    doc.rect(14, y, 269, 9, "F");
    doc.setTextColor(255, 255, 255).setFont("helvetica", "bold").setFontSize(10.5);
    doc.text("COMPLEXE CONFIGURATIE — Productietekening is nodig voor zaagopdracht", 148, y + 6, {
      align: "center",
    });
    doc.setTextColor(0, 0, 0);
    y += 12;
  }

  if (data.info) {
    tekst(doc, `Info: ${data.info}`, 14, y + 3, 269, 9.5, true);
    y += 8;
  }

  autoTable(doc, {
    startY: y,
    head: [["Type", "Artikel", "Omschrijving", "Aantal", "Lengte (m)", "Voorraad", "Magazijn"]],
    body: data.regels.map((r) => [
      r.type,
      r.artnr,
      r.omschrijving,
      String(r.aantal),
      decFmt.format(r.lengte),
      decFmt.format(r.voorraad),
      r.magazijn,
    ]),
    styles: { fontSize: 9, cellPadding: 2 },
    headStyles: { fillColor: [30, 41, 59], textColor: 255 },
    margin: { left: 14, right: 14 },
  });

  if (data.zaagmaten.length > 0) {
    const nextY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? y + 30;
    tekst(doc, "Zaagmaten", 14, nextY + 8, 80, 11, true);
    autoTable(doc, {
      startY: nextY + 11,
      head: [["Regel", "Aantal", "Lengte (m)", "Opmerking / Serienummer"]],
      body: data.zaagmaten.map((m) => [String(m.lijnnr), String(m.aantal), decFmt.format(m.lengte), m.opm || "—"]),
      styles: { fontSize: 9, cellPadding: 2 },
      headStyles: { fillColor: [71, 85, 105], textColor: 255 },
      margin: { left: 14, right: 14 },
    });
  }

  tekst(doc, `Alleen lezen · Afgedrukt op ${data.datum}`, 14, 203, 140, 8);
  return doc;
}

/** 11. Montagebon (V12 LstMontage.p — A4 liggend, STRIKT ALLEEN LEZEN) */
export function montagebonPdf(data: MontagebonData): jsPDF {
  const doc = nieuwA4Liggend();
  doc.setTextColor(0, 0, 0);

  // Header
  tekst(doc, "NOMALED — MONTAGEBON", 14, 14, 120, 16, true);
  tekst(doc, `Productie ${data.bonnr}-${data.groepnr}`, 14, 21, 100, 12, true);
  if (data.profielnummer) tekst(doc, `Profielnr: ${data.profielnummer}`, 116, 21, 70, 10, true);
  barcodeCode39(doc, data.barcode, 220, 7, 63, 10, true, 8);

  // Verplichte V12-afwijkingsbanner (alleen lezen)
  doc.setFillColor(254, 243, 199);
  doc.setDrawColor(217, 119, 6);
  doc.rect(14, 25, 269, 8.5, "FD");
  doc.setTextColor(120, 53, 15).setFont("helvetica", "bold").setFontSize(7.8);
  doc.text(
    "ALLEEN LEZEN (afwijking t.o.v. V12 LstMontage.p): bestaande serienummers (bon_led.opm) worden ongewijzigd getoond en nooit herberekend; voorraad/reservatie live zonder terugschrijven.",
    16,
    30.3,
    { maxWidth: 265 },
  );
  doc.setTextColor(0, 0, 0);

  // Order- & klantgegevens
  const b = data.bon;
  tekst(doc, `Orderbev.: ${b.bonnr}   Datum: ${b.datum}   Deadline: ${b.levDatum || "—"}   Vrtgw: ${b.vertegenwoordiger || "—"}`, 14, 39, 269, 9);
  tekst(doc, `Klant: ${b.klant} (${b.klantnr})   Locatie: ${b.locatie || "—"}   Transport: ${b.transport || "—"}`, 14, 44, 269, 9, true);
  tekst(doc, `Ref: ${b.referentie || "—"}   Subref: ${data.subreferentie || "—"}   Profiel: ${data.profiel} ${data.profielKleur ? `(${data.profielKleur})` : ""}`, 14, 49, 269, 9);

  // Alerts
  const badges: string[] = [];
  if (data.montage.complexeConfiguratie) badges.push("COMPLEXE CONFIGURATIE");
  if (data.montage.semiMontage) badges.push("SEMIMONTAGE");
  if (data.montage.voedingInProfiel) badges.push("VOEDING IN PROFIEL");
  if (data.montage.waterRepellent) badges.push("WATER REPELLENT");
  let y = 54;
  if (badges.length > 0) {
    doc.setFillColor(220, 38, 38);
    doc.rect(14, y, 269, 7, "F");
    doc.setTextColor(255, 255, 255).setFont("helvetica", "bold").setFontSize(9);
    doc.text(badges.join("  ·  "), 148, y + 4.8, { align: "center" });
    doc.setTextColor(0, 0, 0);
    y += 10;
  }

  // Samenvatting + Montage
  const s = data.samenvatting;
  tekst(
    doc,
    `Profielen: ${s.aantalProfielen}  |  Totale lengte: ${decFmt.format(s.totaleLengte)} m  |  Circuits: ${s.aantalCircuits}  |  Totaal vermogen: ${decFmt.format(s.totaalVermogen)} W`,
    14,
    y + 3,
    269,
    9.5,
    true,
  );
  tekst(
    doc,
    `Montage: ${data.montage.type || "—"}  |  Oriëntatie: ${data.montage.orientatie || "—"}  |  Positie kabel: ${data.montage.positieKabel || "—"}${data.montage.opmerking ? `  |  Opm: ${data.montage.opmerking}` : ""}`,
    14,
    y + 8,
    269,
    8.5,
  );
  y += 12;

  // Tabel 1: Aantal + Afmetingen (met bestaande bon_led.opm serienummers)
  autoTable(doc, {
    startY: y,
    head: [["Regel", "Aantal", "Lengte (m)", "Opgeslagen serienummer (bon_led.opm)", "Barcode"]],
    body: data.afmetingen.map((a) => [
      String(a.lijnnr),
      String(a.aantal),
      decFmt.format(a.lengte),
      a.opgeslagenSerienummer || "Nog niet toegekend (alleen lezen)",
      `*${a.barcode}*`,
    ]),
    styles: { fontSize: 8.5, cellPadding: 1.8 },
    headStyles: { fillColor: [30, 41, 59], textColor: 255 },
    margin: { left: 14, right: 14 },
  });

  // Tabel 2: Artikels (bonlijnen)
  if (data.artikels.length > 0) {
    const afterAfm = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? y + 25;
    autoTable(doc, {
      startY: afterAfm + 4,
      head: [["Bonlijn", "Artikel", "Omschrijving", "Aantal", "Gereserveerd (live)", "Voorraad (live)"]],
      body: data.artikels.map((a) => [
        String(a.lijnnr),
        a.artnr,
        a.omschrijving,
        decFmt.format(a.aantal),
        decFmt.format(a.gereserveerd),
        decFmt.format(a.voorraad),
      ]),
      styles: { fontSize: 8, cellPadding: 1.6 },
      headStyles: { fillColor: [51, 65, 85], textColor: 255 },
      margin: { left: 14, right: 14 },
    });
  }

  // Tabel 3: Componenten (led_lijn 4..14)
  if (data.componenten.length > 0) {
    const afterArt = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? y + 50;
    autoTable(doc, {
      startY: afterArt + 4,
      head: [["Sectie", "Artikel", "Omschrijving", "Aantal", "Lengte", "Comp/Circ", "Sturing/Opm", "Gereserv.", "Voorraad"]],
      body: data.componenten.map((c) => [
        c.sectie,
        c.artnr,
        c.omschrijving,
        String(c.aantal),
        c.lengte ? decFmt.format(c.lengte) : "—",
        [c.compartiment, c.circuit ? `C${c.circuit}` : ""].filter(Boolean).join("/") || "—",
        [c.sturing, c.opm].filter(Boolean).join(" ") || "—",
        decFmt.format(c.gereserveerd),
        decFmt.format(c.voorraad),
      ]),
      styles: { fontSize: 7.8, cellPadding: 1.5 },
      headStyles: { fillColor: [71, 85, 105], textColor: 255 },
      margin: { left: 14, right: 14 },
    });
  }

  return doc;
}

export function genereerProductieEtiketPdf(data: ProductieEtiketPayload): {
  doc: jsPDF;
  bestandsnaam: string;
} {
  const basis = `${data.soort}-${data.bonnr}-${data.groepnr}.pdf`;
  switch (data.soort) {
    case "led":
      return { doc: ledEtiketPdf(data), bestandsnaam: basis };
    case "ce":
      return { doc: ceEtiketPdf(data), bestandsnaam: basis };
    case "spot-ce":
      return { doc: spotCeEtiketPdf(data), bestandsnaam: `spot-ce-${data.bonnr}-${data.lijnnr}.pdf` };
    case "qc":
      return { doc: qcEtiketPdf(data), bestandsnaam: basis };
    case "sikta":
      return { doc: siktaEtiketPdf(data), bestandsnaam: `sikta-${data.bonnr}-${data.lijnnr}.pdf` };
    case "box":
      return { doc: boxEtiketPdf(data), bestandsnaam: basis };
    case "spot-box":
      return { doc: spotBoxEtiketPdf(data), bestandsnaam: `spot-box-${data.bonnr}-${data.subgroepnr}.pdf` };
    case "tekening":
      return { doc: tekeningEtiketPdf(data), bestandsnaam: basis };
    case "preproductie":
      return { doc: preProductieEtiketPdf(data), bestandsnaam: basis };
    case "zaagbon":
      return { doc: zaagbonPdf(data), bestandsnaam: basis };
    case "montagebon":
      return { doc: montagebonPdf(data), bestandsnaam: basis };
  }
}
