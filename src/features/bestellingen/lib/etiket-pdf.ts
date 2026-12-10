import JsBarcode from "jsbarcode";
import { jsPDF } from "jspdf";
import type { ArtikelEtiket, BestelregelEtiket } from "@/lib/api/etiketten";
import { formatDatum } from "@/lib/format";

const groot: [number, number] = [101, 54];
const adres: [number, number] = [89, 36];
const prijsMaten: Record<number, [number, number]> = {
  1: [25, 25],
  2: [57, 32],
  3: [57, 32],
  4: [54, 25],
};
const euro = new Intl.NumberFormat("nl-BE", { style: "currency", currency: "EUR" });
const hoeveelheid = new Intl.NumberFormat("nl-BE", { maximumFractionDigits: 3, useGrouping: false });

function nieuwEtiket(formaat: [number, number]) {
  return new jsPDF({ unit: "mm", format: formaat, orientation: "landscape" });
}

function tekst(doc: jsPDF, inhoud: string | null, x: number, y: number, breedte: number, grootte: number, vet = false) {
  if (!inhoud?.trim()) return;
  const regel = inhoud.replace(/\s+/g, " ").trim();
  doc.setFont("helvetica", vet ? "bold" : "normal").setFontSize(grootte);
  if (doc.getTextWidth(regel) <= breedte) {
    doc.text(regel, x, y);
    return;
  }
  let ingekort = regel;
  while (ingekort && doc.getTextWidth(ingekort + "…") > breedte) ingekort = ingekort.slice(0, -1);
  doc.text(ingekort + "…", x, y);
}

function prijsTekst(doc: jsPDF, prijs: string, x: number, y: number, breedte: number, grootte: number) {
  doc.setFont("helvetica", "bold").setFontSize(grootte);
  const schaal = Math.min(1, breedte / doc.getTextWidth(prijs));
  doc.setFontSize(grootte * schaal).text(prijs, x, y);
}

function compacteOmschrijving(doc: jsPDF, inhoud: string | null) {
  if (!inhoud?.trim()) return;
  const regel = inhoud.replace(/\s+/g, " ").trim();
  doc.setFont("helvetica", "normal").setFontSize(7);
  const grootte = Math.min(7, (7 * 48) / doc.getTextWidth(regel));
  if (grootte >= 5) {
    doc.setFontSize(grootte).text(regel, 3, 22);
  } else {
    tekst(doc, regel, 3, 22, 48, 5);
  }
}

function internNummer(artikel: ArtikelEtiket) {
  if (!artikel.nummer || !Number.isInteger(artikel.nummer) || artikel.nummer < 0 || artikel.nummer > 99_999_999) {
    throw new Error("Dit artikel heeft geen geldig intern etiketnummer.");
  }
  return String(artikel.nummer).padStart(8, "0");
}

function barcode(doc: jsPDF, code: string, x: number, y: number, breedte: number, hoogte: number) {
  const uitvoer: { encodings?: { data: string }[] } = {};
  JsBarcode(uitvoer, code, { format: "CODE39", displayValue: false });
  const modules = uitvoer.encodings?.[0]?.data;
  if (!modules) throw new Error("Barcode kon niet worden gemaakt.");

  const moduleBreedte = Math.min(0.45, breedte / modules.length);
  doc.setFillColor(0, 0, 0);
  for (const match of modules.matchAll(/1+/g)) {
    doc.rect(x + match.index * moduleBreedte, y, match[0].length * moduleBreedte, hoogte, "F");
  }
  doc.setFont("helvetica", "normal").setFontSize(8);
  doc.text(`*${code}*`, x + modules.length * moduleBreedte / 2, y + hoogte + 3.5, { align: "center" });
}

export function artikelEtiketPdf(artikel: ArtikelEtiket, leverdatum?: string, ontvangst = false) {
  const compact = !ontvangst && artikel.barcodeType === "99012";
  const doc = nieuwEtiket(compact ? adres : groot);
  if (compact) {
    tekst(doc, artikel.xRef || artikel.artnr, 6, 6, 81, 10, true);
    tekst(doc, artikel.omschrijving, 6, 10, 81, 7);
    barcode(doc, internNummer(artikel), 7, 15, 56, 10);
    tekst(doc, artikel.magazijn, 65, 20, 21, 9, true);
    if (artikel.xRef) tekst(doc, artikel.artnr, 6, 33, 81, 9);
    return doc;
  }
  tekst(doc, artikel.xRef || artikel.artnr, 6, 7, 88, 14, true);
  tekst(doc, artikel.omschrijving, 6, 13, 88, 10);
  if (leverdatum) tekst(doc, `Geleverd op: ${formatDatum(leverdatum)}`, 6, 18, 88, 8);
  barcode(doc, internNummer(artikel), 10, 27, 61, 12);
  tekst(doc, artikel.pickingKode, 76, 33, 20, 16, true);
  tekst(doc, artikel.pickingKleur, 76, 40, 20, 14, true);
  if (artikel.xRef) tekst(doc, artikel.artnr, 6, 50, 88, 11);
  return doc;
}

export function prijsEtiketPdf(artikel: ArtikelEtiket) {
  if (artikel.totaalIncl === null || !Number.isFinite(artikel.totaalIncl) || artikel.totaalIncl < 0) {
    throw new Error("Geen betrouwbare totaalprijs inclusief BTW en Recupel beschikbaar.");
  }
  const variant = artikel.prijsType && Object.hasOwn(prijsMaten, artikel.prijsType) ? artikel.prijsType : 4;
  const formaat = prijsMaten[variant];
  const doc = nieuwEtiket(formaat);
  const prijs = euro.format(artikel.totaalIncl);
  const nummer = `${internNummer(artikel)}.${String(artikel.levnr ?? 0).padStart(variant === 4 ? 1 : 6, "0")}`;
  const bijdrage = artikel.recupelIncl && artikel.recupelIncl > 0 ? euro.format(artikel.recupelIncl) : "";
  const recupel = bijdrage ? `incl. ${bijdrage} Recupel` : "";
  if (variant === 1) {
    prijsTekst(doc, prijs, 2, 8, 21, 10);
    tekst(doc, nummer, 2, 14, 21, 6);
    if (bijdrage) {
      tekst(doc, `incl. ${bijdrage}`, 2, 19, 21, 6);
      tekst(doc, "Recupel", 2, 22, 21, 6);
    }
  } else if (variant === 4) {
    prijsTekst(doc, prijs, 3, 9, 48, 18);
    tekst(doc, recupel, 3, 13, 48, 7);
    tekst(doc, nummer, 3, 18, 48, 12);
    compacteOmschrijving(doc, artikel.omschrijving);
  } else {
    if (variant === 3) tekst(doc, artikel.omschrijving, 3, 6, 51, 7);
    tekst(doc, nummer, 3, variant === 3 ? 11 : 7, 32, 10);
    if (variant === 2) tekst(doc, artikel.magazijn, 38, 7, 15, 9);
    prijsTekst(doc, prijs, 3, 21, 51, 23);
    tekst(doc, recupel, 3, 28, 51, 8);
  }
  return doc;
}

export function doosEtiketPdf(artikel: ArtikelEtiket, regel: BestelregelEtiket, aantal: number, dozen: number) {
  const duizendsten = Math.round(aantal * 1000);
  if (!Number.isInteger(duizendsten) || duizendsten < 1 || duizendsten > 9_999_999 ||
    !Number.isInteger(dozen) || dozen < 1 || dozen > 99) {
    throw new Error("Het aantal of aantal dozen past niet op dit etiket.");
  }
  const doc = nieuwEtiket(groot);
  const nummer = internNummer(artikel);
  const code = duizendsten === 1000 ? nummer : `${nummer}-${duizendsten}`;
  const order = regel.bonnr
    ? `${String(regel.bonnr).padStart(7, "0").replace(/(\d)(\d{4})$/, "$1.$2")}${regel.groep ? `-${String(regel.groep).padStart(3, "0")}` : ""}`
    : `${regel.ordnr}/${regel.lijnnr}`;
  const locatie = regel.locatie || artikel.magazijn;
  for (let i = 1; i <= dozen; i++) {
    if (i > 1) doc.addPage(groot, "landscape");
    tekst(doc, regel.klantnaam || regel.leverancier, 6, 9, 88, 18, true);
    if (regel.referentie) tekst(doc, `Ref:    ${regel.referentie}`, 6, 13, 88, 10);
    tekst(doc, regel.subreferentie, 21, regel.referentie ? 17 : 13, 73, 8);
    tekst(doc, regel.bonnr ? "Order:" : "Bestelling:", 6, 26, 15, 8);
    tekst(doc, order, 23, 26, 39, 17, true);
    if (locatie) tekst(doc, `Locatie: ${locatie}`, 64, 23, 31, 10);
    tekst(doc, `Aantal: ${hoeveelheid.format(aantal)}`, 64, 28, 31, 10, true);
    barcode(doc, code, 8, 32, 78, 8);
    tekst(doc, artikel.xRef || artikel.artnr, 6, 47, 75, 11, true);
    tekst(doc, artikel.omschrijving, 6, 51, 75, 7);
    doc.setFillColor(0, 0, 0).rect(84, 44.5, 13, 8, "F").setTextColor(255);
    tekst(doc, `${i}/${dozen}`, 85, 50, 11, 11, true);
    doc.setTextColor(0);
  }
  return doc;
}
