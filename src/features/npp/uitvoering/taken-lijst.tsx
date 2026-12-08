"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, RefreshCw, ScanLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getTaken, taakHref, taakModes, type Taak, type TaakMode } from "@/lib/api/npp-uitvoering";

function scanMatches(scan: string, items: Taak[]) {
  const match = /^(?:BON\s*)?(\d+(?:,\d{4})?)(?:\s*[/-]\s*(\d+))?(?:\s*[/-]\s*(\d+))?$/i.exec(scan.trim());
  if (!match) return [];
  const [, bon, groep, lijn] = match;
  return items.filter((item) =>
    item.bonnr === Number(bon.replace(",", "")) &&
    (groep === undefined || item.groepnr === Number(groep)) &&
    (lijn === undefined || item.lijnnr === Number(lijn)),
  );
}

export function TakenLijst({ mode }: { mode: TaakMode }) {
  const router = useRouter();
  const [load, setLoad] = useState(0);
  const [result, setResult] = useState<Awaited<ReturnType<typeof getTaken>>>();
  const [error, setError] = useState("");
  const [scan, setScan] = useState("");
  const [scanError, setScanError] = useState("");
  const [selection, setSelection] = useState<Taak[]>();
  const loading = !result && !error;

  useEffect(() => {
    let current = true;
    getTaken(mode)
      .then((data) => { if (current) setResult(data); })
      .catch((err: unknown) => {
        if (current) setError(err instanceof Error ? err.message : "Werklijst ophalen is mislukt.");
      });
    return () => { current = false; };
  }, [load, mode]);

  function reload() {
    setResult(undefined);
    setError("");
    setScanError("");
    setSelection(undefined);
    setLoad((value) => value + 1);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setScanError("");
    if (!result) return;
    const matches = scanMatches(scan, result.items);
    setScan("");
    if (matches.length === 1) {
      router.push(taakHref(matches[0]));
      return;
    }
    setSelection(matches.length ? matches : undefined);
    if (!matches.length) setScanError("Geen passende taak op deze werklijst. Controleer de bon en groep.");
  }

  const items = selection ?? result?.items;
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 p-6 sm:p-8">
      <Link href="/npp" className="inline-flex min-h-11 w-fit items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> NPP-menu
      </Link>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-heading text-xl font-semibold">{taakModes[mode]}</h1>
          <p className="text-sm text-muted-foreground">Scan een bon of selecteer de juiste groep op de werklijst.</p>
        </div>
        <Button type="button" variant="outline" onClick={reload} disabled={loading}>
          <RefreshCw aria-hidden /> Vernieuwen
        </Button>
      </header>
      <form onSubmit={submit} className="flex flex-col gap-2 rounded-xl border bg-card p-4">
        <label htmlFor="taak-scan" className="flex items-center gap-2 text-sm font-medium">
          <ScanLine className="size-4" aria-hidden /> Bon of bon/groep
        </label>
        <div className="flex gap-2">
          <Input id="taak-scan" className="min-h-11" value={scan} placeholder="Bijv. 12345/2"
            onChange={(event) => {
              setScan(event.target.value);
              setScanError("");
              setSelection(undefined);
            }} />
          <Button className="min-h-11" type="submit" disabled={!result || !scan.trim()}>Open taak</Button>
        </div>
        {scanError && <p role="alert" className="text-sm text-destructive">{scanError}</p>}
      </form>
      {loading && <p role="status" className="text-sm text-muted-foreground">Werklijst wordt geladen…</p>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {result && !result.writesEnabled && <p className="text-sm text-muted-foreground">Alleen lezen — uitvoeringsacties zijn uitgeschakeld.</p>}
      {selection && <p role="status" className="text-sm text-muted-foreground">Meerdere taken gevonden. Kies de juiste groep en regel.</p>}
      {items?.length === 0 && <p className="rounded-xl border bg-card p-6 text-sm text-muted-foreground">Geen taken op deze werklijst.</p>}
      {items && items.length > 0 && (
        <ul className="divide-y rounded-xl border bg-card">
          {items.map((taak) => (
            <li key={taakHref(taak)}>
              <Link href={taakHref(taak)} className="flex min-h-16 flex-wrap items-center justify-between gap-2 px-4 py-3 hover:bg-accent">
                <span className="flex flex-col">
                  <span className="font-medium">Bon {taak.bonnr} · Groep {taak.groepnr} · Regel {taak.lijnnr}</span>
                  <span className="text-sm text-muted-foreground">{taak.klant} · {taak.omschrijving || taak.artnr}</span>
                </span>
                <span className="text-sm text-muted-foreground">{taak.levDatum ?? "Geen leverdatum"}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
