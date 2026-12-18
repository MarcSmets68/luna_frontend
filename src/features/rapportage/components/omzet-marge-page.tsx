"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Download, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { DataTablePanel } from "@/components/ui/data-table-panel";
import {
  Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getOmzetMarge, type OmzetMargeFilters, type OmzetMargeResponse } from "@/lib/api/rapportage";
import { BEDRAG_KOLOMMEN, downloadOmzetMargeCsv, formatExactDecimaal } from "./omzet-marge-csv";

const OPTIONS = [
  { name: "datumVan", label: "Factuurdatum van", type: "date", required: true },
  { name: "datumTot", label: "Factuurdatum tot en met", type: "date", required: true },
  { name: "klnr", label: "Klantnummer", type: "text", required: false },
  { name: "vrtgw", label: "Vertegenwoordiger (code)", type: "text", required: false },
  { name: "voorzetsel", label: "Artikelnummer begint met", type: "text", required: false },
  { name: "groepen", label: "Artikelgroepen (kommagescheiden codes)", type: "text", required: false },
] as const;

type Result = { filters: OmzetMargeFilters; data: OmzetMargeResponse };
const linkClass = "font-medium text-primary underline underline-offset-2";

export function OmzetMargePage() {
  const [result, setResult] = useState<Result | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportMessage, setExportMessage] = useState<{ success: boolean; text: string } | null>(null);

  async function load(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const read = (name: string) => String(form.get(name) ?? "").trim();
    const filters: OmzetMargeFilters = {
      datumVan: read("datumVan"), datumTot: read("datumTot"),
      klnr: read("klnr"), vrtgw: read("vrtgw"), voorzetsel: read("voorzetsel"),
      groepen: read("groepen").split(",").map((group) => group.trim()).filter(Boolean).join(","),
      margeOpAankoop: read("margeBasis") === "kost",
    };
    setResult(null);
    setError(null);
    setLoading(true);
    try {
      setResult({ filters, data: await getOmzetMarge(filters) });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Het overzicht kon niet worden geladen.");
    } finally {
      setLoading(false);
    }
  }

  async function exportCsv() {
    if (!result?.data.exactTotaal || exporting) return;
    const filename = `omzet-marge-${result.filters.datumVan}-${result.filters.datumTot}.csv`;
    setExporting(true);
    try {
      await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
      downloadOmzetMargeCsv(result.data, filename, result.filters.margeOpAankoop === true);
      setExportMessage({ success: true, text: filename });
    } catch {
      setExportMessage({ success: false, text: "Probeer de export opnieuw." });
    } finally {
      setExporting(false);
    }
  }

  const exact = result?.data.exactTotaal ? result.data : null;
  return (
    <div className="space-y-5">
      <PageHeader section="Rapportage" title="Omzet en marge">
        <Button variant="outline" onClick={exportCsv} disabled={!exact || exporting || loading}>
          {exporting ? <Loader2 aria-hidden="true" className="animate-spin" /> : <Download aria-hidden="true" />}
          {exporting ? "CSV wordt voorbereid…" : "Exporteren (CSV)"}
        </Button>
        <span role="status">{exporting ? "CSV wordt voorbereid." : loading ? "Factuurregels worden opgehaald…" : ""}</span>
      </PageHeader>
      <Card>
        <CardContent>
          <p className="mb-4 text-sm text-muted-foreground">
            Factuurregels volgens de V12-statistieklijst. Bedragen zijn exclusief btw.
          </p>
          <form onSubmit={load}>
            <fieldset disabled={loading || exporting} className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {OPTIONS.map(({ name, label, type, required }) => (
                <label key={name} className="space-y-1.5 text-sm">
                  <span>{label}</span>
                  <Input name={name} required={required} type={type} inputMode={name === "klnr" ? "numeric" : undefined}
                    pattern={name === "klnr" ? "[0-9]{1,9}" : undefined} />
                </label>
              ))}
              <label className="space-y-1.5 text-sm">
                <span>Marge per regel</span>
                <select name="margeBasis" className="block h-9 w-full rounded-md border border-input bg-background px-3">
                  <option value="omzet">Op omzet</option>
                  <option value="kost">Op kost</option>
                </select>
              </label>
              <Button type="submit">{loading ? "Ophalen…" : "Toon overzicht"}</Button>
            </fieldset>
          </form>
        </CardContent>
      </Card>

      {error && <p role="alert" className="rounded-xl border border-destructive p-4">{error}</p>}
      {result?.data.exactTotaal === false && (
        <div role="alert" className="rounded-xl border border-destructive p-4">
          <p className="font-semibold">Geen exact totaal mogelijk. CSV-export is geblokkeerd.</p>
          <ul className="mt-1 list-disc pl-5">
            {result.data.waarschuwingen.map((warning) => <li key={warning}>{warning}</li>)}
          </ul>
        </div>
      )}
      {exact && result && (
        <>
          <Card>
            <CardContent>
              <h2 className="font-semibold">Totalen van {result.filters.datumVan} t/m {result.filters.datumTot}</h2>
              <dl className="mt-3 grid gap-3 sm:grid-cols-3 xl:grid-cols-5">
                {BEDRAG_KOLOMMEN.map(([key, label]) => (
                  <div key={key}>
                    <dt className="text-sm text-muted-foreground">{key === "margePct" ? "Marge op kost" : label}</dt>
                    <dd className="font-medium tabular-nums">
                      {formatExactDecimaal(exact.totalen[key])}{key === "margePct" ? " %" : key === "aantal" ? "" : ` ${exact.munt}`}
                    </dd>
                  </div>
                ))}
              </dl>
            </CardContent>
          </Card>
          <DataTablePanel title={`Factuurregels (${exact.regels.length})`}>
            {exact.regels.length === 0 ? <p>Geen factuurregels voor deze selectie.</p> : (
              <Table>
                <TableHeader><TableRow>
                  {["Datum", "Document", "Klant", "Artikel", "Groep", ...BEDRAG_KOLOMMEN.map(([, label]) => label)]
                    .map((header) => <TableHead key={header}>{header}</TableHead>)}
                </TableRow></TableHeader>
                <TableBody>
                  {exact.regels.map((row) => (
                    <TableRow key={`${row.facnr}-${row.lijnnr}`}>
                      <TableCell>{row.datum}</TableCell>
                      <TableCell>
                        <Link className={linkClass} href={`/facturatie/${row.facnr}`}>
                          {row.creditnota ? "Creditnota" : "Factuur"} {row.facnr}
                        </Link>
                      </TableCell>
                      <TableCell>
                        {row.klnr && row.klnr > 0
                          ? <Link className={linkClass} href={`/klanten/${row.klnr}`}>{row.klnr} {row.naam}</Link>
                          : row.naam}
                      </TableCell>
                      <TableCell>
                        <Link className={linkClass} href={`/voorraad/${encodeURIComponent(row.artnr)}`}>{row.artnr}</Link>
                        {row.omschrijving && <div className="text-muted-foreground">{row.omschrijving}</div>}
                      </TableCell>
                      <TableCell>{row.groep}</TableCell>
                      {BEDRAG_KOLOMMEN.map(([key]) => (
                        <TableCell key={key} className="text-right tabular-nums">
                          {formatExactDecimaal(row[key])}{key === "margePct" ? " %" : ""}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </DataTablePanel>
        </>
      )}
      <Dialog open={exportMessage !== null} onOpenChange={(open) => { if (!open) setExportMessage(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{exportMessage?.success ? "CSV gedownload" : "CSV niet gedownload"}</DialogTitle>
            <DialogDescription>{exportMessage?.text}</DialogDescription>
          </DialogHeader>
          <DialogFooter><DialogClose render={<Button />}>Sluiten</DialogClose></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
