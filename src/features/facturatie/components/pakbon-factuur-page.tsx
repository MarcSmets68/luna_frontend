"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getKlant, getKlanten, type KlantItem } from "@/lib/api/klanten";
import {
  converteerPakbonProforma, getPakbonFactuurBronnen, getPakbonProformas, maakPakbonFactuur,
  type FactuurBronSelectie, type PakbonFactuurBron, type PakbonFactuurConfig, type ProformaBron,
} from "@/lib/api/pakbon-factuur";
import { formatBedrag, formatDatum } from "@/lib/format";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const bericht = (error: unknown) => error instanceof Error ? error.message : "De actie is niet gelukt.";
const regelKey = (paknr: number, lijnnr: number) => `${paknr}/${lijnnr}`;

export function PakbonFactuurPage({ config, eersteKlant, eerstePakbon }: {
  config: PakbonFactuurConfig;
  eersteKlant?: number;
  eerstePakbon?: number;
}) {
  const router = useRouter();
  const [zoekterm, setZoekterm] = useState(eersteKlant ? String(eersteKlant) : "");
  const [klanten, setKlanten] = useState<KlantItem[]>([]);
  const [klant, setKlant] = useState<KlantItem>();
  const [bronnen, setBronnen] = useState<PakbonFactuurBron[]>([]);
  const [proformas, setProformas] = useState<ProformaBron[]>([]);
  const [aantallen, setAantallen] = useState<Record<string, string>>({});
  const [eigenReferte, setEigenReferte] = useState<string>();
  const [zonderRegelreferte, setZonderRegelreferte] = useState(false);
  const [bezig, setBezig] = useState(false);
  const [fout, setFout] = useState("");
  const [melding, setMelding] = useState("");
  const eersteGeladen = useRef(false);

  async function laadKlant(gekozen: KlantItem, paknr?: number) {
    setKlant(gekozen);
    setBronnen([]);
    setProformas([]);
    setAantallen({});
    setEigenReferte(undefined);
    const [{ items }, prof] = await Promise.all([
      getPakbonFactuurBronnen(gekozen.klnr),
      config.proformaEnabled ? getPakbonProformas(gekozen.klnr) : Promise.resolve({ items: [] }),
    ]);
    setBronnen(items);
    setProformas(prof.items);
    const init = items.find((pak) => pak.paknr === paknr);
    if (init) {
      setAantallen(Object.fromEntries(init.regels.map((lijn) => [regelKey(init.paknr, lijn.lijnnr), String(lijn.maximum)])));
    }
  }

  async function zoek(term: string, paknr?: number) {
    setBezig(true);
    setFout("");
    setMelding("");
    setKlanten([]);
    try {
      if (/^\d+$/.test(term)) {
        const item = await getKlant(Number(term));
        if (!item) throw new Error("Klant niet gevonden.");
        await laadKlant(item, paknr);
      } else {
        const { items } = await getKlanten({ naam: term, pageSize: 25 });
        setKlanten(items);
        if (items.length === 0) setMelding("Geen klanten gevonden.");
      }
    } catch (error) {
      setFout(bericht(error));
    } finally {
      setBezig(false);
    }
  }

  useEffect(() => {
    if (!eersteKlant || eersteGeladen.current) return;
    eersteGeladen.current = true;
    void zoek(String(eersteKlant), eerstePakbon);
    // Only preselect on first entry from a pakbon/customer link.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eersteKlant, eerstePakbon]);

  const regels: FactuurBronSelectie[] = [];
  const bronRefertePerRegel = new Map<string, string>();
  let geldigeAantallen = true;
  let artikelGekozen = false;
  for (const pak of bronnen) {
    for (const lijn of pak.regels) {
      const key = regelKey(pak.paknr, lijn.lijnnr);
      const aantal = aantallen[key];
      if (aantal === undefined) continue;
      if (pak.referte?.trim()) bronRefertePerRegel.set(key, pak.referte);
      const getal = Number(aantal);
      if (!Number.isFinite(getal) || getal <= 0 || getal > lijn.maximum) geldigeAantallen = false;
      if (!lijn.structuur) artikelGekozen = true;
      regels.push({ paknr: pak.paknr, lijnnr: lijn.lijnnr, restant: lijn.restant, aantal: getal });
    }
  }

  const bronReferte = Object.keys(aantallen)
    .map((key) => bronRefertePerRegel.get(key))
    .find((waarde) => waarde !== undefined);
  const referte = eigenReferte ?? bronReferte ?? "";

  function wisselPakbon(pak: PakbonFactuurBron, allesGekozen: boolean) {
    const next = { ...aantallen };
    for (const lijn of pak.regels) {
      const key = regelKey(pak.paknr, lijn.lijnnr);
      if (allesGekozen) delete next[key];
      else if (!(key in next)) next[key] = String(lijn.maximum);
    }
    setAantallen(next);
  }

  async function schrijf(actie: "opslaan" | "verwerken" | "proforma" | number) {
    if (!klant || !config.writesEnabled || bezig) return;
    setBezig(true);
    setFout("");
    setMelding("");
    try {
      const resultaat = typeof actie === "number"
        ? await converteerPakbonProforma(actie)
        : await maakPakbonFactuur({
          klnr: klant.klnr, regels, referte, zonderRegelreferte, verwerken: actie === "verwerken",
        }, actie === "proforma");
      if (resultaat.proforma) {
        await laadKlant(klant);
        setMelding(`Proforma ${resultaat.facnr} is opgeslagen.`);
      } else {
        router.push(`/facturatie/${resultaat.facnr}`);
      }
    } catch (error) {
      setFout(bericht(error));
    } finally {
      setBezig(false);
    }
  }

  const kanOpslaan = config.writesEnabled && !bezig && artikelGekozen && geldigeAantallen;
  return (
    <div className="space-y-4">
      <Link href="/facturatie/alle" className="text-sm text-muted-foreground underline">Alle facturen</Link>
      <div>
        <h1 className="text-[26px] font-bold">Factuur uit pakbon</h1>
        <p className="text-sm text-muted-foreground">Kies een klant en factureer het geleverde restant op één of meer pakbonnen.</p>
      </div>
      {!config.writesEnabled && <p className="rounded-md border bg-muted p-3 text-sm">Alleen lezen: facturatie vanuit pakbon is uitgeschakeld.</p>}
      <form className="flex max-w-xl flex-wrap items-end gap-2" onSubmit={(event) => {
        event.preventDefault();
        void zoek(zoekterm.trim());
      }}>
        <label className="min-w-64 flex-1 text-sm font-medium">
          Klantnummer of naam
          <Input value={zoekterm} onChange={(event) => setZoekterm(event.target.value)} required className="mt-1" />
        </label>
        <Button type="submit" disabled={bezig}>Zoek klant</Button>
      </form>
      {klanten.length > 0 && <ul className="flex flex-wrap gap-2" aria-label="Gevonden klanten">
        {klanten.map((item) => <li key={item.klnr}>
          <Button variant="outline" disabled={bezig} onClick={() => {
            setBezig(true);
            setFout("");
            setKlanten([]);
            void laadKlant(item).catch((error) => setFout(bericht(error))).finally(() => setBezig(false));
          }}>{item.naam} ({item.klnr})</Button>
        </li>)}
      </ul>}
      {fout && <p role="alert" className="rounded-md border border-destructive p-3 text-sm text-destructive">{fout}</p>}
      {melding && <p role="status" className="text-sm">{melding}</p>}
      {klant && <>
        <h2 className="font-semibold"><Link href={`/klanten/${klant.klnr}`} className="underline">{klant.naam} ({klant.klnr})</Link></h2>
        {bronnen.length === 0 && !bezig && <p className="text-sm text-muted-foreground">Geen factureerbare pakbonnen voor deze klant.</p>}
        {bronnen.map((pak) => {
          const allesGekozen = pak.regels.every((lijn) => regelKey(pak.paknr, lijn.lijnnr) in aantallen);
          return (
            <Card key={pak.paknr}>
              <CardContent className="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="font-semibold"><Link href={`/pakbonnen/${pak.paknr}`} className="underline">Pakbon {pak.paknr}</Link></h3>
                    <div className="text-sm text-muted-foreground">{formatDatum(pak.datum)} · {pak.stempel} · {pak.munt} · BTW-regime {pak.btwRegime}{pak.referte && ` · ${pak.referte}`}</div>
                    <div className="text-sm text-muted-foreground">{[pak.leverNaam, pak.leverAdres, pak.leverPostnr, pak.leverStad].filter(Boolean).join(" · ")}</div>
                  </div>
                  <Button variant="outline" size="sm" disabled={bezig} onClick={() => wisselPakbon(pak, allesGekozen)}>
                    {allesGekozen ? "Deselecteer pakbon" : "Selecteer pakbon"}
                  </Button>
                </div>
                <Table mobileLabel={`Pakbon ${pak.paknr}`}>
                  <TableHeader><TableRow>
                    <TableHead>Kies</TableHead><TableHead>Omschrijving</TableHead><TableHead>Order</TableHead>
                    <TableHead>Beschikbaar</TableHead><TableHead>Factureren</TableHead><TableHead>Stukprijs</TableHead>
                  </TableRow></TableHeader>
                  <TableBody>{pak.regels.map((lijn) => {
                    const key = regelKey(pak.paknr, lijn.lijnnr);
                    const gekozen = key in aantallen;
                    return <TableRow key={key}>
                      <TableCell><input type="checkbox" aria-label={`Selecteer regel ${key}`} checked={gekozen} disabled={bezig}
                        onChange={() => {
                          const next = { ...aantallen };
                          if (gekozen) delete next[key];
                          else next[key] = String(lijn.maximum);
                          setAantallen(next);
                        }} /></TableCell>
                      <TableCell className="whitespace-normal">{lijn.omschrijving || lijn.artnr}</TableCell>
                      <TableCell>{lijn.bonnr > 0 && <Link href={`/orders/${lijn.bonnr}`} className="underline">{lijn.bonnr}</Link>}</TableCell>
                      <TableCell>{lijn.maximum}</TableCell>
                      <TableCell><Input aria-label={`Aantal regel ${key}`} type="number" min="0.001" max={lijn.maximum} step="0.001"
                        className="w-24" value={aantallen[key] ?? ""} disabled={!gekozen || bezig || lijn.structuur}
                        onChange={(event) => setAantallen({ ...aantallen, [key]: event.target.value })} /></TableCell>
                      <TableCell>{formatBedrag(lijn.prijs)} {pak.munt}</TableCell>
                    </TableRow>;
                  })}</TableBody>
                </Table>
              </CardContent>
            </Card>
          );
        })}
        {bronnen.length > 0 && <div className="space-y-3">
          <label className="block max-w-md text-sm font-medium">Factuurreferentie
            <Input value={referte} onChange={(event) => setEigenReferte(event.target.value)} maxLength={60} className="mt-1" />
          </label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={zonderRegelreferte}
            onChange={(event) => setZonderRegelreferte(event.target.checked)} /> Regelreferenties weglaten</label>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" disabled={!kanOpslaan} onClick={() => void schrijf("opslaan")}>Opslaan</Button>
            <Button disabled={!kanOpslaan} onClick={() => void schrijf("verwerken")}>Opslaan en verwerken</Button>
            {config.proformaEnabled && <Button variant="outline" disabled={!kanOpslaan} onClick={() => void schrijf("proforma")}>Proforma maken</Button>}
            <span className="ml-1 text-sm text-muted-foreground">{regels.length} regels geselecteerd</span>
          </div>
        </div>}
        {proformas.length > 0 && <Card><CardContent className="space-y-2">
          <h3 className="font-semibold">Beschikbare proforma’s</h3>
          <ul className="space-y-2">{proformas.map((prof) => <li key={prof.facnr} className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span>Proforma {prof.facnr} · {formatDatum(prof.datum)} · {formatBedrag(prof.totaal)} {prof.munt} {prof.referte}</span>
            <Button variant="outline" size="sm" disabled={bezig || !config.writesEnabled}
              onClick={() => void schrijf(prof.facnr)}>Omzetten naar open factuur</Button>
          </li>)}</ul>
        </CardContent></Card>}
      </>}
    </div>
  );
}
