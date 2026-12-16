"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDatum } from "@/lib/format";
import { verwerkArtikelVerzending, type ArtikelVerzendregel } from "@/lib/api/ontvangst-pick";
import { leveranciersnummerFout, parseLeveranciersnummer } from "../lib/leveranciersnummer";
import { EtiketPdfKnop } from "./etiket-pdf-knop";

function rowKey(row: ArtikelVerzendregel) {
  return JSON.stringify([row.artnr, row.datum, row.lijnnr]);
}

export function ArtikelVerzendingPage({ levnr, supplierInput, items, error, writesEnabled, returnTo }: {
  levnr: number | null;
  supplierInput?: string;
  items: ArtikelVerzendregel[];
  error: string | null;
  writesEnabled: boolean;
  returnTo: string;
}) {
  const router = useRouter();
  const [processed, setProcessed] = useState<string[]>([]);
  const [selected, setSelected] = useState<ArtikelVerzendregel | null>(null);
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [verzendEtiket, setVerzendEtiket] = useState<ArtikelVerzendregel | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [invalidSupplier, setInvalidSupplier] = useState(supplierInput !== undefined && levnr === null);
  const [hideSupplierResults, setHideSupplierResults] = useState(false);
  const supplierId = useId();
  const supplierErrorId = `${supplierId}-error`;
  const visible = items.filter((row) => !processed.includes(rowKey(row)));

  async function verwerk() {
    if (!levnr || hideSupplierResults || !selected || pending || !writesEnabled) return;
    setPending(true);
    setActionError(null);
    try {
      const result = await verwerkArtikelVerzending(levnr, selected);
      setProcessed((previous) => [...previous, rowKey(selected)]);
      setNotice(`Verzending verwerkt: ${result.aantal} × ${selected.artnr}.`);
      setVerzendEtiket(result.printVerzending ? { ...selected, aantal: result.aantal } : null);
      setSelected(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "De verzending kon niet worden verwerkt.");
    } finally {
      setPending(false);
    }
  }

  function zoek(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const input = String(data.get("levnr") ?? "");
    const supplier = parseLeveranciersnummer(input);
    if (supplier === null) {
      setInvalidSupplier(true);
      setHideSupplierResults(true);
      setSelected(null);
      if (levnr === null && (supplierInput === undefined || supplierInput === input)) return;
      const query = new URLSearchParams({ levnr: input, returnTo });
      router.push(`/bestellingen/verzending?${query}`);
      return;
    }
    setInvalidSupplier(false);
    if (supplier === levnr) setHideSupplierResults(false);
    const query = new URLSearchParams({ levnr: String(supplier), returnTo });
    router.push(`/bestellingen/verzending?${query}`);
  }

  return (
    <div>
      <h1 className="text-[26px] font-bold">Artikelverzending</h1>
      <p className="mb-4 text-sm text-muted-foreground">Interne/externe artikelbeweging bij inkoop, los van klantpakbonnen.</p>
      <form noValidate onSubmit={zoek} className="mb-5">
        <label htmlFor={supplierId} className="mb-1 block text-sm">Leveranciersnummer</label>
        <div className="flex flex-wrap items-center gap-2">
          <Input id={supplierId} name="levnr" inputMode="numeric" required className="w-auto"
            defaultValue={supplierInput ?? levnr ?? ""} onChange={() => setInvalidSupplier(false)}
            aria-invalid={invalidSupplier || undefined} aria-describedby={invalidSupplier ? supplierErrorId : undefined} />
          <Button type="submit" variant="outline">Tonen</Button>
          {levnr && !hideSupplierResults && <Link href={`/leveranciers/${levnr}`} className="text-sm underline">Leverancier {levnr}</Link>}
        </div>
        {invalidSupplier && <p id={supplierErrorId} role="alert" className="mt-1 text-sm text-destructive">{leveranciersnummerFout}</p>}
      </form>
      {notice && !hideSupplierResults && <p role="status" className="mb-4 text-sm">{notice}</p>}
      {verzendEtiket && !hideSupplierResults && (
        <div className="mb-4">
          <EtiketPdfKnop soort="verzending" artnr={verzendEtiket.artnr} label="Verzendetiket-PDF"
            regel={{ ordnr: verzendEtiket.ordnr, lijnnr: verzendEtiket.olijnnr, aantal: verzendEtiket.aantal, dozen: 1 }} />
        </div>
      )}
      {error && !hideSupplierResults && <p role="alert" className="mb-4 text-sm text-destructive">{error}</p>}
      {levnr && !error && !hideSupplierResults && (
        <>
          {!writesEnabled && <p className="mb-3 text-sm text-muted-foreground">Alleen-lezen: verwerken is uitgeschakeld.</p>}
          {visible.length === 0 ? <p className="text-sm">Geen open artikelverzendingen.</p> : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Artikel</TableHead><TableHead>Datum</TableHead><TableHead>Aantal</TableHead>
                  <TableHead>Bestelregel</TableHead><TableHead>Klantorder</TableHead>
                  <TableHead>Etiket</TableHead>
                  {writesEnabled && <TableHead>Actie</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.map((row) => (
                  <TableRow key={rowKey(row)}>
                    <TableCell><Link href={`/voorraad/${encodeURIComponent(row.artnr)}`} className="underline">{row.artnr}</Link></TableCell>
                    <TableCell>{formatDatum(row.datum)}</TableCell>
                    <TableCell>{row.aantal}</TableCell>
                    <TableCell><Link href={`/bestellingen/${row.ordnr}`} className="underline">{row.ordnr}/{row.olijnnr}</Link></TableCell>
                    <TableCell>{row.bonnr > 0 && <Link href={`/orders/${row.bonnr}`} className="underline">{row.bonnr}/{row.blijnnr}</Link>}</TableCell>
                    <TableCell>
                      <EtiketPdfKnop soort="verzending" artnr={row.artnr} label="Doosetiket-PDF"
                        regel={{ ordnr: row.ordnr, lijnnr: row.olijnnr, aantal: row.aantal, dozen: 1 }} />
                    </TableCell>
                    {writesEnabled && <TableCell>
                      <Button type="button" size="sm" variant="outline" onClick={() => { setActionError(null); setSelected(row); }}>Verwerken</Button>
                    </TableCell>}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </>
      )}
      <Dialog open={!!selected} onOpenChange={(open) => { if (!open && !pending) setSelected(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Artikelverzending verwerken</DialogTitle>
            <DialogDescription>
              {selected && `${selected.aantal} × ${selected.artnr} · bestelling ${selected.ordnr}/${selected.olijnnr}`}
            </DialogDescription>
          </DialogHeader>
          {actionError && <p role="alert" className="text-sm text-destructive">{actionError}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={pending} onClick={() => setSelected(null)}>Annuleren</Button>
            <Button type="button" disabled={pending} onClick={() => void verwerk()}>
              {pending ? "Verwerken…" : "Verzending bevestigen"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
