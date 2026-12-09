import type { DossierChild, DossierFields, DossierKind } from "@/lib/api/dossiers";

type FieldType = "text" | "number" | "date" | "checkbox" | "textarea" | "wijze";
export type Field = readonly [key: string, label: string, type?: FieldType];
type Group = readonly [title: string, fields: readonly Field[]];

const address: Field[] = [["naam", "Naam"], ["naam1", "Naam (2)"], ["adres", "Straat"], ["postnr", "Postcode"], ["stad", "Stad"]];
const site: Field[] = [["lnaam", "Naam werf"], ["lnaam1", "Naam werf (2)"], ["ladres", "Werfstraat"], ["lpostnr", "Postcode werf"], ["lstad", "Werfstad"]];
const base: Field[] = [["klnr", "Klantnummer", "number"], ["datum", "Dossierdatum", "date"]];

export const headGroups: Record<DossierKind, Group[]> = {
  project: [
    ["Projectkop", [...base, ["u-ref", "Referentie"], ["type", "Type"], ["land", "Land"], ["btw-nr", "BTW-nummer"], ["opm", "Opmerking", "textarea"]]],
    ["Klantrollen", [["klnr1", "Klantrol 1", "number"], ["klnr2", "Klantrol 2", "number"], ["klnr3", "Klantrol 3", "number"], ["contact-nr", "Contactnummer klantrol 1", "number"]]],
    ["Klantadres", address], ["Werfadres", site],
    ["Medewerkers", [["ontwerper", "Ontwerper"], ["uitwerker", "Uitwerker"], ["uitwerker2", "Uitwerker 2"], ["opvolger", "Opvolger"]]],
    ["Condities", [["vperiode", "Betalingstermijn"], ["btw-reg", "BTW-regime", "number"], ["kort-kont", "Contante korting", "number"], ["korting", "Korting", "number"], ["commissie", "Commissieklant", "number"], ["comm_perc", "Commissiepercentage", "number"], ["comm_bedrag", "Commissiebedrag", "number"]]],
    ["Timing", [["timing", "Geen timing gebruiken", "checkbox"], ["datum_aanvang", "Aanvang", "date"], ["datum_elec", "Elektriciteit", "date"], ["datum_bezetting", "Bezetting", "date"], ["datum_plaatsing", "Plaatsing", "date"], ["datum_ingebruik", "Ingebruikname", "date"],
      ...(["toebehoren", "inbouw", "opbouw"].flatMap((type): Field[] => [[`datum_${type}`, `Te bestellen: ${type}`, "date"], [`check_${type}`, `Check: ${type}`, "checkbox"]]))]],
  ],
  plaatsing: [
    ["Plaatsingskop", [...base, ["vrtgw", "Techniekercode"], ["project", "Projectbeheerder (code)"], ["plaatsing", "Plaatsingswijze", "wijze"], ["plaatsingsdatum", "Plaatsingsdatum", "date"], ["prijs", "Prijs", "number"], ["magazijn", "Locatie"], ["factuur", "Facturatie ok", "checkbox"]]],
    ["Werfadres", site],
    ["Voorbereiding en opvolging", [["sw_voorbereiding", "Voorbereiding actief", "checkbox"], ["voorbereiding", "Voorbereiding", "textarea"], ["sw_opvolging", "Opvolging actief", "checkbox"], ["opvolging", "Opvolging", "textarea"], ["opm", "Opmerking", "textarea"], ["facturatie", "Facturatienotitie", "textarea"]]],
  ],
};

export const childGroups: Record<DossierKind, readonly DossierChild[]> = { project: ["contacten", "uren"], plaatsing: ["notities"] };
export const childFields: Record<DossierChild, Group> = {
  contacten: ["Contacten", [["klnr", "Klantnummer", "number"], ["naam", "Naam"], ["aktiviteit", "Activiteit"], ["net-tel", "Netnummer telefoon"], ["tel", "Telefoon"], ["net-fax", "Netnummer fax"], ["fax", "Fax"], ["gsm", "Gsm"], ["email", "E-mail"]]],
  uren: ["Interne uren", [["datum", "Datum", "date"], ["id", "Medewerker"], ["aantal_uren", "Aantal uren", "number"], ["opm", "Opmerking", "textarea"]]],
  notities: ["Contactnotities", [["opm", "Notitie", "textarea"]]],
};

export function timingIsValid(kop: DossierFields) {
  return kop.timing !== false || Boolean(kop.datum_toebehoren || kop.datum_inbouw || kop.datum_opbouw);
}
