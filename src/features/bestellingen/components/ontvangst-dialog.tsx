"use client";

import { useEffect, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  boekOntvangst,
  getOntvangstSaldo,
  type OntvangstResultaat,
  type OntvangstSaldo,
} from "@/lib/api/ontvangst-pick";

export function OntvangstDialog({
  ordnr, lijnnr, artnr, onClose, onBooked,
}: {
  ordnr: number;
  lijnnr: number;
  artnr: string;
  onClose: () => void;
  onBooked: (result: OntvangstResultaat) => void;
}) {
  const [saldo, setSaldo] = useState<OntvangstSaldo | null>(null);
  const [aantal, setAantal] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const aantalId = useId();
  const aantalErrorId = `${aantalId}-error`;

  useEffect(() => {
    let cancelled = false;
    getOntvangstSaldo(ordnr, lijnnr).then((value) => {
      if (cancelled) return;
      setSaldo(value);
      setAantal(value.ontvangbaar > 0 ? String(value.ontvangbaar) : "");
    }).catch((err: unknown) => {
      if (!cancelled) setError(err instanceof Error ? err.message : "Het ontvangbare saldo kon niet worden geladen.");
    });
    return () => { cancelled = true; };
  }, [ordnr, lijnnr]);

  const qty = Number(aantal);
  const teGroot = !!saldo && qty > saldo.ontvangbaar;
  const blocked = !saldo || !Number.isFinite(qty) || qty <= 0 || saldo.teLeveren <= 0 || teGroot;

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (blocked || saving) return;
    const data = new FormData(event.currentTarget);
    const magazijn = String(data.get("magazijn") ?? "");
    const doos = String(data.get("doos") ?? "");
    setSaving(true);
    setError(null);
    try {
      onBooked(await boekOntvangst(ordnr, lijnnr, {
        aantal: qty,
        verwachtTeLeveren: saldo.teLeveren,
        refLev: String(data.get("refLev") ?? ""),
        opmerking: String(data.get("opmerking") ?? ""),
        magazijn: magazijn || undefined,
        doos: doos === "" ? undefined : Number(doos),
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "De ontvangst kon niet worden geboekt.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !saving) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Goederen ontvangen</DialogTitle>
          <DialogDescription>Bestelling {ordnr}, regel {lijnnr} · {artnr}</DialogDescription>
        </DialogHeader>
        {saldo ? (
          <p className="text-sm">
            Open saldo: <strong>{saldo.teLeveren}</strong>.
            {saldo.wachtOpVerzending > 0 && ` Wacht op artikelverzending: ${saldo.wachtOpVerzending}. Nu ontvangbaar: ${saldo.ontvangbaar}.`}
          </p>
        ) : !error && <p role="status" className="text-sm">Saldo laden…</p>}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <form onSubmit={submit} className="space-y-4">
          <fieldset disabled={saving || !saldo} className="grid grid-cols-2 gap-3">
            <div className="space-y-1 text-sm">
              <label htmlFor={aantalId}>Aantal ontvangen</label>
              <Input id={aantalId} type="number" step="any" required value={aantal} onChange={(event) => setAantal(event.target.value)}
                aria-invalid={teGroot || undefined} aria-describedby={teGroot ? aantalErrorId : undefined} />
              {teGroot && <span id={aantalErrorId} role="alert" className="block text-destructive">Geleverd aantal is te groot!</span>}
            </div>
            <label className="space-y-1 text-sm">Leveranciersreferentie<Input name="refLev" /></label>
            <label className="space-y-1 text-sm">Magazijn<Input name="magazijn" maxLength={10} /></label>
            <label className="space-y-1 text-sm">Doos<Input name="doos" type="number" min="0" step="1" /></label>
            <label className="col-span-2 space-y-1 text-sm">Opmerking<Input name="opmerking" /></label>
          </fieldset>
          <DialogFooter>
            <Button variant="outline" type="button" disabled={saving} onClick={onClose}>Annuleren</Button>
            <Button type="submit" disabled={blocked || saving}>{saving ? "Boeken…" : "Ontvangst boeken"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
