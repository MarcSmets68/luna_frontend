import { Fragment, type ReactNode } from "react";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { KlantorderFilters, KlantorderLijst, KlantorderOverzicht, KlantorderRij } from "@/lib/api/rapportage";
import { KlantorderCsvKnop } from "./klantorder-csv-knop";
import { kolommen, lijsten, overzichtHref, overzichtPad } from "./klantorder-overzicht";

const linkKlasse = "font-medium text-primary underline-offset-4 hover:underline";
const keuzeKlasse = "h-8 rounded-lg border border-input bg-background px-2 text-sm";
const geld = new Intl.NumberFormat("nl-BE", { style: "currency", currency: "EUR" });
const getal = new Intl.NumberFormat("nl-BE", { maximumFractionDigits: 3 });
const prijsGetal = new Intl.NumberFormat("nl-BE", { minimumFractionDigits: 2, maximumFractionDigits: 4 });

const formatBedrag = (waarde: number | null | undefined) => waarde == null ? "—" : geld.format(waarde);
const formatDatum = (waarde: string | null | undefined) => waarde ? waarde.split("-").reverse().join("/") : "—";
const formatBon = (nummer: number) => String(nummer).replace(/(\d)(\d{4})$/, "$1.$2");

function detailLink(pad: string, nummer: number | null | undefined, inhoud?: ReactNode) {
  return nummer && nummer > 0
    ? <Link className={linkKlasse} href={`/${pad}/${nummer}`}>{inhoud ?? formatBon(nummer)}</Link>
    : inhoud || "—";
}

function cel(rij: KlantorderRij, veld: keyof KlantorderRij): ReactNode {
  switch (veld) {
    case "naam": return detailLink("klanten", rij.klnr, rij.naam || rij.klnr);
    case "bonnr": return detailLink("orders", rij.bonnr);
    case "paknr": return detailLink("pakbonnen", rij.paknr);
    case "ordnr": return detailLink("bestellingen", rij.ordnr);
    case "bonnrs": return rij.bonnrs?.length ? rij.bonnrs.map((nr, index) => (
      <Fragment key={nr}>{index > 0 && ", "}{detailLink("orders", nr)}</Fragment>
    )) : "—";
    case "datum":
    case "levDatum": return formatDatum(rij[veld]);
    case "bedrag": return formatBedrag(rij.bedrag);
    case "prijs": return rij.prijs == null ? "—" : prijsGetal.format(rij.prijs);
    case "opvolging": return rij.opvolging == null ? "—" : rij.opvolging ? "Ja" : "Nee";
    case "teLeveren":
    case "besteld": return rij[veld] == null ? "—" : getal.format(rij[veld]);
    case "omschrijving": return rij.omschrijving
      ? <span className="block max-w-36 truncate min-[1600px]:max-w-56" title={rij.omschrijving}>{rij.omschrijving}</span>
      : "—";
    default: return rij[veld] || "—";
  }
}

function groepLabel(lijst: KlantorderLijst, rij: KlantorderRij): string {
  switch (lijst) {
    case "open": return rij.bonnr ? `Order ${formatBon(rij.bonnr)}` : "Order";
    case "levertijden": return rij.levnr ? `Leverancier ${rij.levnr}` : "Leverancier onbekend";
    case "nog-af-te-halen": return [rij.klnr, rij.naam].filter(Boolean).join(" · ") || "Klant onbekend";
    case "te-factureren": return rij.naam || "Klant onbekend";
  }
}

function Filters({ lijst, filters }: { lijst: KlantorderLijst; filters: KlantorderFilters }) {
  const velden: (keyof KlantorderFilters)[] = lijsten[lijst].filters;
  return (
    <form action={overzichtPad} method="get" className="flex flex-wrap items-end gap-3">
      <input type="hidden" name="lijst" value={lijst} />
      <label className="grid gap-1 text-sm font-medium">
        Klantnummer
        <Input type="text" inputMode="numeric" pattern="[0-9]{1,9}" name="klnr" defaultValue={filters.klnr} className="w-32" />
      </label>
      {velden.includes("plaatsingWijze") && (
        <label className="grid gap-1 text-sm font-medium">
          Wijze
          <select className={keuzeKlasse} name="plaatsingWijze" defaultValue={filters.plaatsingWijze ?? ""}>
            <option value="">Alles</option>
            <option>Af te halen</option><option>Te plaatsen</option><option>Te leveren</option>
          </select>
        </label>
      )}
      {velden.includes("voorzetsel") && (
        <label className="grid gap-1 text-sm font-medium">
          Artikelvoorzetsel
          <Input name="voorzetsel" defaultValue={filters.voorzetsel} className="w-44" />
        </label>
      )}
      {velden.includes("datumVan") && (
        <label className="grid gap-1 text-sm font-medium">
          Datum van
          <Input type="date" name="datumVan" defaultValue={filters.datumVan} />
        </label>
      )}
      {velden.includes("datumTot") && (
        <label className="grid gap-1 text-sm font-medium">
          {lijst === "levertijden" ? "Leverdatum tot" : "Datum tot"}
          <Input type="date" name="datumTot" defaultValue={filters.datumTot} />
        </label>
      )}
      {velden.includes("gevalideerd") && (
        <label className="flex h-8 items-center gap-2 text-sm font-medium">
          <input type="checkbox" name="gevalideerd" value="true" defaultChecked={filters.gevalideerd === "true"} />
          Alleen gevalideerd
        </label>
      )}
      <Button type="submit" size="sm">Filteren</Button>
      <Link className={buttonVariants({ variant: "ghost", size: "sm" })} href={overzichtHref(lijst, {})}>
        Wissen
      </Link>
    </form>
  );
}

export function KlantorderOverzichtPage({ lijst, filters, page, resultaat, fout }: {
  lijst: KlantorderLijst;
  filters: KlantorderFilters;
  page: number;
  resultaat?: KlantorderOverzicht;
  fout?: string;
}) {
  const velden = kolommen[lijst];
  const groepen = new Map(resultaat?.groepen.map(({ groep, totaal }) => [groep, totaal]));
  const filtersKey = overzichtHref(lijst, filters);
  return (
    <div className="space-y-5">
      <PageHeader section="Rapportage" title="Klantorders en verzendnota’s" />
      <nav aria-label="Klantorderlijsten" className="flex flex-wrap gap-2">
        {(Object.keys(lijsten) as KlantorderLijst[]).map((key) => {
          const wisseltDatumtype = (lijst === "levertijden") !== (key === "levertijden");
          const tabFilters = wisseltDatumtype ? { ...filters, datumVan: undefined, datumTot: undefined } : filters;
          return (
            <Link key={key} href={overzichtHref(key, tabFilters)} aria-current={key === lijst ? "page" : undefined}
              className={buttonVariants({ variant: key === lijst ? "default" : "outline", size: "sm" })}>
              {lijsten[key].label}
            </Link>
          );
        })}
      </nav>
      <Filters key={filtersKey} lijst={lijst} filters={filters} />
      {fout && <p role="alert" className="rounded-lg border p-4 text-sm text-destructive">{fout}</p>}
      {resultaat && (
        <section aria-label={lijsten[lijst].label} className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/35 px-4 py-3">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
              <strong>{getal.format(resultaat.aantal)} regels</strong>
              {lijst !== "levertijden" && (
                <span className="text-muted-foreground">
                  Totaal selectie: <strong className="text-foreground">{formatBedrag(resultaat.totaal)}</strong>
                </span>
              )}
            </div>
            <KlantorderCsvKnop key={filtersKey} lijst={lijst} filters={filters} leeg={resultaat.aantal === 0} />
          </div>
          <div className="rounded-lg border">
            <Table className="[&_th]:px-2 [&_td]:px-2">
              <TableHeader>
                <TableRow>
                  {velden.map(({ veld, label, numeric }) => (
                    <TableHead className={numeric ? "text-right" : undefined} key={veld}>{label}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {!resultaat.items.length && (
                  <TableRow><TableCell colSpan={velden.length} className="py-8 text-center text-muted-foreground">
                    Geen regels op deze pagina.
                  </TableCell></TableRow>
                )}
                {resultaat.items.map((rij, index) => (
                  <Fragment key={`${rij.paknr ?? "bon"}-${rij.bonnr ?? ""}-${rij.lijnnr ?? ""}`}>
                    {(index === 0 || resultaat.items[index - 1].groep !== rij.groep) && (
                      <TableRow className="bg-muted/60">
                        <TableCell colSpan={velden.length} className="font-medium">
                          {groepLabel(lijst, rij)}
                          {groepen.has(rij.groep) && (
                            <span className="ml-3 text-muted-foreground">Subtotaal: {formatBedrag(groepen.get(rij.groep))}</span>
                          )}
                        </TableCell>
                      </TableRow>
                    )}
                    <TableRow>
                      {velden.map(({ veld, numeric }) => (
                        <TableCell
                          className={numeric ? "text-right tabular-nums" :
                            veld === "naam" || veld === "artnr" || veld === "referentie" ? "whitespace-normal wrap-anywhere" : undefined}
                          key={veld}
                        >{cel(rij, veld)}</TableCell>
                      ))}
                    </TableRow>
                  </Fragment>
                ))}
              </TableBody>
            </Table>
          </div>
          {(page > 1 || resultaat.hasMore) && (
            <nav aria-label="Paginering" className="flex items-center justify-end gap-3 text-sm">
              {page > 1 && <Link href={overzichtHref(lijst, filters, page - 1)}>Vorige</Link>}
              <span>Pagina {page}</span>
              {resultaat.hasMore && <Link href={overzichtHref(lijst, filters, page + 1)}>Volgende</Link>}
            </nav>
          )}
        </section>
      )}
    </div>
  );
}
