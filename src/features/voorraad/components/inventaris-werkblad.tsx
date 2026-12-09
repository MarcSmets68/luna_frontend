"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  getInventarisLijst, getVergelijking, hertel, previewTelling, registreerTelling, verwerkTelling,
  type InventarisConfig, type LijstArtikel, type Telpreview, type Telregel, type Vergelijking,
} from "@/lib/api/inventaris";
import { leesAantal, leesScannerbestand, voorraadwaarden } from "../lib/inventaris";
import { artikelHref, errorText, InventarisLinks, isUnknownWriteOutcome, stockNumber, useInventarisConfig, writeError, WriteNotice } from "./inventaris-gedeeld";

const panel = "space-y-4 rounded-xl border border-border bg-card p-4";
const selectStyle = "h-9 rounded-md border border-input bg-background px-2";

function Telling({ defaultArtnr = "", config }: { defaultArtnr?: string; config?: InventarisConfig }) {
  const [teller, setTeller] = useState("");
  const [regels, setRegels] = useState<Telregel[]>([]);
  const [preview, setPreview] = useState<Telpreview>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [uploaded, setUploaded] = useState<string>();
  const [confirmedUpload, setConfirmedUpload] = useState(new Set<string>());
  const [unknownOutcome, setUnknownOutcome] = useState(false);
  const canWrite = config?.writesEnabled && config.canTellen;

  function invalidate() {
    setPreview(undefined);
    setError("");
    setStatus("");
  }

  function addRule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    invalidate();
    const form = event.currentTarget;
    const data = new FormData(form);
    try {
      const key = String(data.get("code")).trim();
      if (!key || regels.length >= 500) throw new Error("Geef een scan of artikelnummer op (maximaal 500 telregels).");
      const aantal = leesAantal(String(data.get("aantal")));
      setRegels([...regels, data.get("bron") === "scan" ? { scan: key, aantal } : { artnr: key, aantal }]);
      form.reset();
    } catch (cause) { setError(errorText(cause)); }
  }

  async function upload(file: File) {
    invalidate();
    setBusy(true);
    try {
      if (file.size > 100_000) throw new Error("Scannerbestand is te groot.");
      const rows = leesScannerbestand(await file.text());
      const fingerprint = JSON.stringify(rows);
      if (confirmedUpload.has(fingerprint)) throw new Error("Dit scannerbestand werd hier al bevestigd of verzonden. Controleer de telling.");
      if (uploaded) throw new Error("Er staat al een scannerbestand in deze telling. Wis de invoer voordat u een ander bestand toevoegt.");
      if (regels.length + rows.length > 500) throw new Error("Maximaal 500 telregels per preview.");
      setUploaded(fingerprint);
      setRegels([...regels, ...rows]);
    } catch (cause) { setError(errorText(cause)); }
    finally { setBusy(false); }
  }

  async function check() {
    if (unknownOutcome) return;
    invalidate();
    setBusy(true);
    try { setPreview(await previewTelling(teller.trim(), regels)); }
    catch (cause) { setError(errorText(cause)); }
    finally { setBusy(false); }
  }

  async function save() {
    if (unknownOutcome || !preview || !canWrite || preview.fouten.length || !preview.items.length || preview.items.length > 50) return;
    const items = preview.items.map(({ artnr, aantal, version }) => ({ artnr, aantal, version }));
    invalidate();
    setBusy(true);
    try {
      const result = await registreerTelling(teller.trim(), items);
      if (uploaded) setConfirmedUpload(new Set([...confirmedUpload, uploaded]));
      setRegels([]);
      setUploaded(undefined);
      setStatus(`Telling opgeslagen voor ${result.opgeslagen} artikel(en).`);
    } catch (cause) {
      if (isUnknownWriteOutcome(cause)) {
        if (uploaded) setConfirmedUpload(new Set([...confirmedUpload, uploaded]));
        setUnknownOutcome(true);
      } else setError(writeError(cause));
    } finally { setBusy(false); }
  }

  return <section className={panel} aria-label="Tellen">
    <h2 className="text-lg font-semibold">Telling registreren</h2>
    <p>Een telregel wordt toegevoegd aan de staging van de teller. Een handmatig getelde nul telt mee; een ontbrekende regel niet.</p>
    <label className="block max-w-64">Tellerlabel <Input value={teller} disabled={busy || unknownOutcome} maxLength={5} onChange={(event) => {
      setTeller(event.target.value); invalidate();
    }} /></label>
    <form onSubmit={addRule} className="flex flex-wrap items-end gap-3">
      <label>Bron <select name="bron" className={`block ${selectStyle}`}><option value="hand">Handmatig</option><option value="scan">Scan</option></select></label>
      <label>Artikelnummer of scan <Input name="code" defaultValue={defaultArtnr} maxLength={100} required /></label>
      <label>Aantal <Input name="aantal" inputMode="decimal" defaultValue="1" required /></label>
      <Button type="submit" disabled={busy || unknownOutcome}>Regel toevoegen</Button>
    </form>
    <label className="block max-w-sm">Scannerbestand (scan;aantal) <Input type="file" accept=".txt,.csv" disabled={busy || unknownOutcome} onChange={(event) => {
      const file = event.target.files?.[0];
      event.target.value = "";
      if (file) void upload(file);
    }} /></label>
    {regels.length > 0 && <>
      <ul className="max-h-40 overflow-auto text-sm">
        {regels.map((row, index) => <li key={index} className="flex items-center gap-2">
          {"artnr" in row ? row.artnr : `Scan: ${row.scan}`} · {stockNumber(row.aantal)}
          <Button size="sm" variant="ghost" disabled={busy || unknownOutcome} aria-label={`Verwijder regel ${index + 1}`} onClick={() => {
            setRegels(regels.filter((_, i) => i !== index)); invalidate();
          }}>Verwijder</Button>
        </li>)}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Button disabled={busy || unknownOutcome || !teller.trim()} onClick={check}>Telling controleren</Button>
        {unknownOutcome && <Button variant="outline" disabled={busy} onClick={() => setUnknownOutcome(false)}>
          Gecontroleerd: niet geboekt, opnieuw voorvertonen
        </Button>}
        <Button variant="outline" disabled={busy} onClick={() => { setRegels([]); setUploaded(undefined); setUnknownOutcome(false); invalidate(); }}>Invoer wissen</Button>
      </div>
    </>}
    {preview && <>
      <Table><TableHeader><TableRow><TableHead>Artikel</TableHead><TableHead>Toevoegen</TableHead><TableHead>Vorige telling</TableHead><TableHead>Nieuwe telling</TableHead></TableRow></TableHeader>
        <TableBody>{preview.items.map((item) => <TableRow key={item.artnr}>
          <TableCell><Link className="text-primary underline" href={artikelHref(item.artnr)}>{item.artnr}</Link> {item.omschrijving}</TableCell>
          <TableCell>{stockNumber(item.aantal)}</TableCell><TableCell>{stockNumber(item.huidig)}</TableCell><TableCell>{stockNumber(item.nieuw)}</TableCell>
        </TableRow>)}</TableBody>
      </Table>
      {preview.fouten.length > 0 && <ul role="alert" className="text-destructive">
        {preview.fouten.map((fout) => <li key={fout.regel}>Regel {fout.regel}: {fout.message}</li>)}
      </ul>}
      {preview.items.length > 50 && <p role="alert">Verdeel de invoer in groepen van maximaal 50 verschillende artikelen.</p>}
      <Button disabled={!canWrite || busy || !preview.items.length || !!preview.fouten.length || preview.items.length > 50} onClick={save}>Telling bevestigen</Button>
    </>}
    {unknownOutcome && <p role="alert" className="text-destructive">Uitkomst onbekend. Controleer in de vergelijking of deze telling is geboekt. Geef de invoer alleen vrij als de telling niet is geboekt.</p>}
    {status && <p role="status">{status}</p>}{error && <p role="alert" className="text-destructive">{error}</p>}
  </section>;
}

type View = "vergelijking" | "lijst";
type Filters = { groep: string; prefix: string; aantalPerc: string; waardePerc: string; mode: "stock" | "winkel" };
type ListResult =
  | { view: "vergelijking"; items: Vergelijking[]; nextAfter: string }
  | { view: "lijst"; items: LijstArtikel[]; nextAfter: string };
type Pending = { row: Vergelijking; action: "hertellen" | "verwerken" };

function InventarisLijsten({ config, defaultArtnr = "", view }: { config?: InventarisConfig; defaultArtnr?: string; view: View }) {
  const [filters, setFilters] = useState<Filters>();
  const [result, setResult] = useState<ListResult>();
  const [pending, setPending] = useState<Pending>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");

  async function load(criteria: Filters, after?: string) {
    setBusy(true);
    setError("");
    setPending(undefined);
    try {
      if (view === "vergelijking") {
        const page = await getVergelijking({ ...criteria, after });
        setResult({ view, ...page });
      } else {
        const page = await getInventarisLijst({ ...criteria, after });
        setResult((prior) => ({ view, ...page, items: after && prior?.view === view ? [...prior.items, ...page.items] : page.items }));
      }
      setFilters(criteria);
    } catch (cause) { setResult(undefined); setError(errorText(cause)); }
    finally { setBusy(false); }
  }

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setStatus("");
    void load({
      groep: String(data.get("groep") ?? "").trim(),
      prefix: String(data.get("prefix") ?? "").trim(),
      aantalPerc: String(data.get("aantalPerc") ?? "").trim().replace(",", "."),
      waardePerc: String(data.get("waardePerc") ?? "").trim().replace(",", "."),
      mode: data.get("mode") === "winkel" ? "winkel" : "stock",
    });
  }

  async function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!pending || !filters || !config?.writesEnabled) return;
    const { row: { artnr, version }, action } = pending;
    if (action === "hertellen" ? !config.canHertellen : !config.canVerwerken) return;
    const data = new FormData(event.currentTarget);
    let aantal = 0;
    if (action === "hertellen") {
      try { aantal = leesAantal(String(data.get("aantal"))); }
      catch (cause) { setError(errorText(cause)); return; }
    }
    setPending(undefined);
    setResult(undefined);
    setBusy(true);
    setError("");
    setStatus("");
    try {
      if (action === "hertellen") {
        await hertel({ artnr, version, aantal });
        setStatus(`Hertelling opgeslagen voor ${artnr}. Voorraad is niet gewijzigd.`);
      } else {
        const { delta } = await verwerkTelling({ artnr, version });
        setStatus(delta === 0 ? `${artnr}: geen voorraadverschil; geen I-boeking.` : `${artnr}: I-boeking (${stockNumber(delta)}). Staging blijft staan.`);
      }
      await load(filters);
    } catch (cause) { setError(writeError(cause)); }
    finally { setBusy(false); }
  }

  return <section className={panel} aria-label={view === "lijst" ? "Inventarislijst" : "Vergelijking"}>
    <h2 className="text-lg font-semibold">{view === "lijst" ? "Inventarislijst" : "Vergelijken en hertellen"}</h2>
    <p>{view === "lijst" ? "Levende voorraad, niet de telling. Actuele aankoopprijs per artikelmunt; geen wettelijke waardering." : "Verschil = vrije boekvoorraad min telling. Beide procentdrempels gelden samen; een nulbasis blijft zichtbaar ter controle."}</p>
    <form onSubmit={search} className="flex flex-wrap items-end gap-3 print:hidden">
      <label>Artikelprefix <Input name="prefix" maxLength={100} defaultValue={defaultArtnr} /></label>
      <label>Groep <Input name="groep" maxLength={100} /></label>
      {view === "vergelijking" ? <>
        <label>Aantal (%) <Input name="aantalPerc" inputMode="decimal" defaultValue="0" /></label>
        <label>Waarde (%) <Input name="waardePerc" inputMode="decimal" defaultValue="0" /></label>
      </> : <label>Voorraadtype <select name="mode" className={`block ${selectStyle}`}><option value="stock">Totale voorraad</option><option value="winkel">Winkel</option></select></label>}
      <Button type="submit" disabled={busy}>Laden</Button>
    </form>
    {result?.view === "vergelijking" && result.items.length > 0 && <Table>
      <TableHeader><TableRow>{["Artikel", "Vrij", "Telling en tellers", "Verschil", "Aantal % / waarde %", "Acties"].map((name) => <TableHead key={name}>{name}</TableHead>)}</TableRow></TableHeader>
      <TableBody>{result.items.map((row) => <TableRow key={row.artnr}>
        <TableCell><Link className="text-primary underline" href={artikelHref(row.artnr)}>{row.artnr}</Link><div>{row.omschrijving}</div></TableCell>
        <TableCell>{stockNumber(row.vrij)}</TableCell>
        <TableCell>{stockNumber(row.geteld)}<ul>{row.tellers.map((t) => <li key={t.teller}>{t.teller || "Hertelling"}: {stockNumber(t.aantal)}</li>)}</ul></TableCell>
        <TableCell>{stockNumber(row.verschil)}</TableCell>
        <TableCell>{stockNumber(row.aantalPerc)} / {stockNumber(row.waardePerc)}{row.review && <div>Controleer nulbasis</div>}</TableCell>
        <TableCell><div className="flex flex-wrap gap-2 print:hidden">
          <Button size="sm" variant="outline" disabled={busy || !config?.writesEnabled || !config.canHertellen} onClick={() => setPending({ row, action: "hertellen" })}>Hertellen</Button>
          <Button size="sm" variant="outline" disabled={busy || row.geteld === null || row.geteld < 0 || !config?.writesEnabled || !config.canVerwerken} onClick={() => setPending({ row, action: "verwerken" })}>Verwerken</Button>
        </div></TableCell>
      </TableRow>)}</TableBody>
    </Table>}
    {result?.view === "vergelijking" && result.items.length > 0 &&
      <Button variant="outline" className="print:hidden" onClick={() => window.print()}>Vergelijking afdrukken</Button>}
    {pending && <form key={pending.row.artnr} onSubmit={confirm} className={`${panel} print:hidden`} aria-label="Bevestiging">
      <p><strong>{pending.row.artnr}</strong> · vrij {stockNumber(pending.row.vrij)} · gereserveerd {stockNumber(pending.row.gereserveerd)} · telling {stockNumber(pending.row.geteld)}</p>
      {pending.action === "hertellen"
        ? <label>Nieuw geteld aantal <Input name="aantal" defaultValue={pending.row.geteld ?? ""} inputMode="decimal" required /></label>
        : <p>De vrije voorraad wordt gelijk aan de telling. Reserveringen blijven ongemoeid. Stop gelijktijdige V12-telling voor dit artikel.</p>}
      {pending.action === "verwerken" && (pending.row.gereserveerd ?? 0) > 0 && <p>Controleer de bestaande reserveringen: deze boeking reconcilieert geen open orderregels.</p>}
      <div className="flex gap-2">
        <Button type="submit" disabled={busy}>{pending.action === "hertellen" ? "Hertelling bevestigen" : "Voorraadboeking bevestigen"}</Button>
        <Button type="button" variant="outline" onClick={() => setPending(undefined)}>Annuleren</Button>
      </div>
    </form>}
    {result?.view === "lijst" && result.items.length > 0 && <>
      <Table><TableHeader><TableRow>{["Artikel", "Groep", "Locatie", "Aantal", "Aankoopprijs", "Waarde", "Munt"].map((name) => <TableHead key={name}>{name}</TableHead>)}</TableRow></TableHeader>
        <TableBody>{result.items.map((row) => <TableRow key={row.artnr}>
          <TableCell><Link className="text-primary underline" href={artikelHref(row.artnr)}>{row.artnr}</Link> {row.omschrijving}</TableCell>
          <TableCell>{row.groep}</TableCell><TableCell>{row.magazijn}</TableCell><TableCell>{stockNumber(row.lijstAantal)}</TableCell>
          <TableCell>{stockNumber(row.oud ? null : row.aprijs)}</TableCell><TableCell>{stockNumber(row.lijstWaarde)}</TableCell><TableCell>{row.munt}</TableCell>
        </TableRow>)}</TableBody>
      </Table>
      <p>Waarde van geladen regels: {voorraadwaarden(result.items).map(([munt, waarde]) => `${stockNumber(waarde)} ${munt || "(geen munt)"}`).join(" · ") || "—"}</p>
      <Button variant="outline" className="print:hidden" onClick={() => window.print()}>Geladen lijst afdrukken</Button>
    </>}
    {result?.items.length === 0 && <p>Geen artikelen voor deze selectie.</p>}
    {result?.nextAfter && filters && <Button variant="outline" className="print:hidden" disabled={busy} onClick={() => void load(filters, result.nextAfter)}>
      {view === "lijst" ? "Meer laden" : "Volgende pagina"}
    </Button>}
    {status && <p role="status">{status}</p>}{error && <p role="alert" className="text-destructive">{error}</p>}
  </section>;
}

export function InventarisWerkblad({ defaultArtnr }: { defaultArtnr?: string }) {
  const [view, setView] = useState<"tellen" | View>("tellen");
  const { config, configError } = useInventarisConfig();
  return <>
    <InventarisLinks current="inventaris" />
    <PageHeader section="Voorraad" title="Inventaris" />
    <WriteNotice config={config} error={configError} />
    <nav aria-label="Inventarisweergaven" className="mb-4 flex flex-wrap gap-2 print:hidden">
      {([["tellen", "Tellen"], ["vergelijking", "Vergelijken / hertellen"], ["lijst", "Inventarislijst"]] as const).map(([key, label]) =>
        <Button key={key} variant={view === key ? "default" : "outline"} aria-pressed={view === key} onClick={() => setView(key)}>{label}</Button>)}
    </nav>
    <div hidden={view !== "tellen"}><Telling config={config} defaultArtnr={defaultArtnr} /></div>
    {view !== "tellen" && <InventarisLijsten key={view} config={config} defaultArtnr={defaultArtnr} view={view} />}
  </>;
}
