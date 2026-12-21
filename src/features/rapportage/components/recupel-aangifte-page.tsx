"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Download, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { DataTablePanel } from "@/components/ui/data-table-panel";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  getRecupelAangifte,
  type RecupelAangifteFilters,
  type RecupelAangifteResponse,
  type RecupelRichting,
  type RecupelSectie,
} from "@/lib/api/rapportage";
import { formatExactDecimaal } from "./omzet-marge-csv";
import { downloadRecupelAangifteCsv } from "./recupel-aangifte-csv";

type Result = { filters: RecupelAangifteFilters; data: RecupelAangifteResponse };
const linkClass = "font-medium text-primary underline underline-offset-2";

function SectiePanel({ title, section, munt, showLand }: {
  title: string;
  section: RecupelSectie;
  munt: string;
  showLand: boolean;
}) {
  return (
    <DataTablePanel title={`${title} (${section.regels.length})`}>
      {section.regels.length === 0 ? (
        <p className="text-sm text-muted-foreground">Geen regels voor deze selectie.</p>
      ) : (
        <div className="space-y-4">
          {section.categorieen.length > 0 && (
            <div className="rounded-lg border bg-muted/20 p-3">
              <h3 className="mb-2 text-sm font-semibold">Subtotalen per categorie</h3>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Categorie</TableHead>
                    <TableHead className="text-right">Regels</TableHead>
                    <TableHead className="text-right">Aantal</TableHead>
                    <TableHead className="text-right">Recupel</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {section.categorieen.map((cat) => (
                    <TableRow key={cat.categorie || "__leeg__"}>
                      <TableCell>
                        {cat.categorie ? `${cat.categorie} ${cat.omschrijving}`.trim() : "(Geen categorie)"}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{cat.regels}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatExactDecimaal(cat.aantal)}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatExactDecimaal(cat.recupel)} {munt}
                      </TableCell>
                    </TableRow>
                  ))}
                  <TableRow className="font-semibold">
                    <TableCell>Totaal {title.toLowerCase()}</TableCell>
                    <TableCell className="text-right tabular-nums">{section.totaal.regels}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatExactDecimaal(section.totaal.aantal)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatExactDecimaal(section.totaal.recupel)} {munt}
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </div>
          )}

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Categorie</TableHead>
                <TableHead>Artikel</TableHead>
                <TableHead>Document</TableHead>
                <TableHead>Datum</TableHead>
                {showLand && <TableHead>Land</TableHead>}
                <TableHead>Klant</TableHead>
                <TableHead className="text-right">Aantal</TableHead>
                <TableHead className="text-right">Recupel</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {section.regels.map((row) => (
                <TableRow key={`${row.richting}-${row.facnr}-${row.artnr}`}>
                  <TableCell>
                    {row.categorie ? `${row.categorie} ${row.categorieOmschrijving}`.trim() : "—"}
                  </TableCell>
                  <TableCell>
                    <Link className={linkClass} href={`/voorraad/${encodeURIComponent(row.artnr)}`}>
                      {row.artnr}
                    </Link>
                    {row.omschrijving && <div className="text-muted-foreground">{row.omschrijving}</div>}
                  </TableCell>
                  <TableCell>
                    <Link className={linkClass} href={`/facturatie/${row.facnr}`}>
                      {row.creditnota ? "Creditnota" : "Factuur"} {row.facnr}
                    </Link>
                  </TableCell>
                  <TableCell>{row.datum}</TableCell>
                  {showLand && <TableCell>{row.land}</TableCell>}
                  <TableCell>
                    {row.klnr && row.klnr > 0 ? (
                      <Link className={linkClass} href={`/klanten/${row.klnr}`}>
                        {row.klnr} {row.naam}
                      </Link>
                    ) : (
                      row.naam
                    )}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{formatExactDecimaal(row.aantal)}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatExactDecimaal(row.recupel)} {munt}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </DataTablePanel>
  );
}

export function RecupelAangiftePage() {
  const [result, setResult] = useState<Result | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportMessage, setExportMessage] = useState<{ success: boolean; text: string } | null>(null);

  async function load(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const read = (name: string) => String(form.get(name) ?? "").trim();
    const richtingRaw = read("richting");
    const richting: RecupelRichting =
      richtingRaw === "storten" || richtingRaw === "vorderen" ? richtingRaw : "alle";
    const filters: RecupelAangifteFilters = {
      datumVan: read("datumVan"),
      datumTot: read("datumTot"),
      richting,
      categorie: read("categorie"),
      artnr: read("artnr"),
      land: read("land").toUpperCase(),
    };
    setResult(null);
    setError(null);
    setLoading(true);
    try {
      setResult({ filters, data: await getRecupelAangifte(filters) });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Het overzicht kon niet worden geladen.");
    } finally {
      setLoading(false);
    }
  }

  async function exportCsv() {
    if (!result?.data.exactTotaal || exporting) return;
    const filename = `recupel-aangifte-${result.filters.datumVan}-${result.filters.datumTot}.csv`;
    setExporting(true);
    try {
      await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
      downloadRecupelAangifteCsv(result.data, filename);
      setExportMessage({ success: true, text: filename });
    } catch {
      setExportMessage({ success: false, text: "Probeer de export opnieuw." });
    } finally {
      setExporting(false);
    }
  }

  const exact = result?.data.exactTotaal ? result.data : null;
  const loadedRichting = result?.filters.richting ?? "alle";

  return (
    <div className="space-y-5">
      <PageHeader section="Rapportage" title="Recupel-aangifte">
        <Button variant="outline" onClick={exportCsv} disabled={!exact || exporting || loading}>
          {exporting ? <Loader2 aria-hidden="true" className="animate-spin" /> : <Download aria-hidden="true" />}
          {exporting ? "CSV wordt voorbereid…" : "Exporteren (CSV)"}
        </Button>
        <span role="status">
          {exporting ? "CSV wordt voorbereid." : loading ? "Recupel-regels worden opgehaald…" : ""}
        </span>
      </PageHeader>

      <Card>
        <CardContent>
          <p className="mb-4 text-sm text-muted-foreground">
            Te storten en terug te vorderen Recupel volgens V12 (LstRecupelAangifte), met negatieve creditnota’s; regels zonder voorzetsel worden met waarschuwing overgeslagen zoals in V12.
          </p>
          <form onSubmit={load}>
            <fieldset disabled={loading || exporting} className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <label className="space-y-1.5 text-sm">
                <span>Factuurdatum van</span>
                <Input name="datumVan" type="date" required />
              </label>
              <label className="space-y-1.5 text-sm">
                <span>Factuurdatum tot en met</span>
                <Input name="datumTot" type="date" required />
              </label>
              <label className="space-y-1.5 text-sm">
                <span>Richting</span>
                <select name="richting" className="block h-9 w-full rounded-md border border-input bg-background px-3">
                  <option value="alle">Alle (storten en vorderen)</option>
                  <option value="storten">Te storten (BE)</option>
                  <option value="vorderen">Terug te vorderen (niet-BE)</option>
                </select>
              </label>
              <label className="space-y-1.5 text-sm">
                <span>Recupel-categorie</span>
                <Input name="categorie" type="text" />
              </label>
              <label className="space-y-1.5 text-sm">
                <span>Artikelnummer begint met</span>
                <Input name="artnr" type="text" />
              </label>
              <label className="space-y-1.5 text-sm">
                <span>Landcode</span>
                <Input name="land" type="text" maxLength={3} />
              </label>
              <Button type="submit">{loading ? "Ophalen…" : "Toon overzicht"}</Button>
            </fieldset>
          </form>
        </CardContent>
      </Card>

      {error && (
        <p role="alert" className="rounded-xl border border-destructive p-4">
          {error}
        </p>
      )}

      {result?.data.exactTotaal === false && (
        <div role="alert" className="rounded-xl border border-destructive p-4">
          <p className="font-semibold">Geen exact totaal mogelijk. CSV-export is geblokkeerd.</p>
          <ul className="mt-1 list-disc pl-5">
            {result.data.waarschuwingen.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </div>
      )}

      {exact && result && (
        <>
          {exact.waarschuwingen.length > 0 && (
            <div
              role="note"
              aria-label="Overgeslagen regels zonder voorzetsel"
              className="rounded-xl border border-amber-500/50 bg-amber-50/70 p-4 text-sm text-amber-950 dark:bg-amber-950/30 dark:text-amber-100"
            >
              <p className="font-semibold">
                Regels zonder voorzetsel overgeslagen (zoals V12) — totalen en CSV zijn berekend over de verwerkte regels:
              </p>
              <ul className="mt-1 list-disc pl-5">
                {exact.waarschuwingen.map((warning) => (
                  <li key={warning}>{warning}</li>
                ))}
              </ul>
            </div>
          )}

          <Card>
            <CardContent>
              <h2 className="font-semibold">
                Totalen van {result.filters.datumVan} t/m {result.filters.datumTot}
              </h2>
              <dl className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
                <div>
                  <dt className="text-sm text-muted-foreground">Te storten (aantal)</dt>
                  <dd className="font-medium tabular-nums">{formatExactDecimaal(exact.storten.totaal.aantal)}</dd>
                </div>
                <div>
                  <dt className="text-sm text-muted-foreground">Te storten (bedrag)</dt>
                  <dd className="font-medium tabular-nums">
                    {formatExactDecimaal(exact.storten.totaal.recupel)} {exact.munt}
                  </dd>
                </div>
                <div>
                  <dt className="text-sm text-muted-foreground">Terug te vorderen (aantal)</dt>
                  <dd className="font-medium tabular-nums">{formatExactDecimaal(exact.vorderen.totaal.aantal)}</dd>
                </div>
                <div>
                  <dt className="text-sm text-muted-foreground">Terug te vorderen (bedrag)</dt>
                  <dd className="font-medium tabular-nums">
                    {formatExactDecimaal(exact.vorderen.totaal.recupel)} {exact.munt}
                  </dd>
                </div>
                <div>
                  <dt className="text-sm text-muted-foreground">Netto te storten</dt>
                  <dd className="font-medium tabular-nums">
                    {formatExactDecimaal(exact.nettoTeStorten)} {exact.munt}
                  </dd>
                </div>
              </dl>
            </CardContent>
          </Card>

          {(loadedRichting === "alle" || loadedRichting === "storten") && (
            <SectiePanel title="Te storten Recupel" section={exact.storten} munt={exact.munt} showLand={false} />
          )}
          {(loadedRichting === "alle" || loadedRichting === "vorderen") && (
            <SectiePanel title="Terug te vorderen Recupel" section={exact.vorderen} munt={exact.munt} showLand />
          )}
        </>
      )}

      <Dialog open={exportMessage !== null} onOpenChange={(open) => { if (!open) setExportMessage(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{exportMessage?.success ? "CSV gedownload" : "CSV niet gedownload"}</DialogTitle>
            <DialogDescription>{exportMessage?.text}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose render={<Button />}>Sluiten</DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
