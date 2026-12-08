"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDatum } from "@/lib/format";
import { verwerkArtikelVerzending, type ArtikelVerzendregel } from "@/lib/api/ontvangst-pick";

function rowKey(row: ArtikelVerzendregel) {
  return JSON.stringify([row.artnr, row.datum, row.lijnnr]);
}

export function ArtikelVerzendingPage({ levnr, items, error, writesEnabled, returnTo }: {
  levnr: number | null;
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
  const [actionError, setActionError] = useState<string | null>(null);
  const visible = items.filter((row) => !processed.includes(rowKey(row)));

  async function verwerk() {
    if (!levnr || !selected || pending || !writesEnabled) return;
    setPending(true);
    setActionError(null);
    try {
      const result = await verwerkArtikelVerzending(levnr, selected);
      setProcessed((previous) => [...previous, rowKey(selected)]);
      setNotice(`Verzending verwerkt: ${result.aantal} × ${selected.artnr}.${result.printVerzending ? " Verzendnota gereed om af te drukken." : ""}`);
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
    const query = new URLSearchParams({ levnr: String(data.get("levnr") ?? ""), returnTo });
    router.push(`/bestellingen/verzending?${query}`);
  }

  return (
    <div>
      <h1 className="text-[26px] font-bold">Artikelverzending</h1>
      <p className="mb-4 text-sm text-muted-foreground">Interne/externe artikelbeweging bij inkoop, los van klantpakbonnen.</p>
      <form onSubmit={zoek} className="mb-5 flex flex-wrap items-end gap-2">
        <label className="space-y-1 text-sm">Leveranciersnummer
          <Input name="levnr" type="number" min="1" required defaultValue={levnr ?? ""} />
        </label>
        <Button type="submit" variant="outline">Tonen</Button>
        {levnr && <Link href={`/leveranciers/${levnr}`} className="self-center text-sm underline">Leverancier {levnr}</Link>}
      </form>
      {notice && <p role="status" className="mb-4 text-sm">{notice}</p>}
      {error && <p role="alert" className="mb-4 text-sm text-destructive">{error}</p>}
      {levnr && !error && (
        <>
          {!writesEnabled && <p className="mb-3 text-sm text-muted-foreground">Alleen-lezen: verwerken is uitgeschakeld.</p>}
          {visible.length === 0 ? <p className="text-sm">Geen open artikelverzendingen.</p> : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Artikel</TableHead><TableHead>Datum</TableHead><TableHead>Aantal</TableHead>
                  <TableHead>Bestelregel</TableHead><TableHead>Klantorder</TableHead>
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
