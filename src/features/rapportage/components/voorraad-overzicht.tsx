"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { Download, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { formatExactDecimaal } from "./omzet-marge-csv";

export const ficheLinkClass = "font-medium text-primary underline underline-offset-2";

export function voorraadGetal(value: string | null, suffix = "") {
  return value === null ? "—" : formatExactDecimaal(value) + suffix;
}

export function leesVoorraadFilter(form: FormData, name: string) {
  return String(form.get(name) ?? "").trim();
}

export function VoorraadFilter({ name, label, inputMode }: {
  name: string;
  label: string;
  inputMode?: "numeric" | "decimal";
}) {
  return (
    <label className="grid gap-1.5 text-sm font-medium">
      {label}
      <Input name={name} inputMode={inputMode} />
    </label>
  );
}

export function VoorraadTotalen({ items }: { items: ReadonlyArray<readonly [string, ReactNode]> }) {
  return (
    <Card>
      <CardContent>
        <h2 className="font-semibold">Totalen</h2>
        <dl className="mt-3 grid gap-3 sm:grid-cols-3 xl:grid-cols-5">
          {items.map(([label, value]) => (
            <div key={label}>
              <dt className="text-sm text-muted-foreground">{label}</dt>
              <dd className="font-medium tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  );
}

type VoorraadOverzichtProps<T> = {
  title: string;
  description: string;
  filename: string;
  filters: ReactNode;
  fetchReport: (form: FormData) => Promise<T>;
  downloadReport: (report: T, filename: string) => void;
  children: (report: T) => ReactNode;
};

export function VoorraadOverzicht<T>({ title, description, filename, filters, fetchReport, downloadReport, children }: VoorraadOverzichtProps<T>) {
  const [report, setReport] = useState<T | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportMessage, setExportMessage] = useState<{ success: boolean; text: string } | null>(null);

  async function load(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setReport(null);
    setError(null);
    setLoading(true);
    try {
      setReport(await fetchReport(form));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Het overzicht kon niet worden geladen.");
    } finally {
      setLoading(false);
    }
  }

  async function exportCsv() {
    if (report === null || exporting) return;
    setExporting(true);
    try {
      await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
      downloadReport(report, filename);
      setExportMessage({ success: true, text: filename });
    } catch {
      setExportMessage({ success: false, text: "Probeer de export opnieuw." });
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader section="Rapportage" title={title}>
        <Button variant="outline" onClick={exportCsv} disabled={report === null || exporting || loading}>
          {exporting ? <Loader2 aria-hidden="true" className="animate-spin" /> : <Download aria-hidden="true" />}
          {exporting ? "CSV wordt voorbereid…" : "Exporteren (CSV)"}
        </Button>
        <span role="status">{exporting ? "CSV wordt voorbereid." : loading ? "Overzicht wordt opgehaald…" : ""}</span>
      </PageHeader>
      <Card>
        <CardContent>
          <p className="mb-4 text-sm text-muted-foreground">{description}</p>
          <form onSubmit={load}>
            <fieldset disabled={loading || exporting} className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {filters}
              <Button type="submit">{loading ? "Ophalen…" : "Toon overzicht"}</Button>
            </fieldset>
          </form>
        </CardContent>
      </Card>
      {error && <p role="alert" className="rounded-xl border border-destructive p-4">{error}</p>}
      {report !== null && children(report)}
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
