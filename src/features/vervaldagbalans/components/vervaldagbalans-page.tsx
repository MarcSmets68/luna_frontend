"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Download, RefreshCw, Search, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { DataTablePanel } from "@/components/ui/data-table-panel";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  getVervaldagbalans,
  type VervaldagbalansBucketTotalen,
  type VervaldagbalansModus,
  type VervaldagbalansResponse,
} from "@/lib/api-client";
import { formatBedrag } from "@/lib/format";
import { exportVervaldagbalansCsv } from "../lib/vervaldagbalans-export";
import {
  BUCKET_LABELS,
  type BucketFilter,
  computeVervaldagbalansTotals,
  filterVervaldagbalansItems,
  formatIsoDateNl,
  isVervaldagbalansExact,
  modusLabel,
  todayIsoDate,
  type TypeFilter,
  VERVALDAGBALANS_MODUS_OPTIONS,
} from "../lib/vervaldagbalans-utils";

export type VervaldagbalansPageProps = {
  initialModus?: VervaldagbalansModus;
  initialVervalDatum?: string;
  initialAlleenVoorschot?: boolean;
  initialKlnr?: string;
  /** Optional preloaded response (used in tests or SSR fixtures). */
  initialData?: VervaldagbalansResponse;
};

function formatCurrencyAmount(value: number, currency: string): string {
  const prefix = currency === "EUR" ? "€" : currency;
  const formatted = formatBedrag(value);
  return prefix ? `${prefix} ${formatted}` : formatted;
}

function AgingRow({
  label,
  row,
  currency,
  bold = false,
  tone = "default",
}: {
  label: string;
  row: VervaldagbalansBucketTotalen;
  currency: string;
  bold?: boolean;
  tone?: "default" | "overdue" | "open";
}) {
  const labelClass =
    tone === "overdue"
      ? "text-destructive"
      : tone === "open"
        ? "text-foreground"
        : "text-foreground";

  return (
    <TableRow className={bold ? "bg-muted/40 font-semibold" : undefined}>
      <TableCell className={labelClass}>{label}</TableCell>
      <TableCell className="text-right tabular-nums">
        {formatCurrencyAmount(row.totaal, currency)}
      </TableCell>
      <TableCell className="text-right tabular-nums">
        {formatCurrencyAmount(row.tot30, currency)}
      </TableCell>
      <TableCell className="text-right tabular-nums">
        {formatCurrencyAmount(row.d30_60, currency)}
      </TableCell>
      <TableCell className="text-right tabular-nums">
        {formatCurrencyAmount(row.d60_90, currency)}
      </TableCell>
      <TableCell className="text-right tabular-nums">
        {formatCurrencyAmount(row.d90Plus, currency)}
      </TableCell>
    </TableRow>
  );
}

export function VervaldagbalansPage({
  initialModus = "openstaand-vervallen",
  initialVervalDatum,
  initialAlleenVoorschot = false,
  initialKlnr = "",
  initialData,
}: VervaldagbalansPageProps) {
  const [modus, setModus] = useState<VervaldagbalansModus>(initialModus);
  const [vervalDatum, setVervalDatum] = useState<string>(initialVervalDatum ?? todayIsoDate());
  const [alleenVoorschot, setAlleenVoorschot] = useState<boolean>(initialAlleenVoorschot);
  const [klnrInput, setKlnrInput] = useState<string>(initialKlnr);

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [bucketFilter, setBucketFilter] = useState<BucketFilter>("all");

  const [data, setData] = useState<VervaldagbalansResponse | null>(initialData ?? null);
  const [loading, setLoading] = useState<boolean>(!initialData);
  const [error, setError] = useState<string | null>(null);

  const requestSeqRef = useRef(0);
  const skipFirstFetchRef = useRef<boolean>(Boolean(initialData));

  const fetchBalans = useCallback(
    async (opts: {
      modus: VervaldagbalansModus;
      vervalDatum: string;
      alleenVoorschot: boolean;
      klnrInput: string;
    }) => {
      const trimmedKlnr = opts.klnrInput.trim();
      let parsedKlnr: number | undefined;
      if (trimmedKlnr !== "") {
        const num = Number(trimmedKlnr);
        if (!Number.isInteger(num) || num <= 0) {
          requestSeqRef.current += 1;
          setLoading(false);
          setData(null);
          setError("Klantnr moet een positief geheel getal zijn.");
          return;
        }
        parsedKlnr = num;
      }

      if (opts.modus === "vervallen-op-datum" && !/^\d{4}-\d{2}-\d{2}$/.test(opts.vervalDatum)) {
        requestSeqRef.current += 1;
        setLoading(false);
        setData(null);
        setError("Kies een geldige vervaldatum (JJJJ-MM-DD).");
        return;
      }

      const seq = ++requestSeqRef.current;
      setLoading(true);
      setError(null);

      try {
        const response = await getVervaldagbalans({
          modus: opts.modus,
          vervalDatum: opts.modus === "vervallen-op-datum" ? opts.vervalDatum : undefined,
          alleenVoorschot: opts.alleenVoorschot || undefined,
          klnr: parsedKlnr,
        });
        if (seq !== requestSeqRef.current) return;
        setData(response);
      } catch (err) {
        if (seq !== requestSeqRef.current) return;
        setData(null);
        setError(err instanceof Error ? err.message : "Kon vervaldagbalans niet ophalen.");
      } finally {
        if (seq === requestSeqRef.current) {
          setLoading(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    if (skipFirstFetchRef.current) {
      skipFirstFetchRef.current = false;
      return;
    }
    void fetchBalans({ modus, vervalDatum, alleenVoorschot, klnrInput });
  }, [fetchBalans, modus, vervalDatum, alleenVoorschot, klnrInput]);

  const filteredItems = useMemo(() => {
    if (!data) return [];
    return filterVervaldagbalansItems(data.items, { search, typeFilter, bucketFilter });
  }, [data, search, typeFilter, bucketFilter]);

  const hasClientFilter =
    search.trim().length > 0 || typeFilter !== "all" || bucketFilter !== "all";

  const filteredSummary = useMemo(
    () => (hasClientFilter ? computeVervaldagbalansTotals(filteredItems) : null),
    [filteredItems, hasClientFilter]
  );

  const exact = data ? isVervaldagbalansExact(data) : false;
  const singleCurrency = data && data.valutas.length === 1 ? data.valutas[0] : "";

  const handleRefresh = () => {
    void fetchBalans({ modus, vervalDatum, alleenVoorschot, klnrInput });
  };

  const handleExportCsv = () => {
    if (!data || filteredItems.length === 0) return;
    exportVervaldagbalansCsv(filteredItems, data.filters.modus, data.peildatum);
  };

  return (
    <div className="space-y-6">
      <PageHeader section="Rapportage" title="Vervaldagbalans">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleRefresh}
          disabled={loading}
        >
          <RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} />
          Vernieuwen
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleExportCsv}
          disabled={!data || filteredItems.length === 0}
        >
          <Download className="size-4" />
          Exporteer CSV ({filteredItems.length})
        </Button>
      </PageHeader>

      {/* Server-side V12 selection controls */}
      <Card>
        <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1.5">
            <label htmlFor="vdb-modus" className="text-xs font-medium text-muted-foreground">
              Selectie (V12)
            </label>
            <select
              id="vdb-modus"
              value={modus}
              onChange={(e) => setModus(e.target.value as VervaldagbalansModus)}
              className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {VERVALDAGBALANS_MODUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {modus === "vervallen-op-datum" && (
            <div className="space-y-1.5">
              <label htmlFor="vdb-datum" className="text-xs font-medium text-muted-foreground">
                Vervallen op datum t.e.m.
              </label>
              <Input
                id="vdb-datum"
                type="date"
                value={vervalDatum}
                onChange={(e) => setVervalDatum(e.target.value)}
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="vdb-klnr" className="text-xs font-medium text-muted-foreground">
              Klantnr (optioneel)
            </label>
            <Input
              id="vdb-klnr"
              inputMode="numeric"
              placeholder="Alle klanten"
              value={klnrInput}
              onChange={(e) => setKlnrInput(e.target.value)}
            />
          </div>

          <div className="flex items-end pb-1.5">
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-foreground">
              <input
                type="checkbox"
                checked={alleenVoorschot}
                onChange={(e) => setAlleenVoorschot(e.target.checked)}
                className="size-4 rounded border-input accent-primary"
              />
              Alleen voorschotfacturen
            </label>
          </div>
        </CardContent>
      </Card>

      {/* Error banner */}
      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive"
        >
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <div>
            <div className="font-semibold">Fout bij ophalen vervaldagbalans</div>
            <p className="mt-0.5">{error}</p>
          </div>
        </div>
      )}

      {/* Blocking exactness warning (ERP-ADVIES item 6) */}
      {data && !exact && (
        <div
          role="alert"
          data-testid="exactness-warning"
          className="flex items-start gap-3 rounded-xl border-2 border-destructive bg-destructive/10 p-4 text-sm text-destructive"
        >
          <AlertTriangle className="mt-0.5 size-5 shrink-0" />
          <div className="space-y-1">
            <div className="font-semibold">
              Blokkerende waarschuwing: totalen zijn niet exact — controleer de brondata
            </div>
            <ul className="list-disc pl-5 text-[13px]">
              {data.waarschuwingen.map((msg, idx) => (
                <li key={idx}>{msg}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Exactness status + V12 aging totals matrix */}
      {data && (
        <Card>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span className="font-medium text-foreground">
                  {modusLabel(data.filters.modus)}
                </span>
                <span>•</span>
                <span>Peildatum {formatIsoDateNl(data.peildatum)}</span>
                <span>•</span>
                <span>
                  {data.aantalKlanten} {data.aantalKlanten === 1 ? "klant" : "klanten"}
                </span>
                <span>•</span>
                <span>
                  {data.aantalFacturen} {data.aantalFacturen === 1 ? "post" : "posten"}
                </span>
                {data.valutas.length > 0 && (
                  <>
                    <span>•</span>
                    <span>Valuta: {data.valutas.join(", ")}</span>
                  </>
                )}
              </div>

              {exact ? (
                <Badge variant="outline" className="gap-1 border-emerald-500/40 text-emerald-700">
                  <ShieldCheck className="size-3.5" />
                  Exact totaal (V12-pariteit)
                </Badge>
              ) : (
                <Badge variant="destructive" className="gap-1">
                  <AlertTriangle className="size-3.5" />
                  Niet exact
                </Badge>
              )}
            </div>

            {exact ? (
              <div className="overflow-x-auto rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Overzicht</TableHead>
                      <TableHead className="text-right">Totaal</TableHead>
                      <TableHead className="text-right">-30d</TableHead>
                      <TableHead className="text-right">30-60d</TableHead>
                      <TableHead className="text-right">60-90d</TableHead>
                      <TableHead className="text-right">&gt;90d</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    <AgingRow
                      label="Vervallen"
                      row={data.totalen.vervallen}
                      currency={singleCurrency}
                      tone="overdue"
                    />
                    <AgingRow
                      label="Openstaand"
                      row={data.totalen.openstaand}
                      currency={singleCurrency}
                      tone="open"
                    />
                    <AgingRow
                      label="Totaal"
                      row={data.totalen.totaal}
                      currency={singleCurrency}
                      bold
                    />
                  </TableBody>
                </Table>
              </div>
            ) : (
              <p className="text-sm text-destructive">
                Totalen worden geblokkeerd weergegeven zolang bovenstaande waarschuwing(en) actief
                zijn. Raadpleeg de individuele posten hieronder voor detailcontrole.
              </p>
            )}

            {hasClientFilter && filteredSummary && exact && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
                <span>
                  Gefilterde weergave: <strong className="text-foreground">{filteredItems.length}</strong>{" "}
                  van {data.aantalFacturen} posten ({filteredSummary.aantalKlanten} klanten)
                </span>
                <span className="tabular-nums">
                  Gefilterd saldo:{" "}
                  <strong className="text-foreground">
                    {formatCurrencyAmount(filteredSummary.totalen.totaal.totaal, singleCurrency)}
                  </strong>{" "}
                  (vervallen:{" "}
                  {formatCurrencyAmount(filteredSummary.totalen.vervallen.totaal, singleCurrency)})
                </span>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Client-side quick filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Zoek op klant, klantnr, factuurnr of stempel..."
            className="pl-9"
            aria-label="Zoek in vervaldagbalans"
          />
        </div>

        <select
          aria-label="Filter op type"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as TypeFilter)}
          className="h-9 rounded-md border border-input bg-background px-3 text-sm shadow-xs"
        >
          <option value="all">Alle types (FAC + CRE)</option>
          <option value="FAC">Enkel facturen (FAC)</option>
          <option value="CRE">Enkel creditnota&apos;s (CRE)</option>
        </select>

        <select
          aria-label="Filter op ouderdom"
          value={bucketFilter}
          onChange={(e) => setBucketFilter(e.target.value as BucketFilter)}
          className="h-9 rounded-md border border-input bg-background px-3 text-sm shadow-xs"
        >
          <option value="all">Alle ouderdommen</option>
          <option value="vervallen">Enkel vervallen</option>
          <option value="openstaand">Enkel openstaand</option>
          <option value="tot30">-30d</option>
          <option value="d30_60">30-60d</option>
          <option value="d60_90">60-90d</option>
          <option value="d90Plus">&gt;90d</option>
        </select>
      </div>

      {/* Items table */}
      <DataTablePanel title={`Openstaande posten (${filteredItems.length})`}>
        <Table className="[&_td]:px-2.5 [&_td]:py-2.5 [&_th]:px-2.5">
          <TableHeader>
            <TableRow>
              <TableHead>Klant</TableHead>
              <TableHead>Factuur</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Factuurdatum</TableHead>
              <TableHead>Vervaldatum</TableHead>
              <TableHead className="text-right">Termijn</TableHead>
              <TableHead>Ouderdom</TableHead>
              <TableHead className="text-right">Bedrag</TableHead>
              <TableHead className="text-right">Saldo</TableHead>
              <TableHead>Munt</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading && !data ? (
              <TableRow>
                <TableCell colSpan={10} className="py-10 text-center text-sm text-muted-foreground">
                  Vervaldagbalans laden...
                </TableCell>
              </TableRow>
            ) : filteredItems.length === 0 ? (
              <TableRow>
                <TableCell colSpan={10} className="py-10 text-center text-sm text-muted-foreground">
                  Geen openstaande posten voor deze selectie.
                </TableCell>
              </TableRow>
            ) : (
              filteredItems.map((item) => (
                <TableRow key={`${item.facnr}-${item.klnr}-${item.type}`}>
                  <TableCell className="max-w-[210px]">
                    <Link
                      href={`/klanten/${item.klnr}`}
                      className="block truncate font-medium text-primary hover:underline"
                      title={`${item.klnr} — ${item.klantNaam || "Onbekende klant"}`}
                    >
                      {item.klnr} — {item.klantNaam || "Onbekende klant"}
                    </Link>
                    {item.telefoon && (
                      <div className="truncate text-xs text-muted-foreground">{item.telefoon}</div>
                    )}
                  </TableCell>
                  <TableCell>
                    <Link
                      href={`/facturatie/${item.facnr}`}
                      className="font-medium tabular-nums text-primary hover:underline"
                    >
                      {item.facnr}
                    </Link>
                    {item.stempel && (
                      <div className="text-xs text-muted-foreground">{item.stempel}</div>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      <Badge variant={item.type === "CRE" ? "secondary" : "outline"}>
                        {item.type}
                      </Badge>
                      {item.voorschot && <Badge variant="outline">Voorschot</Badge>}
                    </div>
                  </TableCell>
                  <TableCell className="tabular-nums">
                    {formatIsoDateNl(item.factuurDatum)}
                  </TableCell>
                  <TableCell className="tabular-nums">
                    {formatIsoDateNl(item.vervalDatum)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {item.termijnDagen !== null ? `${item.termijnDagen}d` : "—"}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1.5">
                      <Badge variant={item.vervallen ? "destructive" : "outline"}>
                        {item.vervallen ? "Vervallen" : "Openstaand"}
                      </Badge>
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {BUCKET_LABELS[item.bucket]}
                        {item.dagenVervallen !== null && item.vervallen
                          ? ` (${item.dagenVervallen}d)`
                          : ""}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatBedrag(item.bedrag)}
                  </TableCell>
                  <TableCell
                    className={`text-right font-medium tabular-nums ${
                      item.saldo < 0 ? "text-emerald-700" : item.vervallen ? "text-destructive" : ""
                    }`}
                  >
                    {formatBedrag(item.saldo)}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">{item.munt}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </DataTablePanel>
    </div>
  );
}
