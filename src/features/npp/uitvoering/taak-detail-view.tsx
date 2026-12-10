"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { ArrowLeft, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { boekTaakActie, getTaak, taakModes, type TaakActie, type TaakDetail, type TaakKey, type TaakMode, type TaakStatus } from "@/lib/api/npp-uitvoering";
import type { ProductieEtiketSoort } from "@/lib/api/npp-etiketten";
import { ProductieEtikettenBalk } from "@/features/npp/etiketten/components/productie-etiketten-balk";

const etiketSoortenPerMode: Record<TaakMode, ProductieEtiketSoort[]> = {
  zagen: ["zaagbon", "box", "tekening", "montagebon"],
  assemblage: ["montagebon", "led", "ce", "qc", "box", "tekening", "preproductie"],
  verpakking: ["qc", "box", "led"],
  sikta: ["sikta", "spot-ce", "spot-box"],
  fur: ["sikta", "spot-ce", "spot-box"],
};

const statusLabel: Record<TaakStatus, string> = {
  open: "Open",
  actief: "In uitvoering",
  gepauzeerd: "Gepauzeerd",
  gestopt: "Gestopt",
  afgewerkt: "Afgewerkt",
};

const actions: Record<TaakStatus, TaakActie[]> = {
  open: ["start"],
  actief: ["pauze", "stop", "afwerken"],
  gepauzeerd: ["start", "stop"],
  gestopt: ["start"],
  afgewerkt: [],
};

const labels: Record<TaakActie, string> = {
  start: "Start",
  pauze: "Pauze",
  stop: "Stop",
  afwerken: "Afwerken",
};

export function TaakDetailView({ taak }: { taak: TaakKey }) {
  const { mode, bonnr, groepnr, lijnnr } = taak;
  const [load, setLoad] = useState(0);
  const [detail, setDetail] = useState<TaakDetail>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [location, setLocation] = useState("");
  const [invalidLocation, setInvalidLocation] = useState(false);
  const locationErrorId = useId();
  const pending = useRef(false);

  useEffect(() => {
    let current = true;
    getTaak({ mode, bonnr, groepnr, lijnnr })
      .then((data) => { if (current) setDetail(data); })
      .catch((err: unknown) => {
        if (current) setError(err instanceof Error ? err.message : "Taak ophalen is mislukt.");
      });
    return () => { current = false; };
  }, [load, mode, bonnr, groepnr, lijnnr]);

  const loading = !detail && !error;
  const reservationMode = mode === "sikta" || mode === "fur" ? "sikta" : "productie";
  const needsLocation = mode === "verpakking" || mode === "sikta" || mode === "fur";
  const canWrite = detail?.writesEnabled && (detail.beschikbaar || detail.alleenStoppen) && !blocked;

  function closeFinish() {
    setConfirm(false);
    setLocation("");
    setInvalidLocation(false);
  }

  function reload() {
    setError("");
    setDetail(undefined);
    closeFinish();
    setBlocked(false);
    setLoad((value) => value + 1);
  }

  async function apply(actie: TaakActie) {
    if (!canWrite || pending.current) return;
    const locatie = actie === "afwerken" && needsLocation ? location.trim() : undefined;
    if (locatie !== undefined && (locatie.includes("/") || [...locatie].length > 10)) {
      setInvalidLocation(true);
      return;
    }
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      setDetail(await boekTaakActie(taak, actie, locatie));
      closeFinish();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Actie boeken is mislukt.");
      closeFinish();
      setBlocked(true);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 p-6 sm:p-8">
      <Link href={`/npp/uitvoering/${mode}`} className="inline-flex min-h-11 w-fit items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Terug naar {taakModes[mode]}
      </Link>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">{taakModes[mode]}</p>
          <h1 className="font-heading text-xl font-semibold">Bon {bonnr} · Groep {groepnr} · Regel {lijnnr}</h1>
          {detail && <p className="text-sm text-muted-foreground">{detail.klant} · {detail.omschrijving || detail.artnr}</p>}
        </div>
        <Button type="button" variant="outline" disabled={loading || busy} onClick={reload}>
          <RefreshCw aria-hidden /> Vernieuwen
        </Button>
      </header>
      {loading && <p role="status" className="text-sm text-muted-foreground">Taak wordt geladen…</p>}
      {error && <p role="alert" className="text-sm text-destructive">{error}{blocked ? " Vernieuw de taak voordat je opnieuw boekt." : ""}</p>}
      {detail && (
        <>
          <section aria-label="Uitvoering" className="flex flex-col gap-4 rounded-xl border bg-card p-4">
            <p role="status" className="font-medium">Status: {statusLabel[detail.status]}{detail.operator ? ` · ${detail.operator}` : ""}</p>
            {!detail.writesEnabled && <p className="text-sm text-muted-foreground">Alleen lezen — uitvoeringsacties zijn uitgeschakeld.</p>}
            {detail.writesEnabled && !detail.beschikbaar && !detail.alleenStoppen && detail.status !== "afgewerkt" &&
              <p className="text-sm text-muted-foreground">Deze taak is niet meer beschikbaar voor uitvoering.</p>}
            {canWrite && !confirm && (
              <div className="flex flex-wrap gap-2">
                {(detail.alleenStoppen ? (["stop"] as const) : actions[detail.status]).map((actie) => (
                  <Button key={actie} type="button" className="min-h-11" disabled={busy}
                    variant={actie === "stop" || actie === "pauze" ? "outline" : "default"}
                    onClick={() => actie === "afwerken" ? setConfirm(true) : void apply(actie)}>
                    {actie === "start" && detail.status === "gepauzeerd" ? "Hervatten" : labels[actie]}
                  </Button>
                ))}
              </div>
            )}
            {canWrite && confirm && (
              <form className="flex flex-col gap-3" onSubmit={(event) => { event.preventDefault(); void apply("afwerken"); }}>
                <p className="text-sm">Deze taak definitief afwerken?</p>
                {needsLocation && (
                  <label className="flex max-w-sm flex-col gap-1 text-sm">
                    Interne magazijnlocatie (optioneel)
                    <Input
                      className="min-h-11"
                      value={location}
                      aria-invalid={invalidLocation || undefined}
                      aria-describedby={invalidLocation ? locationErrorId : undefined}
                      onChange={(event) => {
                        setLocation(event.target.value);
                        setInvalidLocation(false);
                      }}
                    />
                  </label>
                )}
                {invalidLocation && (
                  <p id={locationErrorId} role="alert" className="text-sm text-destructive">
                    Geef één interne magazijnlocatie zonder / van maximaal 10 tekens op.
                  </p>
                )}
                <div className="flex flex-wrap gap-2">
                  <Button className="min-h-11" type="submit" disabled={busy}>Afwerken bevestigen</Button>
                  <Button className="min-h-11" type="button" variant="outline" disabled={busy} onClick={closeFinish}>Annuleren</Button>
                </div>
              </form>
            )}
            {mode === "assemblage" && detail.status === "afgewerkt" && (
              <Link className="w-fit text-sm font-medium underline" href="/npp/kwaliteitscontrole">Naar kwaliteitscontrole</Link>
            )}
            {(mode === "assemblage" || mode === "sikta" || mode === "fur") && detail.status !== "afgewerkt" && (
              <Link className="w-fit text-sm font-medium underline"
                href={`/npp/reservaties/${bonnr}?groepnr=${groepnr}&mode=${reservationMode}`}>Reservaties voor deze bon en groep</Link>
            )}
          </section>
          <ProductieEtikettenBalk
            bonnr={bonnr}
            groepnr={groepnr}
            lijnnr={lijnnr}
            spotType={mode === "fur" ? "FUR" : mode === "sikta" ? "SIKTA" : undefined}
            soorten={etiketSoortenPerMode[mode]}
          />
          <section className="rounded-xl border bg-card p-4">
            <h2 className="mb-2 font-semibold">Onderdelen en configuratie</h2>
            <p className="mb-3 text-sm text-muted-foreground">{detail.artnr} · Aantal {detail.aantal} · Effectief gereserveerd {detail.effectiefGereserveerd} / {detail.gereserveerd}</p>
            {detail.onderdelen.length > 0 ? (
              <ul className="divide-y text-sm">
                {detail.onderdelen.map((onderdeel) => (
                  <li key={`${onderdeel.configuratie ?? 0}/${onderdeel.lijnnr}`} className="py-2">
                    {onderdeel.artnr || "—"} · {onderdeel.omschrijving || `Regel ${onderdeel.lijnnr}`}
                    {onderdeel.configuratie !== undefined && ` · Configuratie ${onderdeel.configuratie}`}
                    {onderdeel.aantal !== undefined && ` · Aantal ${onderdeel.aantal}`}
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-muted-foreground">Geen onderdelen of configuratieregels.</p>}
          </section>
        </>
      )}
    </div>
  );
}
