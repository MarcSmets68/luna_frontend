"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  createHerstelRapport, getHerstelBonnen, getHerstelRapporten, getHerstelStatussen,
  type HerstelConfig, type HerstelPage, type HerstelRapportVelden,
} from "@/lib/api/herstel";
import { formatDatum } from "@/lib/format";
import { withOverviewContext } from "@/lib/overview-navigation";
import { HerstelRapportForm } from "./herstel-rapport-form";
import {
  HerstelWriteNotice, herstelSelectClass, herstelWriteError, unknownHerstelWrite,
  useHerstelConfig, useHerstelResource,
} from "./herstel-gedeeld";

const defaultStempel = "ALLES BEHALVE HERSTELD";
const cell = "px-3 py-2";
const link = "text-primary underline underline-offset-2";
const getFilters = (event: FormEvent<HTMLFormElement>) => {
  event.preventDefault();
  return new FormData(event.currentTarget);
};
const textValue = (data: FormData, name: string) => String(data.get(name) ?? "").trim();

function Pager({ page, onPage }: { page: HerstelPage<unknown>; onPage: (offset: number) => void }) {
  return (
    <nav aria-label="Paginering" className="mt-3 flex gap-2">
      <Button size="sm" variant="outline" disabled={page.offset === 0} onClick={() => onPage(Math.max(0, page.offset - page.limit))}>Vorige</Button>
      <Button size="sm" variant="outline" disabled={!page.hasMore} onClick={() => onPage(page.offset + page.limit)}>Volgende</Button>
    </nav>
  );
}

function Werkbonnen() {
  const [filters, setFilters] = useState({ stempel: defaultStempel, locatie: "", technieker: "", q: "", offset: 0 });
  const status = useHerstelResource(getHerstelStatussen);
  const result = useHerstelResource(useCallback(() => getHerstelBonnen(filters), [filters]));
  const page = result?.data;
  function search(event: FormEvent<HTMLFormElement>) {
    const data = getFilters(event);
    setFilters({ stempel: textValue(data, "stempel"), locatie: textValue(data, "locatie"),
      technieker: textValue(data, "technieker"), q: textValue(data, "q"), offset: 0 });
  }
  return (
    <div className="space-y-4">
      <form onSubmit={search} className="flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-sm">Status
          <select name="stempel" className={herstelSelectClass} defaultValue={defaultStempel}>
            <option value={defaultStempel}>Alles behalve hersteld</option>
            <option value="ALLES">Alle statussen</option>
            {[...new Set(status?.data?.items.map(row => row.stempel).filter(Boolean) ??
              ["ONTVANGST", "DIAGNOSE", "OND.BESTELD", "IN HERSTELLING", "HERSTELD"])].map(stempel =>
              <option key={stempel}>{stempel}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm">Locatie<Input name="locatie" /></label>
        <label className="grid gap-1 text-sm">Technieker<Input name="technieker" /></label>
        <label className="grid gap-1 text-sm">Zoekterm<Input name="q" placeholder="Bon, klant of artikel" /></label>
        <Button type="submit">Zoeken</Button>
      </form>
      {status?.error && <p role="alert" className="text-sm text-destructive">Stamstatussen niet beschikbaar: {status.error}</p>}
      {!result && <p role="status">Herstellingsbonnen laden…</p>}
      {result?.error && <p role="alert" className="text-destructive">{result.error}</p>}
      {page && (page.items.length === 0 ? <p>Geen herstellingsbonnen gevonden.</p> : (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted"><tr>
              {["Bon", "Klant", "Artikel", "Stempel", "Locatie", "Technieker", "Statusdatum", "Documenten"].map(label => <th scope="col" key={label} className={cell}>{label}</th>)}
            </tr></thead>
            <tbody>
              {page.items.map(bon => (
                <tr key={bon.bonnr} className="border-t">
                  <td className={cell}><Link className={link} href={withOverviewContext("/orders/" + bon.bonnr + "?tab=herstel", "/herstel", "/orders/alle")}>Bon {bon.bonnr}</Link></td>
                  <td className={cell}>{bon.klnr > 0 ? <Link className={link} href={"/klanten/" + bon.klnr}>{bon.klantNaam || "Klant " + bon.klnr}</Link> : bon.klantNaam || "—"}</td>
                  <td className={cell}>{[bon.artnr, bon.omschr].filter(Boolean).join(" · ") || "—"}</td>
                  <td className={cell}>{bon.stempel || "Onbekend"}</td>
                  <td className={cell}>{bon.locatie || "—"}</td>
                  <td className={cell}>{bon.technieker || "—"}</td>
                  <td className={cell}>{formatDatum(bon.datum)}</td>
                  <td className={cell}><div className="flex flex-wrap gap-2">
                    {bon.facnr > 0 && <Link className={link} href={"/facturatie/" + bon.facnr}>Factuur {bon.facnr}</Link>}
                    {bon.ordnr > 0 && <Link className={link} href={"/bestellingen/" + bon.ordnr}>Bestelling {bon.ordnr}</Link>}
                  </div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
      {page && <Pager page={page} onPage={offset => setFilters(prev => ({ ...prev, offset }))} />}
    </div>
  );
}

function Rapporten({ config }: { config?: HerstelConfig }) {
  const router = useRouter();
  const [filters, setFilters] = useState({ stempel: "", q: "", offset: 0 });
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [error, setError] = useState("");
  const result = useHerstelResource(useCallback(() => getHerstelRapporten(filters), [filters]));
  const page = result?.data;
  const canWrite = Boolean(config?.writesEnabled && config.capabilities.herstelRapportWrite && !uncertain);

  function search(event: FormEvent<HTMLFormElement>) {
    const data = getFilters(event);
    setFilters({ stempel: textValue(data, "stempel"), q: textValue(data, "q"), offset: 0 });
  }
  async function create(body: Partial<HerstelRapportVelden> & { naam: string }) {
    if (!canWrite || busy) return;
    setBusy(true);
    setError("");
    try {
      const rapport = await createHerstelRapport(body);
      router.push("/herstel/rapporten/" + rapport.rapnr);
    } catch (error) {
      setUncertain(unknownHerstelWrite(error));
      setError(herstelWriteError(error));
      setBusy(false);
    }
  }
  return (
    <div className="space-y-4">
      {config?.writesEnabled && !config.capabilities.herstelRapportWrite && <HerstelWriteNotice config={config} error="" capability="herstelRapportWrite" />}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <form onSubmit={search} className="flex flex-wrap items-end gap-3">
          <label className="grid gap-1 text-sm">Stempel
            <select name="stempel" className={herstelSelectClass}>
              <option value="">Alle stempels</option>
              <option value="O">O — Open</option><option value="V">V — Vrijgegeven</option><option value="D">D — Gesloten</option>
            </select>
          </label>
          <label className="grid gap-1 text-sm">Zoekterm<Input name="q" placeholder="Rapport, klant of artikel" /></label>
          <Button type="submit">Zoeken</Button>
        </form>
        <Button disabled={!canWrite || creating} onClick={() => { setCreating(true); setError(""); }}>Nieuw rapport</Button>
      </div>
      {creating && <HerstelRapportForm busy={busy} disabled={!canWrite}
        stockAllowed={config?.capabilities.herstelRapportStockWrite === true} onSave={create} onCancel={() => setCreating(false)} />}
      {error && <p role="alert" className="text-destructive">{error}</p>}
      {!result && <p role="status">Herstelrapporten laden…</p>}
      {result?.error && <p role="alert" className="text-destructive">{result.error}</p>}
      {page && (page.items.length === 0 ? <p>Geen herstelrapporten gevonden.</p> : (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted"><tr>
              {["Rapport", "Klant", "Artikel", "Stempel", "Intake", "Afsluiting"].map(label => <th scope="col" key={label} className={cell}>{label}</th>)}
            </tr></thead>
            <tbody>{page.items.map(rapport => (
              <tr key={rapport.rapnr} className="border-t">
                <td className={cell}><Link className={link} href={"/herstel/rapporten/" + rapport.rapnr}>Rapport {rapport.rapnr}</Link></td>
                <td className={cell}>{rapport.klnr > 0 ? <Link className={link} href={"/klanten/" + rapport.klnr}>{rapport.naam || "Klant " + rapport.klnr}</Link> : rapport.naam || "—"}</td>
                <td className={cell}>{[rapport.artnr, rapport.omschr].filter(Boolean).join(" · ") || "—"}</td>
                <td className={cell}>{rapport.stempel || "Onbekend"}</td>
                <td className={cell}>{formatDatum(rapport.datum)}</td>
                <td className={cell}>{formatDatum(rapport.datumAfsluiting)}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      ))}
      {page && <Pager page={page} onPage={offset => setFilters(prev => ({ ...prev, offset }))} />}
    </div>
  );
}

export function HerstelOverzichtPage({ initialTab = "bonnen" }: { initialTab?: "bonnen" | "rapporten" }) {
  const { config, configError } = useHerstelConfig();
  return (
    <div className="mx-auto w-full max-w-7xl space-y-4">
      <h1 className="text-2xl font-semibold">Herstel</h1>
      <HerstelWriteNotice config={config} error={configError} />
      <Tabs defaultValue={initialTab}>
        <TabsList>
          <TabsTrigger value="bonnen">Herstellingsbonnen</TabsTrigger>
          <TabsTrigger value="rapporten">Herstelrapporten</TabsTrigger>
        </TabsList>
        <TabsContent value="bonnen"><Werkbonnen /></TabsContent>
        <TabsContent value="rapporten"><Rapporten config={config} /></TabsContent>
      </Tabs>
    </div>
  );
}
