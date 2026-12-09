"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { corrigeerVoorraad, getInventarisArtikel, type InventarisArtikel } from "@/lib/api/inventaris";
import { leesAantal } from "../lib/inventaris";
import { artikelHref, errorText, InventarisLinks, stockNumber, useInventarisConfig, writeError, WriteNotice } from "./inventaris-gedeeld";

type Correctie = { type: "+" | "-" | "="; aantal: number; opm: string; magazijn?: string; nieuw: number };

export function VoorraadCorrectie({ defaultArtnr }: { defaultArtnr?: string }) {
  const { config, configError } = useInventarisConfig();
  const [artikel, setArtikel] = useState<InventarisArtikel>();
  const [scanMode, setScanMode] = useState(false);
  const [busy, setBusy] = useState(Boolean(defaultArtnr));
  const [pending, setPending] = useState<Correctie>();
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const canWrite = config?.writesEnabled && config.canCorrigeren;

  useEffect(() => {
    if (!defaultArtnr) return;
    let active = true;
    getInventarisArtikel({ artnr: defaultArtnr }).then(
      (value) => { if (active) setArtikel(value); },
      (cause) => { if (active) setError(errorText(cause)); },
    ).finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [defaultArtnr]);

  async function resolve(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const code = String(data.get("code")).trim();
    const scanned = data.get("bron") === "scan";
    setPending(undefined);
    setArtikel(undefined);
    setStatus("");
    setError("");
    setBusy(true);
    setScanMode(scanned);
    try { setArtikel(await getInventarisArtikel(scanned ? { scan: code } : { artnr: code })); }
    catch (cause) { setError(errorText(cause)); }
    finally { setBusy(false); }
  }

  function review(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canWrite || !artikel || artikel.vrij === null) return;
    const data = new FormData(event.currentTarget);
    setError("");
    setStatus("");
    try {
      const type = data.get("type") as Correctie["type"];
      const aantal = leesAantal(String(data.get("aantal")));
      const opm = String(data.get("opm")).trim();
      if (!opm) throw new Error("Geef een reden voor de correctie op.");
      if (type !== "=" && aantal === 0) throw new Error("Optellen en aftrekken vereisen een positief aantal.");
      const nieuw = type === "=" ? aantal : (Math.round(artikel.vrij * 1000) + (type === "+" ? 1 : -1) * Math.round(aantal * 1000)) / 1000;
      if (type === "-" && nieuw < 0) throw new Error("Onvoldoende vrije voorraad voor deze correctie.");
      const magazijn = scanMode ? String(data.get("magazijn")).trim() : undefined;
      setPending({ type, aantal, opm, magazijn, nieuw });
    } catch (cause) { setError(errorText(cause)); }
  }

  async function accept() {
    if (!canWrite || !artikel || !pending) return;
    const { artnr, version } = artikel;
    const { type, aantal, opm, magazijn } = pending;
    setBusy(true);
    setPending(undefined);
    setStatus("");
    setError("");
    try {
      const result = await corrigeerVoorraad({ artnr, version, type, aantal, opm, magazijn });
      setArtikel(result);
      setStatus(`Correctie geboekt: S-regel ${result.laatsteLijnnr}, verschil ${stockNumber(result.delta)}.`);
    } catch (cause) {
      setArtikel(undefined);
      setError(writeError(cause));
    } finally { setBusy(false); }
  }

  return <>
    <InventarisLinks current="correctie" />
    <PageHeader section="Voorraad" title="Voorraadcorrectie" />
    <WriteNotice config={config} error={configError} />
    <div className="space-y-4 rounded-xl border border-border bg-card p-4">
      <form onSubmit={resolve} className="flex flex-wrap items-end gap-3">
        <label>Bron <select name="bron" defaultValue={defaultArtnr ? "artikel" : "scan"} className="block h-9 rounded-md border border-input bg-background px-2">
          <option value="scan">Scan</option><option value="artikel">Artikelnummer</option>
        </select></label>
        <label>Artikelnummer of scan <Input name="code" defaultValue={defaultArtnr} maxLength={100} required /></label>
        <Button type="submit" disabled={busy}>Artikel opzoeken</Button>
      </form>
      {artikel && <>
        <div>
          <Link className="text-lg font-semibold text-primary underline" href={artikelHref(artikel.artnr)}>{artikel.artnr}</Link> · {artikel.omschrijving}
          <p>Vrij: {stockNumber(artikel.vrij)} · Gereserveerd: {stockNumber(artikel.gereserveerd)} · Winkel: {stockNumber(artikel.winkel)} · Extern: {stockNumber(artikel.extern)} · Totaal: {stockNumber(artikel.totaalStock)}</p>
        </div>
        <p>De correctie boekt alleen vrije voorraad en geen stuklijstcomponenten of prijzen.</p>
        <form key={artikel.version} className="space-y-3" onSubmit={review} aria-label="Correctie">
          <fieldset className="flex flex-wrap items-end gap-3" disabled={busy || !!pending || !canWrite || artikel.vrij === null}>
            <label>Bewerking <select name="type" className="block h-9 rounded-md border border-input bg-background px-2">
              <option value="+">+ Toevoegen</option><option value="-">− Aftrekken</option><option value="=">= Gelijkstellen</option>
            </select></label>
            <label>Aantal <Input name="aantal" inputMode="decimal" required /></label>
            {scanMode && <label>Magazijn <Input name="magazijn" defaultValue={artikel.magazijn} maxLength={10} /></label>}
            <label>Reden <Input name="opm" maxLength={30} required /></label>
            <Button type="submit" disabled={busy || !!pending || !canWrite || artikel.vrij === null}>Correctie controleren</Button>
          </fieldset>
        </form>
        {pending && <div className="space-y-2" aria-label="Bevestiging">
          <p>Vrij: {stockNumber(artikel.vrij)} → {stockNumber(pending.nieuw)}. Reden: {pending.opm}.</p>
          <div className="flex flex-wrap gap-2">
            <Button disabled={busy || !canWrite} onClick={accept}>Correctie bevestigen</Button>
            <Button variant="outline" onClick={() => setPending(undefined)}>Annuleren</Button>
          </div>
        </div>}
      </>}
      {status && <p role="status">{status}</p>}{error && <p role="alert" className="text-destructive">{error}</p>}
    </div>
  </>;
}
