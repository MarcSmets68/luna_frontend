"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { inkoopQuery, type InkoopFilters, type InkoopLeverancier, type InkoopMode } from "@/lib/api/open-inkoop";
import { downloadBlob } from "@/lib/export/download";
import { withOverviewContext } from "@/lib/overview-navigation";
import { openInkoopCsv } from "../lib/open-inkoop-csv";

const path = "/bestellingen/open-inkoop";
const modes: Record<InkoopMode, string> = {
  open: "Open bestellingen",
  overtijd: "Bestellingen over tijd",
  leverancier: "Per leverancier",
};

const descriptions: Record<InkoopMode, string> = {
  open: "V12-selectie met het resterende bedrag per regel en een subtotaal per leverancier.",
  overtijd: "V12-selectie van positieve open aantallen op besteldatum. Ook regels zonder leverdatum of met een toekomstige leverdatum kunnen hier staan.",
  leverancier: "Verwachte ontvangsten: positieve open aantallen per leverancier, optioneel gefilterd op artikel en besteldatum.",
};

const linkStyle = "font-medium text-primary underline-offset-4 hover:underline";
const dateFormatter = new Intl.DateTimeFormat("nl-BE", { timeZone: "UTC" });
const date = (value: string | null) => value ? dateFormatter.format(new Date(value)) : "Onbekend";
const amount = (value: number | null | undefined, min: number, max = min) =>
  value == null ? "Onbekend" : value.toLocaleString("nl-BE", {
    minimumFractionDigits: min, maximumFractionDigits: max,
  });

export function OpenInkoopPage({ filters, leveranciers, error }: {
  filters: InkoopFilters;
  leveranciers: InkoopLeverancier[];
  error?: string;
}) {
  const router = useRouter();
  const { mode } = filters;
  const open = mode === "open";
  const current = `${path}?${inkoopQuery(filters)}`;
  const count = leveranciers.reduce((sum, leverancier) => sum + leverancier.regels.length, 0);

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Bestellingen</div>
          <h1 className="text-[26px] font-bold">Open inkoop</h1>
          <p className="mt-1 text-sm text-muted-foreground">Alleen-lezen overzicht volgens Luna V12.</p>
        </div>
        <Button variant="outline" disabled={leveranciers.length === 0} onClick={() =>
          downloadBlob(new Blob([openInkoopCsv(mode, leveranciers)], { type: "text/csv;charset=utf-8" }), `open-inkoop-${mode}.csv`)
        }>CSV exporteren</Button>
      </header>

      <nav aria-label="Inkoopweergaven" className="flex flex-wrap gap-2">
        {(Object.keys(modes) as InkoopMode[]).map((view) => (
          <Link key={view} aria-current={view === mode ? "page" : undefined}
            className={buttonVariants({ variant: view === mode ? "default" : "outline", size: "sm" })}
            href={`${path}?${inkoopQuery({ ...filters, mode: view })}`}>
            {modes[view]}
          </Link>
        ))}
      </nav>

      <form className="flex flex-wrap items-end gap-3 rounded-lg border bg-card p-4" onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const field = (name: string) => String(form.get(name) ?? "");
        router.push(`${path}?${inkoopQuery({
          mode, levnr: field("levnr"), datumVan: field("datumVan"),
          datumTot: field("datumTot"), artnr: field("artnr"),
        })}`);
      }}>
        <label className="space-y-1 text-sm">
          <span>Leveranciersnr.</span>
          <Input name="levnr" inputMode="numeric" pattern="[0-9]+" defaultValue={filters.levnr} placeholder="Alle leveranciers" />
        </label>
        {!open && (
          <>
            <label className="space-y-1 text-sm"><span>Besteldatum van</span>
              <Input name="datumVan" type="date" defaultValue={filters.datumVan} />
            </label>
            <label className="space-y-1 text-sm"><span>Besteldatum tot</span>
              <Input name="datumTot" type="date" defaultValue={filters.datumTot} />
            </label>
          </>
        )}
        {mode === "leverancier" && (
          <label className="space-y-1 text-sm"><span>Artikelnr.</span>
            <Input name="artnr" defaultValue={filters.artnr} placeholder="Exact artikelnummer" />
          </label>
        )}
        <Button type="submit">Filter toepassen</Button>
        <Link className={buttonVariants({ variant: "ghost" })} href={`${path}?mode=${mode}`}
          onClick={(event) => event.currentTarget.closest("form")?.reset()}>Wissen</Link>
      </form>

      <div className="space-y-1 text-sm text-muted-foreground">
        <p>{descriptions[mode]}</p>
        <p>Leverdatum is de geregistreerde regeldatum, geen bevestigde leverbelofte. Te leveren is het resterende saldo.</p>
      </div>
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p>
        : leveranciers.length === 0 ? <p className="text-sm">Geen resultaten voor deze selectie.</p>
          : <p className="text-sm font-medium">{leveranciers.length} leverancier(s) · {count} regel(s)</p>}

      {leveranciers.map((leverancier) => {
        const naam = `${leverancier.levnr ?? "Onbekend nr."} · ${leverancier.naam ?? "Leverancier onbekend"}`;
        return (
          <section key={leverancier.levnr ?? "onbekend"} className="overflow-hidden rounded-lg border bg-card">
            <div className="flex flex-wrap justify-between gap-2 px-4 py-3">
              <h2 className="font-semibold">
                {leverancier.naam !== null && leverancier.levnr !== null
                  ? <Link className={linkStyle} href={withOverviewContext(`/leveranciers/${leverancier.levnr}`, current, "/leveranciers")}>{naam}</Link>
                  : naam}
              </h2>
              {open && <p className="text-sm font-semibold">
                Subtotaal V12: {amount(leverancier.totaal, 2)}
                {leverancier.gemengdeMunt ? " · Gemengde munten (niet omgerekend)" : leverancier.munt ? ` ${leverancier.munt}` : ""}
              </p>}
            </div>
            {leverancier.regels.length === 0 ? <p className="px-4 pb-3 text-sm text-muted-foreground">Geen artikelregels.</p> :
              <Table aria-label={`Regels voor ${naam}`}>
                <TableHeader>
                  <TableRow>
                    <TableHead>Bestelling</TableHead>
                    <TableHead>Artikel</TableHead>
                    <TableHead>Omschrijving</TableHead>
                    <TableHead>Besteldatum</TableHead>
                    <TableHead>Leverdatum</TableHead>
                    <TableHead className="text-right">Te leveren</TableHead>
                    {open && <><TableHead className="text-right">Stukprijs</TableHead><TableHead className="text-right">Bedrag</TableHead></>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {leverancier.regels.map((regel) => (
                    <TableRow key={`${regel.ordnr}-${regel.lijnnr}`}>
                      <TableCell><Link className={linkStyle} prefetch={false}
                        href={withOverviewContext(`/bestellingen/${regel.ordnr}`, current, "/bestellingen")}>{regel.ordnr}</Link></TableCell>
                      <TableCell>{regel.artnr}</TableCell>
                      <TableCell>{regel.omschrijving}</TableCell>
                      <TableCell>{date(regel.besteldatum)}</TableCell>
                      <TableCell>{date(regel.leverdatum)}</TableCell>
                      <TableCell className="text-right tabular-nums">{amount(regel.teLeveren, 0, 3)}</TableCell>
                      {open && <>
                        <TableCell className="text-right tabular-nums">{amount(regel.prijs, 2, 4)}</TableCell>
                        <TableCell className="text-right tabular-nums">{amount(regel.bedrag, 2)} {regel.munt}</TableCell>
                      </>}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>}
          </section>
        );
      })}
    </div>
  );
}
