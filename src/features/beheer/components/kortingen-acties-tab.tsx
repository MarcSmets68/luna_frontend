"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { LockKeyhole, Pencil, Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  getActies, getBasisKortingen, getGlobaalKortingen, type Actie, type BasisKorting,
} from "@/lib/api/kortingen-beheer";
import { ActieDialog, BasisDialog, beheerFout, KlantKortingDialog, VerwijderKortingDialog } from "./kortingen-acties-dialogs";

const fieldClass = "grid gap-1.5 text-sm font-medium";
const euro = new Intl.NumberFormat("nl-BE", { style: "currency", currency: "EUR" });
const percent = new Intl.NumberFormat("nl-BE", { style: "percent", maximumFractionDigits: 2 });
const euroText = (value: number | null) => value === null ? "—" : euro.format(value);
const percentText = (value: number) => percent.format(value / 100);
const dateText = (value: string | null) => value?.split("-").reverse().join("/") ?? "—";
const pageSize = 50;

function useBeheerLijst<T>(load: () => Promise<T>, version: number) {
  const [state, setState] = useState<{ load: typeof load; version: number; data?: T; error?: string }>();
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    load().then(
      (data) => { if (active) setState({ load, version, data }); },
      (error) => { if (active) setState({ load, version, error: beheerFout(error, "De lijst kon niet worden geladen.") }); },
    );
    return () => { active = false; };
  }, [load, version, retry]);

  return {
    data: state?.load === load && state.version === version ? state.data : undefined,
    error: state?.load === load && state.version === version ? state.error : undefined,
    retry: () => { setState(undefined); setRetry((n) => n + 1); },
  };
}

function Paneel({ title, toolbar, children }: { title: string; toolbar?: ReactNode; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold">{title}</h2>
        {toolbar}
      </div>
      {children}
    </section>
  );
}

function AlleenLezen() {
  return <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
    <LockKeyhole className="size-3.5" aria-hidden="true" /> Alleen lezen
  </span>;
}

function Resultaten({ loaded, empty, error, retry, notice, children }: {
  loaded: boolean; empty: string | false; error?: string; retry: () => void; notice?: string; children: ReactNode;
}) {
  return (
    <>
      {notice && <p role="status" className="rounded-lg border bg-muted/40 px-3 py-2 text-sm">{notice}</p>}
      {error ? (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          {error}<Button size="sm" variant="outline" onClick={retry}>Opnieuw proberen</Button>
        </div>
      ) : !loaded ? (
        <p role="status" className="border-t pt-4 text-sm text-muted-foreground">Laden…</p>
      ) : empty ? (
        <p className="border-t pt-4 text-sm text-muted-foreground">{empty}</p>
      ) : children}
    </>
  );
}

type Edit<T> = { kind: "create" } | { kind: "edit" | "delete"; item: T };

function RijActies({ code, onEdit, onDelete, children }: {
  code: string; onEdit: () => void; onDelete: () => void; children?: ReactNode;
}) {
  return (
    <TableCell className="text-right">
      <span className="inline-flex items-center gap-1">
        {children}
        <Button variant="ghost" size="icon-sm" aria-label={`Wijzig ${code}`} onClick={onEdit}><Pencil aria-hidden="true" /></Button>
        <Button variant="ghost" size="icon-sm" aria-label={`Verwijder ${code}`} onClick={onDelete}><Trash2 aria-hidden="true" /></Button>
      </span>
    </TableCell>
  );
}

function BasisPaneel({ onKlantMutation }: { onKlantMutation: () => void }) {
  const [version, setVersion] = useState(0);
  const [edit, setEdit] = useState<Edit<BasisKorting>>();
  const [applying, setApplying] = useState<BasisKorting>();
  const [notice, setNotice] = useState("");
  const { data, error, retry } = useBeheerLijst(getBasisKortingen, version);
  const canWrite = data?.canWrite === true;

  function editDone(message: string) {
    setEdit(undefined);
    setNotice(message);
    setVersion((n) => n + 1);
  }

  return (
    <Paneel title="Basiskortingen" toolbar={canWrite ? (
      <Button onClick={() => setEdit({ kind: "create" })}><Plus aria-hidden="true" /> Basiskorting toevoegen</Button>
    ) : data && <AlleenLezen />}>
      <Resultaten loaded={!!data} empty={data?.items.length === 0 && "Geen basiskortingen gevonden."}
        error={error} retry={retry} notice={notice}>
        <Table aria-label="Basiskortingen">
          <TableHeader><TableRow>
            <TableHead>Code</TableHead><TableHead>Korting</TableHead><TableHead>Voorzetsels</TableHead>
            {canWrite && <TableHead className="text-right">Acties</TableHead>}
          </TableRow></TableHeader>
          <TableBody>
            {data?.items.map((item) => (
              <TableRow key={item.kode}>
                <TableCell className="font-medium">{item.kode}</TableCell>
                <TableCell>{percentText(item.korting)}</TableCell>
                <TableCell className="max-w-lg whitespace-normal">{item.lijnen.join(" · ") || "—"}</TableCell>
                {canWrite && <RijActies code={item.kode} onEdit={() => setEdit({ kind: "edit", item })}
                  onDelete={() => setEdit({ kind: "delete", item })}>
                  <Button variant="outline" size="sm" aria-label={`Toepassen op klant: ${item.kode}`}
                    onClick={() => setApplying(item)}>Toepassen op klant</Button>
                </RijActies>}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Resultaten>
      {canWrite && edit && (edit.kind === "delete" ? (
        <VerwijderKortingDialog type="basis" code={edit.item.kode} onClose={() => setEdit(undefined)} onDone={editDone} />
      ) : <BasisDialog item={edit.kind === "edit" ? edit.item : undefined} onClose={() => setEdit(undefined)} onDone={editDone} />)}
      {canWrite && applying && <KlantKortingDialog item={applying} onClose={() => setApplying(undefined)}
        onDone={(message) => { setApplying(undefined); setNotice(message); onKlantMutation(); }} />}
    </Paneel>
  );
}

function ActiesPaneel() {
  const [q, setQ] = useState("");
  const [alleenActief, setAlleenActief] = useState(false);
  const [filters, setFilters] = useState<{ q?: string; alleenActief?: boolean }>({});
  const [version, setVersion] = useState(0);
  const [edit, setEdit] = useState<Edit<Actie>>();
  const [notice, setNotice] = useState("");
  const load = useCallback(() => getActies(filters), [filters]);
  const { data, error, retry } = useBeheerLijst(load, version);
  const canWrite = data?.canWrite === true;

  function editDone(message: string) {
    setEdit(undefined);
    setNotice(message);
    setVersion((n) => n + 1);
  }

  return (
    <Paneel title="Actieprijzen" toolbar={canWrite ? (
      <Button onClick={() => setEdit({ kind: "create" })}><Plus aria-hidden="true" /> Actieprijs toevoegen</Button>
    ) : data && <AlleenLezen />}>
      <form className="flex flex-wrap items-end gap-3" onSubmit={(event) => {
        event.preventDefault();
        setFilters({ q: q.trim(), alleenActief });
      }}>
        <label className={`${fieldClass} w-full sm:w-72`}>Zoek actieprijzen
          <Input type="search" value={q} placeholder="Artikelnummer of omschrijving" onChange={(event) => setQ(event.target.value)} />
        </label>
        <label className="flex h-9 items-center gap-2 text-sm">
          <input type="checkbox" checked={alleenActief} onChange={(event) => setAlleenActief(event.target.checked)} /> Alleen actief
        </label>
        <Button variant="outline" type="submit">Actieprijzen zoeken</Button>
      </form>
      <Resultaten loaded={!!data} empty={data?.items.length === 0 && "Geen actieprijzen gevonden."}
        error={error} retry={retry} notice={notice}>
        <Table aria-label="Actieprijzen">
          <TableHeader><TableRow>
            <TableHead>Artikelnummer</TableHead><TableHead>Omschrijving</TableHead><TableHead>Basisprijs</TableHead>
            <TableHead>Actieprijs</TableHead><TableHead>Van</TableHead><TableHead>Tot en met</TableHead><TableHead>Status</TableHead>
            {canWrite && <TableHead className="text-right">Acties</TableHead>}
          </TableRow></TableHeader>
          <TableBody>
            {data?.items.map((item) => (
              <TableRow key={item.artnr}>
                <TableCell className="font-medium">{item.artnr}</TableCell><TableCell>{item.omschr || "—"}</TableCell>
                <TableCell>{euroText(item.basisVprijs)}</TableCell><TableCell>{euroText(item.vprijs)}</TableCell>
                <TableCell>{dateText(item.vdatum)}</TableCell><TableCell>{dateText(item.tdatum)}</TableCell>
                <TableCell><Badge variant={item.actief ? "secondary" : "outline"}>{item.actief ? "Actief" : "Niet actief"}</Badge></TableCell>
                {canWrite && <RijActies code={item.artnr} onEdit={() => setEdit({ kind: "edit", item })}
                  onDelete={() => setEdit({ kind: "delete", item })} />}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Resultaten>
      {canWrite && edit && (edit.kind === "delete" ? (
        <VerwijderKortingDialog type="actie" code={edit.item.artnr} onClose={() => setEdit(undefined)} onDone={editDone} />
      ) : <ActieDialog item={edit.kind === "edit" ? edit.item : undefined} onClose={() => setEdit(undefined)} onDone={editDone} />)}
    </Paneel>
  );
}

const legeFilters = { klnr: "", artnr: "", q: "", swGroep: "" };

function GlobaleKortingenPaneel({ version, onKlantMutation }: { version: number; onKlantMutation: () => void }) {
  const [inputs, setInputs] = useState(legeFilters);
  const [filters, setFilters] = useState(legeFilters);
  const [offset, setOffset] = useState(0);
  const [copying, setCopying] = useState(false);
  const [notice, setNotice] = useState("");
  const load = useCallback(() => getGlobaalKortingen({ ...filters, limit: pageSize, offset }), [filters, offset]);
  const { data, error, retry } = useBeheerLijst(load, version);
  const canWrite = data?.canWrite === true;

  return (
    <Paneel title="Globaal kortingsoverzicht" toolbar={canWrite ? (
      <Button onClick={() => setCopying(true)}>Kopiëren naar klant</Button>
    ) : data && <AlleenLezen />}>
      <form className="flex flex-wrap items-end gap-3" onSubmit={(event) => {
        event.preventDefault();
        setFilters({ ...inputs, klnr: inputs.klnr.trim(), artnr: inputs.artnr.trim(), q: inputs.q.trim() });
        setOffset(0);
      }}>
        <label className={fieldClass}>Klant of soort
          <Input value={inputs.klnr} onChange={(event) => setInputs({ ...inputs, klnr: event.target.value })} />
        </label>
        <label className={fieldClass}>Artikel of voorzetsel
          <Input value={inputs.artnr} onChange={(event) => setInputs({ ...inputs, artnr: event.target.value })} />
        </label>
        <label className={fieldClass}>Zoek kortingen
          <Input type="search" value={inputs.q} onChange={(event) => setInputs({ ...inputs, q: event.target.value })} />
        </label>
        <label className={fieldClass}>Groepskorting
          <select className="h-9 rounded-lg border border-input bg-card px-3 shadow-xs" value={inputs.swGroep}
            onChange={(event) => setInputs({ ...inputs, swGroep: event.target.value })}>
            <option value="">Alle</option><option value="true">Ja</option><option value="false">Nee</option>
          </select>
        </label>
        <Button variant="outline" type="submit">Kortingen zoeken</Button>
      </form>
      <Resultaten loaded={!!data} empty={data?.items.length === 0 && "Geen klantkortingen gevonden."}
        error={error} retry={retry} notice={notice}>
        <Table aria-label="Globaal kortingsoverzicht">
          <TableHeader><TableRow>
            <TableHead>Klant of soort</TableHead><TableHead>Naam</TableHead><TableHead>Artikel of voorzetsel</TableHead>
            <TableHead>Omschrijving</TableHead><TableHead>Korting</TableHead><TableHead>Groepskorting</TableHead>
          </TableRow></TableHeader>
          <TableBody>
            {data?.items.map((item) => (
              <TableRow key={JSON.stringify([item.klnr, item.artnr, item.swGroep])}>
                <TableCell className="font-medium">
                  {/^[0-9]+$/.test(item.klnr)
                    ? <Link className="text-primary underline underline-offset-4" href={`/klanten/${item.klnr}`}>{item.klnr}</Link>
                    : item.klnr}
                </TableCell>
                <TableCell>{item.klantNaam || "—"}</TableCell><TableCell>{item.artnr}</TableCell>
                <TableCell>{item.artikelOmschr || "—"}</TableCell><TableCell>{percentText(item.korting)}</TableCell>
                <TableCell>{item.swGroep ? "Ja" : "Nee"}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Resultaten>
      {data && (data.offset > 0 || data.total > data.limit) && (
        <div className="flex flex-wrap items-center justify-end gap-3 text-sm">
          <span className="text-muted-foreground">
            {data.items.length ? `${data.offset + 1}–${data.offset + data.items.length} van ` : ""}{data.total} kortingen
          </span>
          <Button variant="outline" disabled={data.offset === 0}
            onClick={() => setOffset(Math.max(0, data.offset - data.limit))}>Vorige</Button>
          <Button variant="outline" disabled={data.offset + data.limit >= data.total}
            onClick={() => setOffset(data.offset + data.limit)}>Volgende</Button>
        </div>
      )}
      {canWrite && copying && <KlantKortingDialog onClose={() => setCopying(false)}
        onDone={(message) => { setCopying(false); setNotice(message); setOffset(0); onKlantMutation(); }} />}
    </Paneel>
  );
}

export function KortingenActiesTab() {
  const [version, setVersion] = useState(0);
  function refreshKortingen() { setVersion((n) => n + 1); }
  return (
    <div className="space-y-6 divide-y [&>section+section]:pt-6">
      <BasisPaneel onKlantMutation={refreshKortingen} />
      <ActiesPaneel />
      <GlobaleKortingenPaneel version={version} onKlantMutation={refreshKortingen} />
    </div>
  );
}
