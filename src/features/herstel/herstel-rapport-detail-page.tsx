"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  annulerenHerstelRapport, deleteHerstelRapport, getHerstelRapport, getHerstelRapportPreview,
  heropenenHerstelRapport, sluitenHerstelRapport, updateHerstelRapport, vrijgevenHerstelRapport,
  type HerstelRapport, type HerstelRapportVelden,
} from "@/lib/api/herstel";
import {
  HerstelWriteNotice, herstelError, herstelWriteError, unknownHerstelWrite,
  useHerstelConfig, useHerstelResource,
} from "./herstel-gedeeld";
import { HerstelRapportForm, HerstelRapportVeldenLijst } from "./herstel-rapport-form";

const actions = [
  { key: "vrijgeven", label: "Vrijgeven (O → V)", statuses: ["O"] },
  { key: "annuleren", label: "Annuleren (V → O)", statuses: ["V"] },
  { key: "sluiten", label: "Sluiten (→ D)", statuses: ["O", "V"] },
  { key: "heropenen", label: "Heropenen (D → V)", statuses: ["D"] },
  { key: "verwijderen", label: "Verwijderen", statuses: ["O", "D"] },
] as const;
type Action = typeof actions[number];

const overview = "/herstel?tab=rapporten";

export function HerstelRapportDetailPage({ rapnr }: { rapnr: number }) {
  const router = useRouter();
  const { config, configError } = useHerstelConfig();
  const result = useHerstelResource(useCallback(() => getHerstelRapport(rapnr), [rapnr]));
  const [updated, setUpdated] = useState<HerstelRapport>();
  const rapport = updated ?? result?.data;
  const [preview, setPreview] = useState<HerstelRapport>();
  const [previewPending, setPreviewPending] = useState(false);
  const [previewError, setPreviewError] = useState("");
  const [editing, setEditing] = useState(false);
  const [pending, setPending] = useState<Action>();
  const [busy, setBusy] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [error, setError] = useState("");
  const canWrite = Boolean(config?.writesEnabled && config.capabilities.herstelRapportWrite && !uncertain);
  const canStock = config?.capabilities.herstelRapportStockWrite === true;

  function canAct(action: Action) {
    const touchesStock = rapport?.stock && (action.key === "vrijgeven" || action.key === "annuleren");
    return canWrite && !busy && (!touchesStock || canStock);
  }

  async function showPreview() {
    if (previewPending) return;
    setPreviewPending(true);
    setPreviewError("");
    try {
      setPreview(await getHerstelRapportPreview(rapnr));
    } catch (error) {
      setPreviewError(herstelError(error));
    } finally {
      setPreviewPending(false);
    }
  }

  async function write(action: () => Promise<HerstelRapport | void>) {
    setBusy(true);
    setError("");
    try {
      const value = await action();
      if (value) setUpdated(value);
      setPreview(undefined);
      setEditing(false);
      setPending(undefined);
    } catch (error) {
      setUncertain(unknownHerstelWrite(error));
      setError(herstelWriteError(error));
    } finally {
      setBusy(false);
    }
  }

  async function confirm(event: FormEvent<HTMLFormElement>, action: Action) {
    event.preventDefault();
    if (!canAct(action) || !action.statuses.some(status => status === rapport?.stempel)) return;
    const form = new FormData(event.currentTarget);
    await write(async () => {
      switch (action.key) {
        case "vrijgeven": return vrijgevenHerstelRapport(rapnr);
        case "annuleren": return annulerenHerstelRapport(rapnr);
        case "sluiten": return sluitenHerstelRapport(rapnr, {
          datumAfsluiting: String(form.get("datumAfsluiting") || "") || undefined,
          afsluitOpm: String(form.get("afsluitOpm") ?? ""),
        });
        case "heropenen": return heropenenHerstelRapport(rapnr);
        case "verwijderen":
          await deleteHerstelRapport(rapnr);
          router.push(overview);
      }
    });
  }

  function save(body: Partial<HerstelRapportVelden>) {
    if (!canWrite || busy || rapport?.stempel !== "O") return;
    void write(() => updateHerstelRapport(rapnr, body));
  }

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <div className="space-y-4 print:hidden">
        <nav aria-label="Herstelrapport navigatie" className="flex flex-wrap gap-4 text-sm">
          <Link className="text-primary underline" href={overview}>Terug naar herstelrapporten</Link>
          {!!rapport?.klnr && rapport.klnr > 0 && <Link className="text-primary underline" href={"/klanten/" + rapport.klnr}>Klant {rapport.klnr}</Link>}
        </nav>
        <h1 className="text-2xl font-semibold">Herstelrapport {rapnr}</h1>
        <HerstelWriteNotice config={config} error={configError} capability="herstelRapportWrite" />
        {!result && <p role="status">Herstelrapport laden…</p>}
        {result?.error && <p role="alert" className="text-destructive">{result.error}</p>}
        {rapport && (
          <>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" disabled={previewPending} onClick={showPreview}>Afdrukvoorbeeld (alleen lezen)</Button>
              {rapport.stempel === "O" && <Button variant="outline" disabled={!canWrite || busy || editing || !!pending}
                onClick={() => { setError(""); setEditing(true); }}>Bewerken</Button>}
              {actions.filter(action => action.statuses.some(status => status === rapport.stempel)).map(action => (
                <Button key={action.key} variant="outline" disabled={!canAct(action) || editing || !!pending}
                  onClick={() => { setError(""); setPending(action); }}>{action.label}</Button>
              ))}
            </div>
            <p className="text-sm text-muted-foreground">Het afdrukvoorbeeld verandert geen status of voorraad.</p>
            {previewError && <p role="alert" className="text-destructive">{previewError}</p>}
            {error && <p role="alert" className="text-destructive">{error}</p>}
            {pending && (
              <form onSubmit={event => void confirm(event, pending)} className="space-y-3 rounded-lg border p-4">
                <h2 className="font-medium">{pending.label} bevestigen</h2>
                {(pending.key === "vrijgeven" || pending.key === "annuleren") && rapport.stock &&
                  <p className="text-sm">Deze actie kan de eigen voorraad wijzigen.</p>}
                {pending.key === "verwijderen" && <p className="text-sm">Dit verwijdert het rapport definitief.</p>}
                {pending.key === "sluiten" && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label>Afsluitdatum<Input type="date" name="datumAfsluiting" disabled={busy} /></label>
                    <label>Afsluitopmerking<Input name="afsluitOpm" defaultValue={rapport.afsluitOpm ?? ""} disabled={busy} /></label>
                  </div>
                )}
                <div className="flex gap-2">
                  <Button variant="outline" type="button" disabled={busy} onClick={() => setPending(undefined)}>Terug</Button>
                  <Button type="submit" disabled={!canAct(pending)}>Bevestigen</Button>
                </div>
              </form>
            )}
            {editing ? <HerstelRapportForm rapport={rapport} busy={busy} disabled={!canWrite}
              stockAllowed={canStock} onSave={save} onCancel={() => { setError(""); setEditing(false); }} />
              : <section className="rounded-lg border p-4"><HerstelRapportVeldenLijst rapport={rapport} /></section>}
          </>
        )}
      </div>
      {preview && (
        <section aria-label="Afdrukvoorbeeld" className="space-y-4 rounded-lg border p-4 print:border-0">
          <div className="flex flex-wrap justify-between gap-2">
            <h2 className="text-xl font-semibold">Afdrukvoorbeeld herstelrapport {preview.rapnr}</h2>
            <div className="flex gap-2 print:hidden">
              <Button variant="outline" onClick={() => setPreview(undefined)}>Voorbeeld sluiten</Button>
              <Button onClick={() => window.print()}>Afdrukken (alleen lezen)</Button>
            </div>
          </div>
          <HerstelRapportVeldenLijst rapport={preview} />
        </section>
      )}
    </div>
  );
}
