"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import {
  boekAfkeur, documentSoorten, finaliseerHandelsdocument, finaliseerOrderbevestiging, getAanmaningSelectie, getAfkeurConfig, getAfkeurRappel, getDocumentenConfig,
  getDocumentPdf, getDocumentPreview, getDocumentWerklijst, registreerAanmaning,
  type AanmaningBron, type DocumentLayout, type DocumentSleutel, type DocumentSoort, type DocumentVoorbeeld, type Opvolglijst, type WerkItem,
} from "@/lib/api/documenten";
import { ApiError } from "@/lib/api/http";
import { OpvolglijstView } from "./opvolglijst-view";

const defaults: DocumentLayout = { merk: "", taal: "", prijs: "", prijsBasis: "" };
const talen = ["nl", "fr", "en", "de"];
const merken: Record<string, string> = { lichthuis: "Lichthuis", nomaled: "Nomaled" };
const layoutOpties = [
  ["merk", "Merk", [["lichthuis", "Lichthuis"], ["nomaled", "Nomaled"]]],
  ["taal", "Taal", [["nl", "Nederlands"], ["fr", "Frans"], ["en", "Engels"], ["de", "Duits"]]],
  ["prijs", "Prijzen", [["met", "Met prijzen"], ["zonder", "Zonder prijzen"]]],
  ["prijsBasis", "Totalen", [["netto", "Netto + btw"], ["inclusief-btw", "Inclusief btw"]]],
] as const;

function documentNr(document: DocumentSleutel) {
  return document.soort === "offerte" ? `${document.nummer}-${document.versie}` : document.nummer;
}

function amount(value: number | null | undefined, taal: string, munt?: string | null) {
  if (value == null) return "";
  return [new Intl.NumberFormat(taal, { maximumFractionDigits: 4 }).format(value), munt].filter(Boolean).join(" ");
}

function Voorbeeld({ doc }: { doc: DocumentVoorbeeld }) {
  const { labels, bedragen } = doc;
  const reminder = doc.soort === "aanmaning";
  const showUnits = doc.metPrijs && doc.regels.some((regel) => regel.prijs != null);
  const showQuantity = doc.regels.some((regel) => regel.aantal != null);
  return (
    <article className="rounded-xl border bg-card p-5 sm:p-7" lang={doc.taal} aria-label={doc.titel}>
      <p className={doc.merk === "nomaled" ? "font-semibold uppercase tracking-wide text-primary" : "font-semibold"}>
        {merken[doc.merk] ?? doc.merk}
      </p>
      <h2 className="mt-1 text-2xl font-semibold">{doc.titel} {documentNr(doc)}</h2>
      {doc.datum && <time dateTime={doc.datum}>{doc.datum}</time>}
      {doc.stempel === "O" && <p className="mt-2 text-sm font-medium">{labels.open}</p>}
      <div className="my-4 grid gap-4 sm:grid-cols-2">
        <div>{doc.adres.map((line, i) => <div key={i}>{line}</div>)}</div>
        {doc.leveradres.length > 0 && (
          <div><p className="font-medium">{labels.leveradres}</p>{doc.leveradres.map((line, i) => <div key={i}>{line}</div>)}</div>
        )}
      </div>
      {doc.info.length > 0 && (
        <dl className="mb-4 space-y-2 text-sm">
          {doc.info.map((item, i) => (
            <div key={i}><dt className="font-medium">{item.labels.split("|")[talen.indexOf(doc.taal)]}</dt><dd className="whitespace-pre-wrap">{item.waarde}</dd></div>
          ))}
        </dl>
      )}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="border-b">
            <tr>
              <th className="p-2">{reminder ? labels.factuurnummer : labels.artikel}</th>
              <th className="p-2">{reminder ? labels.vervaldatum : labels.omschrijving}</th>
              {showQuantity && <th className="p-2 text-right">{labels.aantal}</th>}
              {showUnits && <th className="p-2 text-right">{labels.eenheidsprijs}</th>}
              {doc.metPrijs && <th className="p-2 text-right">{reminder ? labels.saldo : labels.bedrag}</th>}
            </tr>
          </thead>
          <tbody>
            {doc.regels.map((regel, i) => (
              <tr key={i} className={regel.type === "titel" || regel.type === "subtotaal" ? "border-b font-medium" : "border-b"}>
                <td className="p-2">{regel.artikel}</td>
                <td className="whitespace-pre-wrap p-2">{regel.omschrijving}</td>
                {showQuantity && <td className="p-2 text-right">{amount(regel.aantal, doc.taal)}</td>}
                {showUnits && <td className="p-2 text-right">{amount(regel.prijs, doc.taal, regel.munt)}</td>}
                {doc.metPrijs && <td className="p-2 text-right">{amount(regel.bedrag, doc.taal, regel.munt)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {doc.metPrijs && bedragen && (
        <dl className="ml-auto mt-4 grid w-fit grid-cols-[auto_auto] gap-x-5 text-sm">
          {(doc.prijsBasis === "inclusief-btw"
            ? ["inclusiefBtw", "voorschot", "teBetalen"] as const
            : ["netto", "recupel", "btw", "inclusiefBtw", "voorschot", "teBetalen"] as const)
            .map((key) => bedragen[key] != null && (
              <div key={key} className="contents"><dt>{labels[key]}</dt><dd className="text-right">{amount(bedragen[key], doc.taal, bedragen.munt)}</dd></div>
            ))}
        </dl>
      )}
      {doc.ontbrekendeV12Layouts.length > 0 && (
        <aside className="mt-5 rounded-md border p-3 text-sm">
          <strong>{labels.layout}</strong>
          <ul>{doc.ontbrekendeV12Layouts.map((layout) => <li key={layout}>{layout}</li>)}</ul>
        </aside>
      )}
    </article>
  );
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Het document kon niet worden geladen.";
}

function AfkeurRappel({ disabled, onOpen }: { disabled: boolean; onOpen: (rapnr: number, dagen: number) => void }) {
  const [dagen, setDagen] = useState("14");
  const [resultaat, setResultaat] = useState<{ dagen: number; pagina: Awaited<ReturnType<typeof getAfkeurRappel>> }>();
  const [laden, setLaden] = useState(false);
  const [fout, setFout] = useState("");

  async function ladenRappel(naNummer?: number) {
    setLaden(true);
    setFout("");
    setResultaat(undefined);
    try {
      setResultaat({ dagen: Number(dagen), pagina: await getAfkeurRappel(Number(dagen), naNummer) });
    } catch (err) {
      setFout(errorMessage(err));
    } finally {
      setLaden(false);
    }
  }

  return (
    <section className="space-y-3 rounded-xl border bg-card p-5" aria-labelledby="afkeur-rappel">
      <h2 id="afkeur-rappel" className="font-semibold">Rappel afkeurrapporten</h2>
      <p className="text-sm text-muted-foreground">Verwerkte rapporten zonder afsluitdatum. Het rappel boekt niets.</p>
      <form className="flex flex-wrap items-end gap-3" onSubmit={(event) => { event.preventDefault(); void ladenRappel(); }}>
        <label className="grid gap-1 text-sm">Minstens zoveel dagen oud
          <Input type="number" min={0} max={999} required value={dagen} disabled={disabled || laden}
            onChange={(event) => { setDagen(event.target.value); setResultaat(undefined); setFout(""); }} />
        </label>
        <Button type="submit" variant="outline" disabled={disabled || laden}>Rappel tonen</Button>
      </form>
      {fout && <p role="alert" className="text-sm text-destructive">{fout}</p>}
      {laden && <p role="status" className="text-sm">Rappel laden…</p>}
      {resultaat && (resultaat.pagina.items.length === 0 ? <p className="text-sm">Geen rapporten voor dit rappel.</p> : (
        <ul className="divide-y border-y">
          {resultaat.pagina.items.map((item) => (
            <li key={item.rapnr} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2 text-sm">
              <Button variant="outline" disabled={disabled} onClick={() => onOpen(item.rapnr, resultaat.dagen)}>Rappel {item.rapnr}</Button>
              <time dateTime={item.datum}>{item.datum}</time><span>{item.leverancier}</span><span>{item.artnr}</span>
            </li>
          ))}
        </ul>
      ))}
      {resultaat?.pagina.hasMore && <Button variant="outline" disabled={disabled || laden}
        onClick={() => void ladenRappel(resultaat.pagina.items.at(-1)?.rapnr)}>Volgende rappelpagina</Button>}
    </section>
  );
}

export function DocumentenPage() {
  const [soort, setSoort] = useState<DocumentSoort>("offerte");
  const [nummer, setNummer] = useState("");
  const [versie, setVersie] = useState("");
  const [layout, setLayout] = useState(defaults);
  const [rappelDagen, setRappelDagen] = useState<number>();
  const [preview, setPreview] = useState<{ doc: DocumentVoorbeeld; layout: DocumentLayout; rappelDagen?: number; afkeurWritesEnabled?: boolean }>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [melding, setMelding] = useState("");
  const [werkSoort, setWerkSoort] = useState<DocumentSoort>("offerte");
  const [na, setNa] = useState<WerkItem>();
  const [werk, setWerk] = useState<{ items: WerkItem[]; hasMore: boolean }>();
  const [werkError, setWerkError] = useState("");
  const [werkRevisie, setWerkRevisie] = useState(0);
  const [opvolglijst, setOpvolglijst] = useState<Opvolglijst>();
  const [opvolgRevisie, setOpvolgRevisie] = useState(0);
  const [bron, setBron] = useState<AanmaningBron>();
  const [registratie, setRegistratie] = useState<{ doc: DocumentVoorbeeld; enabled: boolean; selectie?: string; error?: string }>();
  const [dispatchBevestigd, setDispatchBevestigd] = useState(false);

  useEffect(() => {
    let active = true;
    getDocumentWerklijst(werkSoort, na).then(
      (result) => { if (active) setWerk(result); },
      (err: unknown) => { if (active) setWerkError(errorMessage(err)); },
    );
    return () => { active = false; };
  }, [werkSoort, na, werkRevisie]);

  async function bekijk(sleutel: DocumentSleutel & { rappelDagen?: number }, selectieBron?: AanmaningBron) {
    setRappelDagen(sleutel.rappelDagen);
    setBusy(true);
    setError("");
    setMelding("");
    setPreview(undefined);
    setRegistratie(undefined);
    setDispatchBevestigd(false);
    try {
      let config: { enabled: boolean; selectie?: string; error?: string } | undefined;
      if (selectieBron) {
        try {
          const enabled = (await getDocumentenConfig()).aanmaningWritesEnabled === true;
          const selectie = enabled ? (await getAanmaningSelectie(sleutel.nummer, selectieBron)).selectie : undefined;
          config = { enabled, selectie };
        } catch (err) {
          config = { enabled: false, error: errorMessage(err) };
        }
      }
      const doc = await getDocumentPreview(sleutel, layout);
      const afkeurConfig = doc.soort === "afkeurrapport" && doc.stempel === "O" && sleutel.rappelDagen === undefined
        ? await getAfkeurConfig(doc.nummer).catch(() => undefined)
        : undefined;
      setPreview({ doc, layout, rappelDagen: sleutel.rappelDagen, afkeurWritesEnabled: afkeurConfig?.afkeurWritesEnabled === true });
      if (config) setRegistratie({ doc, ...config });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void bekijk({ soort, nummer: Number(nummer), versie: soort === "offerte" ? Number(versie) : 0, ...(rappelDagen === undefined ? {} : { rappelDagen }) }, bron);
  }

  function openWerk(item: WerkItem) {
    setBron(undefined);
    setSoort(item.soort);
    setNummer(String(item.nummer));
    setVersie(item.soort === "offerte" ? String(item.versie) : "");
    void bekijk(item);
  }

  function openAanmaning(klnr: number, selectieBron: AanmaningBron) {
    if (busy) return;
    setSoort("aanmaning");
    setNummer(String(klnr));
    setBron(selectieBron);
    void bekijk({ soort: "aanmaning", nummer: klnr, versie: 0 }, selectieBron);
  }

  async function aanmaningRegistreren() {
    if (!preview || !bron || registratie?.doc !== preview.doc || !registratie.selectie || !dispatchBevestigd || busy) return;
    const { doc, layout: previewLayout } = preview;
    setBusy(true);
    setError("");
    setMelding("");
    setDispatchBevestigd(false);
    setRegistratie(undefined);
    try {
      await registreerAanmaning(doc.nummer, bron, registratie.selectie);
      setMelding(`Aanmaning ${bron.niveau} geregistreerd voor klant ${doc.nummer}.`);
    } catch (err) {
      setError(err instanceof ApiError && (err.status === 403 || err.status === 409)
        ? err.message : "Registratie kon niet worden bevestigd. Controleer de bellijst voordat je opnieuw registreert.");
    } finally {
      setBron(undefined);
      setOpvolgRevisie((previous) => previous + 1);
      try {
        setPreview({ doc: await getDocumentPreview(doc, previewLayout), layout: previewLayout });
      } catch {
        setPreview(undefined);
      }
      setBusy(false);
    }
  }

  async function uitvoer(herdruk: boolean) {
    if (!preview) return;
    const printWindow = herdruk ? window.open("", "_blank") : null;
    if (herdruk && !printWindow) {
      setError("Het PDF-venster is geblokkeerd. Sta pop-ups toe of download de PDF.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const selectie = preview.rappelDagen === undefined ? preview.doc : { ...preview.doc, rappelDagen: preview.rappelDagen };
      const pdf = await getDocumentPdf(selectie, preview.layout, herdruk);
      const bytes = Uint8Array.from(atob(pdf.base64), (value) => value.charCodeAt(0));
      const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
      if (printWindow) {
        printWindow.opener = null;
        printWindow.location.replace(url);
      } else {
        const link = document.createElement("a");
        link.href = url;
        link.download = pdf.bestandsnaam;
        link.click();
      }
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (err) {
      printWindow?.close();
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const finaliseerbaar = preview?.doc.stempel === "O" &&
    (preview.doc.soort === "orderbevestiging" || preview.doc.soort === "verzendnota" || preview.doc.soort === "factuur");
  const openAfkeur = preview?.doc.soort === "afkeurrapport" && preview.doc.stempel === "O" && preview.rappelDagen === undefined;

  async function afkeurBoeken() {
    if (!preview || !openAfkeur || !preview.afkeurWritesEnabled || busy) return;
    const { doc, layout } = preview;
    if (!window.confirm(`Afkeurrapport ${doc.nummer} boeken? De stempel gaat van O naar V. Voor een voorraadartikel wordt de afkeur afgeboekt als het rapport voorraad aanpast. Deze actie kun je hier niet ongedaan maken.`)) return;
    setBusy(true);
    setError("");
    setMelding("");
    try {
      const result = await boekAfkeur(doc.nummer);
      setMelding(`Afkeurrapport ${result.rapnr} is geboekt (stempel ${result.stempel}). ${result.stockGeboekt ? "Voorraad afgeboekt." : "Geen voorraadboeking."}`);
      setPreview(undefined);
      try {
        setPreview({ doc: await getDocumentPreview(doc, layout), layout });
      } catch {
        setError("De afkeur is geboekt, maar het bijgewerkte voorbeeld kon niet worden geladen.");
      }
    } catch (err) {
      setPreview(undefined);
      setError(err instanceof ApiError && err.status === 403
        ? "Afkeur boeken is uitgeschakeld of niet toegestaan."
        : err instanceof ApiError && err.status === 409
          ? `${err.backendMessage ?? "Het afkeurrapport is niet meer open of is in gebruik."} Open het voorbeeld opnieuw.`
          : "De boeking kon niet worden bevestigd. Open het voorbeeld opnieuw om de stempel te controleren.");
    } finally {
      setBusy(false);
    }
  }

  async function definitiefMaken() {
    if (!preview || !finaliseerbaar || busy) return;
    const { doc, layout } = preview;
    const { soort, nummer } = doc;
    if (soort !== "orderbevestiging" && soort !== "verzendnota" && soort !== "factuur") return;
    const naam = soort === "orderbevestiging" ? "Orderbevestiging" : soort === "verzendnota" ? "Pakbon" : doc.titel;
    const gevolgen = soort === "orderbevestiging"
      ? "De stempel gaat van O naar V (of B/D bij levering) en de klant- en voorraadbesteltellers worden geboekt."
      : soort === "verzendnota"
        ? "De verzendnota wordt verwerkt. Nog niet gevalideerde leveringen worden geboekt."
        : "De factuurgegevens en het saldo worden geboekt; artikelregels zonder pakbon kunnen de voorraad wijzigen.";
    if (!window.confirm(
      `${naam} ${nummer} definitief maken? Dit is onomkeerbaar via deze actie. ${gevolgen}`,
    )) return;

    setBusy(true);
    setError("");
    setMelding("");
    try {
      const result = soort === "orderbevestiging"
        ? await finaliseerOrderbevestiging(nummer)
        : await finaliseerHandelsdocument(soort, nummer);
      setMelding(`${naam} ${nummer} is definitief (stempel ${result.stempel}).`);
      setPreview(undefined);
      setWerkError("");
      setWerkRevisie((previous) => previous + 1);
      try {
        setPreview({ doc: await getDocumentPreview(doc, layout), layout });
      } catch {
        setError(`${naam} is definitief, maar het bijgewerkte voorbeeld kon niet worden geladen.`);
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setError("Definitief maken is uitgeschakeld of niet toegestaan.");
      } else {
        setPreview(undefined);
        setError(err instanceof ApiError && err.status === 409
          ? `${err.backendMessage ?? `${naam} is niet meer open of is in gebruik.`} Open het voorbeeld opnieuw.`
          : "Definitief maken kon niet worden bevestigd. Open het voorbeeld opnieuw om de stempel te controleren.");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-6xl space-y-5">
      <PageHeader section="Rapportage" title="Documenten afdrukken" />
      <p className="text-sm text-muted-foreground">Voorbeeld, PDF en herdruk wijzigen het document niet. Een herdruk opent de PDF om zelf af te drukken.</p>
      <nav aria-label="Opvolglijsten" className="flex flex-wrap gap-2">
        <Button variant="outline" disabled={busy} aria-pressed={opvolglijst === "bellijst"} onClick={() => setOpvolglijst("bellijst")}>Bellijst</Button>
        <Button variant="outline" disabled={busy} aria-pressed={opvolglijst === "afhaallijst"} onClick={() => setOpvolglijst("afhaallijst")}>Afhaallijst</Button>
      </nav>
      {opvolglijst && <OpvolglijstView key={opvolglijst} soort={opvolglijst} revisie={opvolgRevisie} openen={openAanmaning} />}
      <section className="space-y-3 rounded-xl border bg-card p-5" aria-labelledby="document-zoeken">
        <h2 id="document-zoeken" className="font-semibold">Document openen</h2>
        <form className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-4" onSubmit={submit}>
          <label className="grid gap-1 text-sm">Documenttype
            <select className="h-9 rounded-md border bg-background px-2" value={soort} disabled={busy} onChange={(e) => { setSoort(e.target.value as DocumentSoort); setRappelDagen(undefined); setPreview(undefined); setBron(undefined); }}>
              {documentSoorten.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-sm">{soort === "aanmaning" ? "Klantnummer" : soort === "afkeurrapport" ? "Rapportnummer" : "Documentnummer"}
            <Input type="number" min={1} max={2147483647} required value={nummer} disabled={busy} onChange={(e) => { setNummer(e.target.value); setRappelDagen(undefined); setPreview(undefined); setBron(undefined); }} />
          </label>
          {soort === "offerte" && <label className="grid gap-1 text-sm">Versie<Input type="number" min={0} max={2147483647} required value={versie} disabled={busy} onChange={(e) => { setVersie(e.target.value); setPreview(undefined); }} /></label>}
          {layoutOpties.map(([key, label, opties]) => (
            <label className="grid gap-1 text-sm" key={key}>{label}
              <select className="h-9 rounded-md border bg-background px-2" value={layout[key]} disabled={busy} onChange={(e) => {
                setLayout({ ...layout, [key]: e.target.value });
                setPreview(undefined);
              }}>
                <option value="">Standaard</option>
                {opties.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
              </select>
            </label>
          ))}
          <Button type="submit" disabled={busy}>Voorbeeld bekijken</Button>
        </form>
      </section>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {melding && <p role="status" className="text-sm">{melding}</p>}
      {busy && <p role="status" className="text-sm">Document laden…</p>}
      {preview && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" disabled={busy} onClick={() => void uitvoer(false)}>PDF downloaden</Button>
            <Button variant="outline" disabled={busy} onClick={() => void uitvoer(true)}>Herdruk openen</Button>
            {finaliseerbaar && (
              <Button disabled={busy} onClick={() => void definitiefMaken()}>Definitief maken</Button>
            )}
            {openAfkeur && preview.afkeurWritesEnabled && <Button disabled={busy} onClick={() => void afkeurBoeken()}>Afkeur boeken</Button>}
          </div>
          {preview.doc.soort === "aanmaning" && bron && (
            <section aria-label="Aanmaning registreren" className="space-y-2 rounded-xl border bg-card p-4 text-sm">
              <p className="font-semibold">Aanmaning {bron.niveau} · Bronfactuur {bron.facnr}</p>
              <p className="text-muted-foreground">Deze actie werkt de onbetaalde posten van deze klant bij. Registreer pas na verzending; deze actie verstuurt zelf niets.</p>
              {registratie?.error ? <p role="alert">{registratie.error}</p>
                : registratie?.enabled === false ? <p>Aanmaningen registreren is uitgeschakeld.</p>
                  : registratie?.selectie && (
                    <label className="flex items-center gap-2">
                      <input type="checkbox" checked={dispatchBevestigd} disabled={busy} onChange={(e) => setDispatchBevestigd(e.target.checked)} />
                      Ik bevestig dat de aanmaning al verzonden is.
                    </label>
                  )}
              <Button disabled={busy || registratie?.doc !== preview.doc || !registratie.selectie || !dispatchBevestigd}
                onClick={() => void aanmaningRegistreren()}>Aanmaning registreren</Button>
            </section>
          )}
          {openAfkeur && !preview.afkeurWritesEnabled && <p className="text-sm text-muted-foreground">Afkeur boeken is uitgeschakeld.</p>}
          <Voorbeeld doc={preview.doc} />
        </div>
      )}
      {soort === "afkeurrapport" && <AfkeurRappel disabled={busy} onOpen={(rapnr, rappelDagen) => {
        setNummer(String(rapnr));
        void bekijk({ soort: "afkeurrapport", nummer: rapnr, versie: 0, rappelDagen });
      }} />}
      <section className="space-y-3 rounded-xl border bg-card p-5" aria-labelledby="document-werklijst">
        <h2 id="document-werklijst" className="font-semibold">Werklijst: documenten met stempel O</h2>
        <label className="grid max-w-sm gap-1 text-sm">Type op werklijst
          <select className="h-9 rounded-md border bg-background px-2" value={werkSoort} onChange={(e) => {
            setWerk(undefined); setWerkError(""); setNa(undefined); setWerkSoort(e.target.value as DocumentSoort);
          }}>
            {documentSoorten.filter((item) => item[2]).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
        {werkError ? <p role="alert" className="text-sm text-destructive">{werkError}</p>
          : !werk ? <p role="status" className="text-sm">Werklijst laden…</p>
          : werk.items.length === 0 ? <p className="text-sm">Geen open documenten gevonden.</p>
          : <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {werk.items.map((item) => (
              <li key={documentNr(item)}><Button variant="outline" disabled={busy} onClick={() => openWerk(item)}>{item.code} {documentNr(item)}</Button></li>
            ))}
          </ul>}
        {na && <Button variant="outline" onClick={() => { setWerk(undefined); setWerkError(""); setNa(undefined); }}>Eerste pagina</Button>}
        {werk?.hasMore && <Button variant="outline" onClick={() => {
          setNa(werk.items.at(-1)); setWerk(undefined); setWerkError("");
        }}>Volgende pagina</Button>}
      </section>
    </div>
  );
}
