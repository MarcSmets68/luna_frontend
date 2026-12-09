"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatBedrag } from "@/lib/format";
import type { FactuurItem } from "@/lib/api/facturatie";
import {
  getFactuurAfdrukRegels, getPakbonFactuurStand, voerPakbonFactuurActieUit,
  type Aflevernota, type FactuurAfdrukRegel, type PakbonFactuurActie, type PakbonFactuurStand,
} from "@/lib/api/pakbon-factuur";

const bevestigingen = {
  "annuleer-betaling": "Betaalstatus annuleren? Andere betalingen dan voorschotten blijven behouden.",
  "annuleer-verwerking": "Verwerking ongedaan maken? De pakbonregels worden nog niet heropend.",
  verwijderen: "Factuur verwijderen en de bronregels opnieuw factureerbaar maken?",
  aflevernota: "Aflevernota maken en verwerken? Dit registreert de afleverdatum.",
};

export function PakbonFactuurActies({ factuur }: { factuur: FactuurItem }) {
  const router = useRouter();
  const [stand, setStand] = useState<PakbonFactuurStand>();
  const [regels, setRegels] = useState<FactuurAfdrukRegel[]>();
  const [fout, setFout] = useState("");
  const [melding, setMelding] = useState("");
  const [bedrag, setBedrag] = useState("");
  const [wijze, setWijze] = useState("");
  const [referte, setReferte] = useState("");
  const [afgehaald, setAfgehaald] = useState(false);
  const [nomaled, setNomaled] = useState(false);
  const [metReferte, setMetReferte] = useState(true);
  const [bezig, setBezig] = useState(false);
  const [aflevernota, setAflevernota] = useState<Aflevernota>();

  useEffect(() => {
    let actief = true;
    void Promise.all([getPakbonFactuurStand(factuur.facnr), getFactuurAfdrukRegels(factuur.facnr)])
      .then(([data, lijnen]) => {
        if (actief) {
          setStand(data);
          setRegels(lijnen.items);
        }
      })
      .catch((error: unknown) => { if (actief) setFout(error instanceof Error ? error.message : "Factuuracties zijn niet beschikbaar."); });
    return () => { actief = false; };
  }, [factuur.facnr]);

  async function voerUit(actie: PakbonFactuurActie, body?: unknown) {
    if (bezig || !stand?.writesEnabled) return;
    const boodschap = bevestigingen[actie as keyof typeof bevestigingen];
    if (boodschap && !window.confirm(boodschap)) return;
    setBezig(true);
    setFout("");
    setMelding("");
    try {
      const resultaat = await voerPakbonFactuurActieUit(factuur.facnr, actie, body);
      if (actie === "verwijderen") {
        router.push("/facturatie/alle");
        return;
      }
      if (resultaat.aflevernota) setAflevernota(resultaat.aflevernota);
      setMelding(resultaat.leveringnr ? `Aflevernota ${resultaat.leveringnr} is verwerkt.` : "De actie is uitgevoerd.");
      setBedrag("");
      router.refresh();
      setStand(await getPakbonFactuurStand(factuur.facnr));
    } catch (error) {
      setFout(error instanceof Error ? error.message : "De actie is niet gelukt.");
    } finally {
      setBezig(false);
    }
  }

  async function afdruk(afdrukken: boolean, nota?: Aflevernota) {
    if (!regels?.length) return;
    const venster = afdrukken ? window.open("", "_blank") : null;
    setFout("");
    try {
      if (afdrukken && !venster) throw new Error("Sta pop-ups toe om de factuur af te drukken.");
      const { maakFactuurPdf } = await import("../lib/pakbon-factuur-pdf");
      const { doc, bestandsnaam } = maakFactuurPdf(factuur, regels, nomaled, metReferte, nota);
      if (venster) {
        doc.autoPrint();
        venster.opener = null;
        venster.location.href = doc.output("bloburl").toString();
      } else {
        doc.save(bestandsnaam);
      }
    } catch (error) {
      venster?.close();
      setFout(error instanceof Error ? error.message : "De PDF kon niet worden gemaakt.");
    }
  }

  if (!stand && !fout) return null;
  if (stand && !stand.pakbonFactuur) return null;
  const open = factuur.stempel === "O";
  const betaald = factuur.stempel === "B";
  const verwerkt = factuur.stempel === "V" || betaald;
  const disabled = bezig || !stand?.writesEnabled;
  const paknummers = [...new Set((regels ?? []).map((lijn) => lijn.paknr).filter(Boolean))];

  return <Card className="mt-6"><CardContent className="space-y-4">
    <div>
      <h2 className="text-lg font-semibold">Pakbonfacturatie</h2>
      <div className="flex flex-wrap gap-3 text-sm">
        {paknummers.map((paknr) => <Link key={paknr} href={`/pakbonnen/${paknr}`} className="underline">Pakbon {paknr}</Link>)}
        <Link href={`/klanten/${factuur.klnr}`} className="underline">Klant {factuur.klnr}</Link>
      </div>
    </div>
    {fout && <p role="alert" className="text-sm text-destructive">{fout}</p>}
    {melding && <p role="status" className="text-sm">{melding}</p>}
    {stand && !stand.writesEnabled && <p className="text-sm text-muted-foreground">Alleen lezen: factuuracties zijn uitgeschakeld.</p>}
    {verwerkt && <div className="flex flex-wrap items-center gap-2">
      <label className="flex items-center gap-1 text-sm"><input type="checkbox" checked={nomaled} onChange={(event) => setNomaled(event.target.checked)} /> Nomaled-logo</label>
      <label className="flex items-center gap-1 text-sm"><input type="checkbox" checked={metReferte} onChange={(event) => setMetReferte(event.target.checked)} /> Met referentie</label>
      <Button variant="outline" disabled={!regels?.length} onClick={() => void afdruk(true)}>Afdrukken</Button>
      <Button variant="outline" disabled={!regels?.length} onClick={() => void afdruk(false)}>Download PDF</Button>
      {aflevernota && <Button variant="outline" onClick={() => void afdruk(false, aflevernota)}>Download aflevernota</Button>}
    </div>}
    {verwerkt && stand?.saldo != null && <p className="text-sm">Open saldo: <strong>{formatBedrag(stand.saldo)} {factuur.munt}</strong></p>}
    {verwerkt && !factuur.swBetaald && stand?.saldo != null && stand.saldo > 0 && <form
      className="flex flex-wrap items-end gap-2" onSubmit={(event) => {
        event.preventDefault();
        void voerUit("betalen", { bedrag: Number(bedrag), saldo: stand.saldo, wijze, referte, afgehaald });
      }}>
      <label className="text-sm">Bedrag<Input type="number" min="0.01" step="0.01" max={stand.saldo} value={bedrag} required onChange={(event) => setBedrag(event.target.value)} /></label>
      <label className="text-sm">Betaalwijze<Input value={wijze} maxLength={10} required onChange={(event) => setWijze(event.target.value)} /></label>
      <label className="text-sm">Betaalreferentie<Input value={referte} maxLength={60} onChange={(event) => setReferte(event.target.value)} /></label>
      <label className="mb-2 flex items-center gap-1 text-sm"><input type="checkbox" checked={afgehaald} onChange={(event) => setAfgehaald(event.target.checked)} /> Afgehaald</label>
      <Button type="submit" disabled={disabled}>Betaling registreren</Button>
    </form>}
    <div className="flex flex-wrap gap-2">
      {open && <Button disabled={disabled} onClick={() => void voerUit("verwerken")}>Verwerken</Button>}
      {stand?.aflevernotaBeschikbaar && <Button variant="outline" disabled={disabled} onClick={() => void voerUit("aflevernota")}>Aflevernota maken</Button>}
      {betaald && <Button variant="outline" disabled={disabled} onClick={() => void voerUit("annuleer-betaling")}>Betaalstatus annuleren</Button>}
      {factuur.stempel === "V" && <Button variant="outline" disabled={disabled} onClick={() => void voerUit("annuleer-verwerking")}>Verwerking ongedaan maken</Button>}
      {(open || factuur.stempel === "D") && <Button variant="destructive" disabled={disabled} onClick={() => void voerUit("verwijderen")}>Verwijderen en bron herstellen</Button>}
    </div>
  </CardContent></Card>;
}
