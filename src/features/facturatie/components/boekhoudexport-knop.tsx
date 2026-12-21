"use client";

import { type FormEvent, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { getBoekhoudexport } from "@/lib/api/facturatie";
import { ApiError } from "@/lib/api/http";
import { downloadBlob } from "@/lib/export/download";

export function BoekhoudexportKnop() {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [filename, setFilename] = useState("");

  async function exporteer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    const van = String(data.get("van") ?? "");
    const tot = String(data.get("tot") ?? "");
    if (!van || !tot || van > tot) {
      setError("Kies een geldige begin- en einddatum.");
      return;
    }
    setError("");
    setBusy(true);
    try {
      const blob = await getBoekhoudexport(van, tot);
      const name = `billtobox-${van}-${tot}.zip`;
      downloadBlob(blob, name);
      setFilename(name);
    } catch (reason) {
      setError(reason instanceof ApiError && reason.backendMessage
        ? reason.backendMessage : "De boekhoudexport kon niet worden gedownload. Probeer opnieuw.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => {
      if (busy) return;
      if (nextOpen) {
        setFilename("");
        setError("");
      }
      setOpen(nextOpen);
    }}>
      <DialogTrigger render={<Button size="sm" variant="outline" />}>Boekhoudexport Billtobox</DialogTrigger>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>{filename ? "Boekhoudexport gedownload" : "Boekhoudexport Billtobox"}</DialogTitle>
          <DialogDescription>
            {filename
              ? `${filename} — pak de ZIP uit en importeer de XML-bestanden bij Uitgaand in Billtobox. Controleer eerst dat automatisch verzenden uitstaat.`
              : "Kies de factuurperiode voor verkoopfacturen en creditnota’s. Luna wijzigt geen boekhoudstatus."}
          </DialogDescription>
        </DialogHeader>
        {filename ? (
          <DialogFooter>
            <DialogClose render={<Button />}>Sluiten</DialogClose>
          </DialogFooter>
        ) : (
          <form className="grid gap-4" onSubmit={exporteer}>
            <label className="grid gap-1 font-medium">
              Van
              <Input type="date" name="van" required disabled={busy} />
            </label>
            <label className="grid gap-1 font-medium">
              Tot en met
              <Input type="date" name="tot" required disabled={busy} />
            </label>
            {busy && (
              <p role="status" className="flex items-center gap-2 text-muted-foreground">
                <Loader2 className="size-4 motion-safe:animate-spin" aria-hidden="true" />
                Boekhoudexport wordt voorbereid…
              </p>
            )}
            {error && <p role="alert" className="text-destructive">{error}</p>}
            <DialogFooter>
              <DialogClose render={<Button type="button" variant="outline" disabled={busy} />}>Annuleren</DialogClose>
              <Button type="submit" disabled={busy}>Download ZIP</Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
