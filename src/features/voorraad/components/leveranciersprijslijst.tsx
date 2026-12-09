"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { ApiError } from "@/lib/api/http";
import {
  commitPrijslijst, getPrijslijstConfig, getPrijslijstVoorzetsels, previewPrijslijst,
  type PrijslijstConfig, type PrijslijstInvoer, type PrijslijstPreview,
  type PrijslijstRegel, type PrijslijstVelden, type PrijslijstVoorzetsel,
} from "@/lib/api/leveranciersprijslijst";
import { errorText, isUnknownWriteOutcome } from "./inventaris-gedeeld";

const actionLabel: Record<PrijslijstRegel["actie"], string> = {
  create: "Nieuw", update: "Wijziging", unchanged: "Ongewijzigd", error: "Fout",
};
const fieldLabel: Record<keyof PrijslijstVelden, string> = {
  leveranciersartikel: "Leveranciersartikel", "omschr-n": "Omschrijving (NL)", "omschr-f": "Omschrijving (FR)",
  "omschr-e": "Omschrijving (EN)", "omschr-d": "Omschrijving (DE)", vprijs: "Verkoopprijs",
  "recup-categorie": "Recupelcategorie", aprijs: "Aankoopprijs", barcode: "Barcode", verpakking: "Minimumverpakking",
  url: "URL", recupel: "Recupel", groep: "Artikelgroep", "btw-kode": "Btw-code", levnr: "Leveranciersnummer",
  munt: "Munt", stock: "Stockartikel", "vprijs-in": "Verkoopprijs incl. btw",
  "vprijs-in-recupel": "Verkoopprijs incl. btw en Recupel",
};
const pageSize = 100;
const csvSizeLimit = 2_000_000;
const pairKey = ({ levnr, voorzetsel }: PrijslijstVoorzetsel) => `${levnr}:${voorzetsel}`;

function displayValue(value: PrijslijstVelden[keyof PrijslijstVelden]) {
  if (value === undefined || value === null || value === "") return "—";
  if (typeof value === "boolean") return value ? "Ja" : "Nee";
  return typeof value === "number" ? value.toLocaleString("nl-BE", { maximumFractionDigits: 4 }) : value;
}

function FieldDiff({ row }: { row: PrijslijstRegel }) {
  const fields = Object.keys(row.na) as (keyof PrijslijstVelden)[];
  if (!fields.length) return "—";
  return <ul className="space-y-1 whitespace-normal">
    {fields.map((field) => <li key={field}>
      <span className="font-medium">{fieldLabel[field] ?? field}:</span>{" "}
      {displayValue(row.voor[field])} → {displayValue(row.na[field])}
    </li>)}
  </ul>;
}

export function Leveranciersprijslijst() {
  const [config, setConfig] = useState<PrijslijstConfig>();
  const [configError, setConfigError] = useState("");
  const [options, setOptions] = useState<PrijslijstVoorzetsel[]>([]);
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState("");
  const [nextAfter, setNextAfter] = useState("");
  const [lookupBusy, setLookupBusy] = useState(true);
  const [lookupError, setLookupError] = useState("");
  const [pair, setPair] = useState<PrijslijstVoorzetsel>();
  const [csv, setCsv] = useState("");
  const [result, setResult] = useState<PrijslijstPreview>();
  const [selection, setSelection] = useState<number[]>([]);
  const [approval, setApproval] = useState<{ input: PrijslijstInvoer; token: string }>();
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState(false);
  const [unknownOutcome, setUnknownOutcome] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const canCommit = config?.writesEnabled === true && config.canCommit && !unknownOutcome;

  useEffect(() => {
    let active = true;
    getPrijslijstConfig().then(
      (value) => { if (active) setConfig(value); },
      (cause) => { if (active) setConfigError(errorText(cause)); },
    );
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    getPrijslijstVoorzetsels({ q: query, after: cursor }).then(
      ({ items, nextAfter: next }) => {
        if (!active) return;
        setOptions((previous) => cursor ? [...previous, ...items] : items);
        setNextAfter(next);
      },
      (cause) => { if (active) setLookupError(errorText(cause)); },
    ).finally(() => { if (active) setLookupBusy(false); });
    return () => { active = false; };
  }, [query, cursor]);

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = String(new FormData(event.currentTarget).get("zoekterm")).trim();
    if (value === query && !cursor) return;
    setLookupBusy(true);
    setLookupError("");
    setOptions([]);
    setNextAfter("");
    setCursor("");
    setQuery(value);
  }

  function resetPreview() {
    setResult(undefined);
    setApproval(undefined);
    setSelection([]);
    setPage(0);
    setError("");
    setStatus("");
  }

  async function readFile(file: File) {
    if (file.size > csvSizeLimit) {
      setError("Het CSV-bestand is groter dan 2 MB.");
      return;
    }
    resetPreview();
    setCsv("");
    setBusy(true);
    try {
      const bytes = await file.arrayBuffer();
      try { setCsv(new TextDecoder("utf-8", { fatal: true }).decode(bytes)); }
      catch { setCsv(new TextDecoder("windows-1252").decode(bytes)); }
    } catch (cause) {
      setError(errorText(cause));
    } finally { setBusy(false); }
  }

  function toggleLine(line: number) {
    setApproval(undefined);
    setStatus("");
    setError("");
    setSelection((previous) => previous.includes(line)
      ? previous.filter((item) => item !== line)
      : [...previous, line].sort((a, b) => a - b));
  }

  async function preview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!pair || !csv.trim() || busy) return;
    setApproval(undefined);
    setError("");
    setStatus("");
    if (new TextEncoder().encode(csv).length > csvSizeLimit) {
      setError("De CSV-inhoud is groter dan 2 MB.");
      return;
    }
    const input: PrijslijstInvoer = { levnr: pair.levnr, voorzetsel: pair.voorzetsel, csv };
    if (canCommit && selection.length) input.regels = [...selection];
    setBusy(true);
    try {
      const response = await previewPrijslijst(input);
      const byLine = [...response.items].sort((a, b) => a.regel - b.regel);
      setResult({ ...response, items: byLine });
      setPage(0);
      setSelection((previous) => previous.filter((line) => byLine.some(
        (row) => row.regel === line && (row.actie === "create" || row.actie === "update"),
      )));
      const selectedRows = byLine.filter((row) => row.geselecteerd);
      if (input.regels && response.kanBevestigen
        && input.regels.length === response.geselecteerd && input.regels.length === selectedRows.length
        && selectedRows.every((row, index) => row.regel === input.regels?.[index]
          && (row.actie === "create" || row.actie === "update"))) {
        setApproval({ input, token: response.previewToken });
      }
    } catch (cause) {
      setResult(undefined);
      setPage(0);
      setError(errorText(cause));
    } finally { setBusy(false); }
  }

  async function confirm() {
    if (!canCommit || !approval || busy) return;
    setApproval(undefined);
    setBusy(true);
    setError("");
    try {
      const { verwerkt } = await commitPrijslijst({ ...approval.input, previewToken: approval.token });
      resetPreview();
      setStatus(`Import verwerkt: ${verwerkt} gewijzigd(e) artikel(en).`);
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 409) {
        setError("De prijslijst of artikelgegevens zijn gewijzigd of in gebruik. Maak een nieuwe preview voordat u bevestigt.");
      } else if (isUnknownWriteOutcome(cause)) {
        setUnknownOutcome(true);
        setError("Uitkomst onbekend. Controleer de actuele artikelgegevens voordat u opnieuw importeert.");
      } else {
        if (cause instanceof ApiError && cause.status === 403) {
          setConfig((current) => current && { ...current, canCommit: false });
        }
        setError(errorText(cause));
      }
    } finally { setBusy(false); }
  }

  const displayedOptions = pair && !options.some((item) => pairKey(item) === pairKey(pair)) ? [pair, ...options] : options;

  return <>
    <nav aria-label="Voorraadacties" className="mb-5">
      <Link href="/voorraad" className={buttonVariants({ variant: "outline" })}>Voorraadlijst</Link>
    </nav>
    <PageHeader section="Voorraad" title="Leveranciersprijslijst importeren" />
    {configError && <p role="alert" className="mb-4 text-destructive">Importconfiguratie niet beschikbaar: {configError}</p>}
    {config?.writesEnabled === false && <p role="status" className="mb-4 rounded-lg border border-border bg-muted p-3">
      Schrijven staat uit. U kunt de prijslijst alleen controleren in de preview.
    </p>}
    {config?.writesEnabled && !config.canCommit && <p role="status" className="mb-4 rounded-lg border border-border bg-muted p-3">
      U kunt een preview maken, maar hebt geen rechten om de import te bevestigen.
    </p>}
    {unknownOutcome && <p role="status" className="mb-4 rounded-lg border border-border bg-muted p-3">
      Bevestigen blijft geblokkeerd in dit scherm. Controleer eerst de uitkomst voordat u het scherm opnieuw opent.
    </p>}

    <div className="space-y-4 rounded-xl border border-border bg-card p-4">
      <form onSubmit={search} className="flex flex-wrap items-end gap-2">
        <label>Zoek leverancier of prefix <Input name="zoekterm" maxLength={100} /></label>
        <Button variant="outline" type="submit" disabled={busy}>Zoeken</Button>
      </form>
      {lookupError && <p role="alert" className="text-destructive">{lookupError}</p>}
      <form onSubmit={preview}>
        <fieldset disabled={busy} className="space-y-4">
          <div className="flex flex-wrap items-end gap-2">
            <label>Leverancier en prefix
              <select value={pair ? pairKey(pair) : ""} className="block h-9 max-w-full rounded-md border border-input bg-background px-2"
                onChange={(event) => {
                  setPair(displayedOptions.find((item) => pairKey(item) === event.target.value));
                  resetPreview();
                }}>
                <option value="">{lookupBusy && !displayedOptions.length ? "Leveranciers laden…" : "Kies een leverancier en prefix"}</option>
                {displayedOptions.map((item) => <option key={pairKey(item)} value={pairKey(item)}>
                  {item.naam || item.levnr} · {item.voorzetsel}{item.omschrijving ? ` — ${item.omschrijving}` : ""}
                </option>)}
              </select>
            </label>
            {nextAfter && <Button type="button" variant="outline" disabled={lookupBusy} onClick={() => {
              setLookupBusy(true);
              setLookupError("");
              setCursor(nextAfter);
            }}>Meer prefixes</Button>}
          </div>
          {!lookupBusy && !lookupError && !options.length && <p className="text-sm text-muted-foreground">Geen leveranciersprefixen gevonden.</p>}
          <label className="block max-w-sm">CSV-bestand
            <Input type="file" accept=".csv,.txt,text/csv,text/plain" onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void readFile(file);
            }} />
          </label>
          <label className="block">CSV-inhoud
            <Textarea rows={4} value={csv} onChange={(event) => {
              resetPreview();
              setCsv(event.target.value);
            }} />
          </label>
          <p className="text-sm text-muted-foreground">Gebruik het V12-sjabloon zonder koprij. Lege kolommen aan het einde mogen ontbreken.</p>
          <Button type="submit" disabled={!pair || !csv.trim() || busy}>
            {canCommit && selection.length > 0 ? "Selectie controleren" : "Prijslijst controleren"}
          </Button>
        </fieldset>
      </form>
      {error && <p role="alert" className="text-destructive">{error}</p>}
      {status && <p role="status">{status}</p>}
    </div>

    {result && <section className="mt-5 space-y-3" aria-label="Importpreview">
      <h2 className="text-lg font-semibold">Importpreview</h2>
      <p>{result.items.length} regels · {result.fouten} fouten</p>
      {result.fouten > 0 && <p>Los de fouten in het bestand op voordat u de import bevestigt.</p>}
      {canCommit && <p>{selection.length} van maximaal {result.maxCommitRegels} regels geselecteerd.
        Kies de te importeren regels en controleer daarna de selectie.</p>}
      <Table aria-label="Wijzigingen in de prijslijst">
        <TableHeader><TableRow>
          {canCommit && <TableHead scope="col">Selectie</TableHead>}
          <TableHead scope="col">Regel</TableHead><TableHead scope="col">Artikelnummer</TableHead>
          <TableHead scope="col">Actie</TableHead><TableHead scope="col">Veldverschillen</TableHead>
          <TableHead scope="col">Validatie</TableHead>
        </TableRow></TableHeader>
        <TableBody>{result.items.slice(page * pageSize, (page + 1) * pageSize).map((row) => {
          const checked = selection.includes(row.regel);
          const selectable = row.actie === "create" || row.actie === "update";
          return <TableRow key={row.regel}>
            {canCommit && <TableCell><input type="checkbox" aria-label={`Selecteer regel ${row.regel}`}
              checked={checked} disabled={busy || !selectable || (!checked && selection.length >= result.maxCommitRegels)}
              onChange={() => toggleLine(row.regel)} /></TableCell>}
            <TableCell>{row.regel}</TableCell>
            <TableCell className="font-medium">{row.artnr || "—"}</TableCell>
            <TableCell>{actionLabel[row.actie]}</TableCell>
            <TableCell><FieldDiff row={row} /></TableCell>
            <TableCell className="whitespace-normal">{row.fout || "—"}</TableCell>
          </TableRow>;
        })}</TableBody>
      </Table>
      {result.items.length > pageSize && <nav aria-label="Previewpagina's" className="flex items-center gap-2">
        <Button variant="outline" disabled={page === 0} onClick={() => setPage(page - 1)}>Vorige</Button>
        <span>Pagina {page + 1} van {Math.ceil(result.items.length / pageSize)}</span>
        <Button variant="outline" disabled={(page + 1) * pageSize >= result.items.length} onClick={() => setPage(page + 1)}>Volgende</Button>
      </nav>}
      {canCommit && approval && <div className="space-y-2 rounded-lg border border-border bg-card p-4">
        <p>U staat op het punt {result.wijzigingen} artikel(en) te importeren voor {pair?.naam || pair?.levnr} · {pair?.voorzetsel}.</p>
        <Button disabled={busy} onClick={confirm}>Import bevestigen</Button>
      </div>}
    </section>}
  </>;
}
