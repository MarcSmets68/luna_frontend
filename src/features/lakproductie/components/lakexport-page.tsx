"use client";

import { useState } from "react";
import { CheckCircle2, Download, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getLakproductieExport } from "@/lib/api/lakproductie";
import { ApiError } from "@/lib/api/http";
import { downloadBlob } from "@/lib/export/download";

const filename = "LakProductie.csv";

export function LakexportPage() {
  const [busy, setBusy] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [error, setError] = useState("");

  async function exporteer() {
    if (busy) return;
    setBusy(true);
    setDownloaded(false);
    setError("");

    try {
      downloadBlob(await getLakproductieExport(), filename);
      setDownloaded(true);
    } catch (reason) {
      setError(reason instanceof ApiError && reason.backendMessage
        ? reason.backendMessage
        : "De lakexport kon niet worden gedownload. Probeer opnieuw.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <p className="text-sm text-muted-foreground">Speciaal</p>
        <h1 className="text-2xl font-semibold tracking-tight">Export lak productie</h1>
      </header>
      <section className="max-w-2xl space-y-4 rounded-xl border bg-card p-5 text-card-foreground sm:p-6" aria-labelledby="lakexport-bestand">
        <div className="space-y-1">
          <h2 id="lakexport-bestand" className="font-semibold">{filename}</h2>
          <p className="text-sm text-muted-foreground">
            Download de actuele lakbehoefte uit open klantorders, productielijnen en min-max voorraad.
            Luna maakt geen bestellingen aan en boekt geen verzendingen.
          </p>
        </div>
        <Button type="button" onClick={exporteer} disabled={busy}>
          {busy ? <Loader2 aria-hidden="true" className="animate-spin" /> : <Download aria-hidden="true" />}
          {busy ? "CSV maken…" : "Download CSV"}
        </Button>
        <div role="status" className="text-sm text-muted-foreground">
          {busy && "LakProductie.csv wordt voorbereid. Dit kan even duren."}
        </div>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      </section>

      <div className="fixed right-4 bottom-4 left-4 z-50 sm:left-auto sm:w-80">
        {downloaded && (
          <div className="flex items-start gap-3 rounded-xl border bg-card p-4 text-card-foreground shadow-lg">
            <CheckCircle2 aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-primary" />
            <div role="status" className="flex-1 text-sm">
              <p className="font-semibold">Lakexport gedownload</p>
              <p className="text-muted-foreground">{filename}</p>
            </div>
            <Button type="button" size="icon-sm" variant="ghost" aria-label="Melding sluiten" onClick={() => setDownloaded(false)}>
              <X aria-hidden="true" />
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
