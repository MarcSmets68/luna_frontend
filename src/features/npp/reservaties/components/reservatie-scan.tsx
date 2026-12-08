"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { ScanLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { bevestigNppReservatie, scanNppReservatie } from "@/lib/api-client";
import type { NppReservatieDetailItem, NppReservatieScanResult } from "../types";

export function ReservatieScan({
  bonnr,
  item,
  onConfirmed,
}: {
  bonnr: number;
  item: NppReservatieDetailItem;
  onConfirmed: () => void;
}) {
  const fieldId = useId();
  const barcodeInput = useRef<HTMLInputElement>(null);
  const inFlight = useRef(false);
  const [opened, setOpened] = useState(false);
  const [scan, setScan] = useState("");
  const [count, setCount] = useState("");
  const [pending, setPending] = useState<NppReservatieScanResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const { variant, lijnnr, groepnr } = item;
  if (variant === "samengesteld") {
    return <p className="px-4 py-2 text-sm text-muted-foreground">Samenstelling: verwerken in LunaV12 (DB-04).</p>;
  }
  if (!variant || variant === "niet_beschikbaar") return null;

  const variantLabel =
    variant === "sikta_stock" ? "Sikta / FUR · voorraadspot"
      : variant === "sikta_onderdeel" ? "Sikta · onderdeel"
        : item.teLeveren < 0 ? "Retour" : "Reservatie";
  const matches = pending !== null && Number(count.replace(",", ".")) === Math.abs(pending.aantal);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current || !scan.trim() || (pending && !matches)) return;
    inFlight.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    const barcode = scan.trim();
    try {
      const result = pending
        ? await bevestigNppReservatie(bonnr, lijnnr, groepnr, barcode, pending.aantal, pending.doel)
        : await scanNppReservatie(bonnr, lijnnr, groepnr, barcode);
      if (result.status === "gescand") {
        setPending(result);
      } else {
        setPending(null);
        setScan("");
        setCount("");
        setMessage(result.status === "al_bevestigd"
          ? "Deze reservatie was al bevestigd. Er is niets opnieuw geboekt."
          : "Reservatie bevestigd.");
        onConfirmed();
      }
    } catch (cause) {
      const failure = cause instanceof Error ? cause.message : "De reservatie kon niet worden verwerkt.";
      if (pending) {
        setError(failure);
      } else {
        setError(`${barcode}: ${failure}`);
        setScan("");
        barcodeInput.current?.focus();
      }
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  function cancel() {
    setPending(null);
    setScan("");
    setCount("");
    setMessage("");
    setError("");
    setOpened(false);
  }

  return (
    <div className="space-y-3 px-4 py-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-muted-foreground">{variantLabel}</span>
        {!opened && (
          <Button type="button" variant="outline" onClick={() => setOpened(true)}>
            <ScanLine /> Scan lijn {lijnnr}
          </Button>
        )}
      </div>
      {opened && (
        <form onSubmit={submit} className="flex flex-wrap items-end gap-3">
          <label htmlFor={fieldId} className="grid gap-1 text-sm">
            Barcode
            <Input
              id={fieldId}
              ref={barcodeInput}
              autoFocus
              autoComplete="off"
              maxLength={128}
              value={scan}
              onChange={(event) => setScan(event.target.value)}
              readOnly={!!pending || busy}
              required
            />
          </label>
          {pending && (
            <label htmlFor={`${fieldId}-count`} className="grid gap-1 text-sm">
              Geteld aantal · {pending.aantal < 0 ? "retour" : "open"}: {Math.abs(pending.aantal)}
              <Input
                key={`${fieldId}-count`}
                id={`${fieldId}-count`}
                autoFocus
                inputMode="decimal"
                value={count}
                onChange={(event) => setCount(event.target.value)}
                readOnly={busy}
                required
              />
            </label>
          )}
          <Button type="submit" disabled={busy || !scan.trim() || (!!pending && !matches)}>
            {pending ? "Bevestig reservatie" : "Controleer scan"}
          </Button>
          <Button type="button" variant="ghost" onClick={cancel} disabled={busy}>Scan wissen</Button>
        </form>
      )}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {message && <p role="status" className="text-sm">{message}</p>}
    </div>
  );
}
