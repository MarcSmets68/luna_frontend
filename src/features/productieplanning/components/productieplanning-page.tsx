"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { withOverviewContext } from "@/lib/overview-navigation";
import { cn } from "@/lib/utils";
import {
  AFDELING_LABELS,
  AFDELING_ORDER,
  datumSoortLabel,
  groupByWeek,
  type Afdeling,
  type PlanningEntry,
  type PlanningWeekGroup,
} from "../lib/build-planning";

type Filter = "alle" | Afdeling;

const FILTERS: { value: Filter; label: string }[] = [
  { value: "alle", label: "Alle" },
  ...AFDELING_ORDER.map((value) => ({ value, label: AFDELING_LABELS[value] })),
];

const DASH = "\u2014";

function formatDate(iso: string | null): string {
  if (!iso) return DASH;
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

function formatQty(value: number | null | undefined): string {
  if (value === null || value === undefined) return DASH;
  return value.toLocaleString("nl-BE", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

function countBy(entries: PlanningEntry[], afdeling: Afdeling): number {
  return entries.filter((e) => e.afdeling === afdeling).length;
}

function resolveHref(entry: PlanningEntry, overviewHref: string): string | null {
  const target = entry.href ?? (entry.bonnr !== null ? `/orders/${entry.bonnr}` : null);
  if (!target) return null;
  return withOverviewContext(target, overviewHref, target);
}

function resolveReference(entry: PlanningEntry): string {
  if (entry.referentieLabel) return entry.referentieLabel;
  if (entry.bonnr !== null) {
    return entry.groepnr ? `${entry.bonnr} / ${entry.groepnr}` : `${entry.bonnr}`;
  }
  return DASH;
}

export function ProductieplanningPage({
  entries,
  errors = [],
  datumVan,
  datumTot,
  today = new Date(),
}: {
  entries: PlanningEntry[];
  /** Per-bron load errors; the other bronnen are still shown. */
  errors?: { afdeling: Afdeling | "kantoorplanning"; message: string }[];
  datumVan?: string;
  datumTot?: string;
  today?: Date;
}) {
  const [filter, setFilter] = useState<Filter>("alle");

  const overviewHref = useMemo(() => {
    const params = new URLSearchParams();
    if (datumVan) params.set("datumVan", datumVan);
    if (datumTot) params.set("datumTot", datumTot);
    const qs = params.toString();
    return qs ? `/planning?${qs}` : "/planning";
  }, [datumVan, datumTot]);

  const visible = useMemo(
    () => (filter === "alle" ? entries : entries.filter((e) => e.afdeling === filter)),
    [entries, filter]
  );
  const groups = useMemo(() => groupByWeek(visible, today), [visible, today]);

  return (
    <div className="flex h-full flex-col">
      <div className="mb-1.5 text-[11px] font-semibold tracking-[0.08em] text-muted-foreground uppercase">
        Kantoor &amp; Productie
      </div>
      <div className="mb-6 flex flex-wrap items-baseline justify-between gap-3">
        <h1 className="text-[26px] font-bold text-foreground">Planning</h1>
        <p className="text-[13px] text-muted-foreground">
          Alleen-lezen weekoverzicht per bron (LED-montage, lak, klantorders, inkoop, productie, leveringen en plaatsingen).
        </p>
      </div>

      {(datumVan || datumTot) && (
        <form
          method="get"
          action="/planning"
          className="mb-5 flex flex-wrap items-end gap-3 rounded-md border border-border bg-muted/30 px-3 py-2.5"
          aria-label="Periodefilter"
        >
          <label className="flex flex-col gap-1 text-xs text-muted-foreground">
            Van
            <input
              type="date"
              name="datumVan"
              defaultValue={datumVan}
              className="rounded-md border border-input bg-background px-2.5 py-1 text-sm text-foreground"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted-foreground">
            Tot
            <input
              type="date"
              name="datumTot"
              defaultValue={datumTot}
              className="rounded-md border border-input bg-background px-2.5 py-1 text-sm text-foreground"
            />
          </label>
          <Button type="submit" size="sm" variant="outline">
            Periode tonen
          </Button>
        </form>
      )}

      {errors.map((error) => {
        const label =
          error.afdeling === "kantoorplanning"
            ? "Kantoorplanning"
            : AFDELING_LABELS[error.afdeling];
        return (
          <p
            key={error.afdeling}
            role="alert"
            className="mb-4 rounded-md bg-warning-bg px-3 py-2 text-sm text-warning-fg"
          >
            {label} kon niet geladen worden: {error.message}
          </p>
        );
      })}

      <div className="mb-6 flex flex-wrap gap-2" role="group" aria-label="Bron">
        {FILTERS.map((f) => {
          const count = f.value === "alle" ? entries.length : countBy(entries, f.value);
          return (
            <Button
              key={f.value}
              type="button"
              size="sm"
              variant={filter === f.value ? "default" : "outline"}
              aria-pressed={filter === f.value}
              onClick={() => setFilter(f.value)}
            >
              {f.label} ({count})
            </Button>
          );
        })}
      </div>

      {groups.length === 0 ? (
        <p className="text-sm text-muted-foreground">Geen open planningslijnen.</p>
      ) : (
        <div className="flex flex-col gap-8">
          {groups.map((group) => (
            <WeekSection key={group.key} group={group} overviewHref={overviewHref} />
          ))}
        </div>
      )}
    </div>
  );
}

function WeekSection({ group, overviewHref }: { group: PlanningWeekGroup; overviewHref: string }) {
  const counts = AFDELING_ORDER.map((afdeling) => ({
    afdeling,
    count: countBy(group.entries, afdeling),
  })).filter((c) => c.count > 0);

  return (
    <section aria-label={group.label} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2
          className={cn(
            "text-base font-semibold text-foreground",
            group.tone === "overdue" && "rounded-full bg-warning-bg px-3 py-0.5 text-warning-fg",
            group.tone === "current" && "text-primary"
          )}
        >
          {group.label}
        </h2>
        {group.range && <span className="text-sm text-muted-foreground">{group.range}</span>}
        <span className="text-xs text-muted-foreground">
          {group.entries.length} {group.entries.length === 1 ? "lijn" : "lijnen"}
          {counts.map((c) => ` · ${AFDELING_LABELS[c.afdeling]} ${c.count}`).join("")}
        </span>
      </div>
      {/* Fixed layout with horizontal scroll fallback so columns align across weeks without overlapping on narrower viewports. */}
      <Table className="min-w-[960px] table-fixed">
        <TableHeader>
          <TableRow>
            <TableHead className="w-[130px]">Datum / soort</TableHead>
            <TableHead className="w-[115px]">Bron</TableHead>
            <TableHead className="w-[155px]">Document</TableHead>
            <TableHead className="w-[18%]">Relatie</TableHead>
            <TableHead>Artikel / omschrijving</TableHead>
            <TableHead className="w-[80px] text-right">Aantal</TableHead>
            <TableHead className="w-[21%]">Labels / status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {group.entries.map((entry) => {
            const href = resolveHref(entry, overviewHref);
            const refLabel = resolveReference(entry);
            const soort = datumSoortLabel(entry.datumSoort);

            return (
              <TableRow key={entry.key}>
                <TableCell className="align-top overflow-hidden whitespace-normal">
                  <div className="flex flex-col">
                    <span className="whitespace-nowrap">{formatDate(entry.datum)}</span>
                    {soort && (
                      <span className="text-[11px] leading-snug text-muted-foreground break-words">
                        {soort}
                      </span>
                    )}
                  </div>
                </TableCell>
                <TableCell className="align-top overflow-hidden">
                  <Badge variant={entry.afdeling === "lak" ? "secondary" : "outline"}>
                    {AFDELING_LABELS[entry.afdeling]}
                  </Badge>
                </TableCell>
                <TableCell className="align-top overflow-hidden whitespace-normal break-words">
                  <div className="flex min-w-0 flex-col gap-0.5">
                    {href ? (
                      <Link href={href} className="font-semibold text-primary hover:underline break-words">
                        {refLabel}
                      </Link>
                    ) : (
                      <span className="break-words">{refLabel}</span>
                    )}
                    {entry.secondaryLink && (
                      <Link
                        href={withOverviewContext(entry.secondaryLink.href, overviewHref, entry.secondaryLink.href)}
                        className="text-xs text-muted-foreground hover:text-primary hover:underline break-words"
                      >
                        {entry.secondaryLink.label}
                      </Link>
                    )}
                  </div>
                </TableCell>
                <TableCell className="align-top overflow-hidden whitespace-normal break-words">
                  {entry.klant || DASH}
                </TableCell>
                <TableCell className="align-top overflow-hidden whitespace-normal break-words">
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <span className="font-medium break-words">{entry.artnr || DASH}</span>
                    {entry.omschrijving && (
                      <span className="text-xs leading-snug text-muted-foreground break-words">
                        {entry.omschrijving}
                      </span>
                    )}
                  </div>
                </TableCell>
                <TableCell className="align-top text-right tabular-nums">
                  {formatQty(entry.aantal)}
                </TableCell>
                <TableCell className="align-top overflow-hidden whitespace-normal break-words">
                  {entry.afdeling === "lak" ? (
                    <div className="flex min-w-0 flex-col gap-0.5">
                      {entry.kleur && <span className="text-xs break-words">{entry.kleur}</span>}
                      {entry.status && (
                        <span className="text-xs text-muted-foreground break-words">
                          {entry.status}
                        </span>
                      )}
                    </div>
                  ) : entry.labels && entry.labels.length > 0 ? (
                    <div className="flex flex-wrap gap-1">
                      {entry.labels.map((label) => (
                        <Badge
                          key={label.text}
                          variant={
                            label.tone === "warning"
                              ? "destructive"
                              : label.tone === "muted"
                                ? "secondary"
                                : "outline"
                          }
                          className="h-auto min-h-5 max-w-full py-0.5 whitespace-normal text-left text-[11px] leading-tight"
                        >
                          {label.text}
                        </Badge>
                      ))}
                    </div>
                  ) : (
                    DASH
                  )}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </section>
  );
}
