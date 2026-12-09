"use client";

import Link from "next/link";
import { useCallback, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  getHerstelAfkeur, createHerstelAfkeur, updateHerstelPlanning,
  type BonHerstelItem, type HerstelAfkeur, type HerstelPlanning,
} from "@/lib/api/orders";
import { formatDatum } from "@/lib/format";
import { herstelWriteError, unknownHerstelWrite, useHerstelResource } from "@/features/herstel/herstel-gedeeld";

export function HerstelBonPlanning({ herstel, canWrite, onUpdated }: {
  herstel: BonHerstelItem;
  canWrite: boolean;
  onUpdated: (planning: Required<HerstelPlanning>) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [error, setError] = useState("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canWrite || busy || uncertain) return;
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const result = await updateHerstelPlanning(herstel.bonnr, {
        herstelDatum: String(data.get("herstelDatum") || "") || null,
        herstelLocatieDatum: String(data.get("herstelLocatieDatum") || "") || null,
      });
      onUpdated({ herstelDatum: result.herstelDatum, herstelLocatieDatum: result.herstelLocatieDatum });
    } catch (error) {
      setUncertain(unknownHerstelWrite(error));
      setError(herstelWriteError(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-3 rounded-lg border p-4">
      <h3 className="font-medium">Planning</h3>
      {canWrite ? (
        <form onSubmit={save}>
          <fieldset key={JSON.stringify([herstel.herstelDatum, herstel.herstelLocatieDatum])}
            disabled={busy || uncertain} className="flex flex-wrap items-end gap-3">
            <label className="grid gap-1 text-sm">Hersteldatum
              <Input type="date" name="herstelDatum" defaultValue={herstel.herstelDatum ?? ""} />
            </label>
            <label className="grid gap-1 text-sm">Hersteldatum ter plaatse
              <Input type="date" name="herstelLocatieDatum" defaultValue={herstel.herstelLocatieDatum ?? ""} />
            </label>
            <Button type="submit" size="sm">Planning opslaan</Button>
          </fieldset>
        </form>
      ) : (
        <>
          <dl className="flex flex-wrap gap-5 text-sm">
            <div><dt className="text-muted-foreground">Hersteldatum</dt><dd>{formatDatum(herstel.herstelDatum)}</dd></div>
            <div><dt className="text-muted-foreground">Hersteldatum ter plaatse</dt><dd>{formatDatum(herstel.herstelLocatieDatum)}</dd></div>
          </dl>
          <Button type="button" disabled size="sm">Planning opslaan</Button>
        </>
      )}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </section>
  );
}

export function HerstelBonRma({ herstel, canWrite, onLinked }: {
  herstel: BonHerstelItem;
  canWrite: boolean;
  onLinked: (rapnr: number) => void;
}) {
  const result = useHerstelResource(useCallback(() => herstel.rapnr > 0
    ? getHerstelAfkeur(herstel.bonnr) : Promise.resolve(null), [herstel.bonnr, herstel.rapnr]));
  const [created, setCreated] = useState<HerstelAfkeur>();
  const afkeur = created ?? result?.data;
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [error, setError] = useState("");
  const canCreate = canWrite && !uncertain && herstel.levnr > 0 && !(herstel.rapnr > 0) && !afkeur;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canCreate || busy) return;
    const data = new FormData(event.currentTarget);
    const aantal = Number(data.get("aantal"));
    if (!Number.isFinite(aantal) || aantal <= 0) return;
    const lijnnr = String(data.get("lijnnr") || "");
    setBusy(true);
    setError("");
    try {
      const item = await createHerstelAfkeur(herstel.bonnr, {
        aantal,
        probleem: String(data.get("probleem") || ""),
        actieOpm: String(data.get("actieOpm") || ""),
        ...(lijnnr === "" ? {} : { lijnnr: Number(lijnnr) }),
      });
      setCreated(item);
      onLinked(item.rapnr);
      setCreating(false);
    } catch (error) {
      setUncertain(unknownHerstelWrite(error));
      setError(herstelWriteError(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-label="Leverancier-RMA" className="space-y-3 rounded-lg border p-4">
      <h3 className="font-medium">Leverancier-RMA (afkeur)</h3>
      {afkeur ? (
        <dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <div><dt>Rapportnummer afkeur</dt><dd>{afkeur.rapnr}</dd></div>
          <div><dt>Status afkeur</dt><dd>{afkeur.stempel || "Onbekend"}</dd></div>
          <div><dt>Datum afkeur</dt><dd>{formatDatum(afkeur.datum)}</dd></div>
          <div><dt>Leverancier</dt><dd>{afkeur.levnr > 0
            ? <Link className="text-primary underline" href={"/leveranciers/" + afkeur.levnr}>{afkeur.naam || afkeur.levnr}</Link>
            : afkeur.naam || "—"}</dd></div>
          <div><dt>Artikel</dt><dd>{[afkeur.artnr, afkeur.omschr].filter(Boolean).join(" · ") || "—"}</dd></div>
          <div><dt>Aantal</dt><dd>{afkeur.aantal ?? "—"}</dd></div>
          <div><dt>Probleem</dt><dd className="whitespace-pre-wrap">{afkeur.probleem || "—"}</dd></div>
          <div><dt>Opmerking bij actie</dt><dd className="whitespace-pre-wrap">{afkeur.actieOpm || "—"}</dd></div>
          <div><dt>Verzendnota</dt><dd>{afkeur.verzendnota || "—"}</dd></div>
        </dl>
      ) : herstel.rapnr > 0 ? (
        <p className="text-sm">Afkeurrapport {herstel.rapnr}: {result?.error ?? (result ? "gekoppeld rapport niet gevonden." : "laden…")}</p>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">Geen leverancier-RMA gekoppeld. Registratie verzendt niets en wijzigt geen voorraad.</p>
          {herstel.levnr <= 0 && <p className="text-sm">Kies eerst een leverancier op de herstellingsbon.</p>}
          <Button size="sm" disabled={!canCreate || creating} onClick={() => setCreating(true)}>Leverancier-RMA aanmaken</Button>
          {creating && (
            <form onSubmit={save} className="space-y-3">
              <fieldset disabled={!canCreate || busy} className="grid gap-3 sm:grid-cols-2">
                <label className="text-sm">Aantal<Input name="aantal" type="number" step="any" defaultValue="1" required /></label>
                <label className="text-sm">Bestellijnnummer<Input name="lijnnr" type="number" min="0" /></label>
                <label className="text-sm">Probleem afkeur<Input name="probleem" defaultValue={herstel.probleem} /></label>
                <label className="text-sm">Opmerking bij actie<Input name="actieOpm" /></label>
              </fieldset>
              <div className="flex gap-2">
                <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => setCreating(false)}>Annuleren</Button>
                <Button type="submit" size="sm" disabled={!canCreate || busy}>RMA opslaan</Button>
              </div>
            </form>
          )}
        </>
      )}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </section>
  );
}
