"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { confirmNavigation, useUnsavedChanges } from "@/lib/unsaved-changes";
import { ArrowLeft } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FieldGroup } from "@/components/ui/field-group";
import { EntityDetailHeader } from "@/components/ui/entity-detail-header";
import { FlagGrid } from "@/components/ui/flag-grid";
import { cn } from "@/lib/utils";
import { formatBedrag, formatDatum, statusLabel } from "@/lib/format";
import { OfferteLijnenEditor } from "./offerte-lijnen-editor";
import { SiktaConfigurator } from "@/features/sikta/components/sikta-configurator";
import { getOfferteLijnen } from "@/lib/api/offertes";
import { ExistingFormPricing } from "@/components/form-pricing";
import type { PrijsContext } from "@/lib/api/pricing";
import {
  updateOfferte,
  omzettenNaarOrder,
  type OfferteItem,
  type OfflijnItem,
  type UpdateOffertePayload,
} from "@/lib/api-client";

function DetailField({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid grid-cols-1 gap-1 sm:grid-cols-[140px_1fr] sm:items-center sm:gap-3 md:grid-cols-[112px_minmax(0,1fr)] md:gap-2">
      <div className="text-[11px] font-semibold tracking-[0.04em] text-muted-foreground uppercase">
        {label}
      </div>
      <div className="min-w-0 wrap-anywhere text-sm text-foreground md:text-[13px] md:leading-5">{value || "\u2014"}</div>
    </div>
  );
}

function EditField({
  label,
  value,
  onChange,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
}) {
  return (
    <label className="grid grid-cols-1 gap-1 sm:grid-cols-[140px_1fr] sm:items-center sm:gap-3 md:grid-cols-[112px_minmax(0,1fr)] md:gap-2">
      <span className="text-[11px] font-semibold tracking-[0.04em] text-muted-foreground uppercase">
        {label}
      </span>
      <Input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="font-normal normal-case md:h-8 md:text-[13px]"
      />
    </label>
  );
}

// Bewerkbare velden op de offertekaart - `klnr`/`offnr`/`versie`
// (identificatie, immutable) en `bedrag`/`btw` (server-berekend, niet op
// deze pagina herberekend) horen hier bewust niet bij.
type OfferteFormState = {
  datum: string;
  naam: string;
  adres: string;
  postnr: string;
  stad: string;
  munt: string;
  offgroep: string;
  soort: string;
  verkoopkans: string;
  uRef: string;
  besteldatum: string;
  verkochtdatum: string;
  opm: string;
  passief: boolean;
  verloren: boolean;
  verkocht: boolean;
};

function toFormState(offerte: OfferteItem): OfferteFormState {
  return {
    datum: offerte.datum ?? "",
    naam: offerte.naam,
    adres: offerte.adres,
    postnr: offerte.postnr,
    stad: offerte.stad,
    munt: offerte.munt,
    offgroep: offerte.offgroep,
    soort: offerte.soort,
    verkoopkans: String(offerte.verkoopkans),
    uRef: offerte.uRef,
    besteldatum: offerte.besteldatum ?? "",
    verkochtdatum: offerte.verkochtdatum ?? "",
    opm: offerte.opm,
    passief: offerte.passief,
    verloren: offerte.verloren,
    verkocht: offerte.verkocht,
  };
}

type LijnFout = { omschrijving: string; error: string };

export function OfferteDetailPage({
  offerte,
  lijnen,
  backHref = "/offertes/alle",
}: {
  offerte: OfferteItem;
  lijnen: OfflijnItem[];
  backHref?: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<OfferteFormState>(() => toFormState(offerte));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [converting, setConverting] = useState(false);
  const [convertError, setConvertError] = useState<string | null>(null);
  const [currentLijnen, setCurrentLijnen] = useState<OfflijnItem[]>(lijnen);
  const [sikta, setSikta] = useState<{ lijnnr?: number } | null>(null);
  const [siktaError, setSiktaError] = useState<string | null>(null);
  const canConfigureSikta = offerte.stempel === "O" && !editing;
  const prijsContext: PrijsContext = {
    document: "offerte", klnr: offerte.klnr, typeKorting: offerte.typeKorting, soort: offerte.soort,
    korting: offerte.korting, kortBedrag: offerte.kortBedrag, btwReg: offerte.btwReg, kortKont: offerte.kortKont,
  };
  const [lastLijnen, setLastLijnen] = useState(lijnen);
  if (lastLijnen !== lijnen) {
    setLastLijnen(lijnen);
    setCurrentLijnen(lijnen);
  }
  const [lijnFouten, setLijnFouten] = useState<LijnFout[]>([]);

  useEffect(() => {
    if (searchParams.get("lijnFout") !== "1") return;
    const key = `luna:offerte-lijn-fout:${offerte.offnr}:${offerte.versie}`;
    const raw = sessionStorage.getItem(key);
    if (!raw) return;
    sessionStorage.removeItem(key);
    try {
      const parsed = JSON.parse(raw) as { failed: LijnFout[] };
      // One-time read of a sessionStorage payload left by the create-flow
      // redirect, not a derived-state sync loop.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLijnFouten(parsed.failed ?? []);
    } catch {
      // ignore malformed sessionStorage payload
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // `?sikta=1` comes from the "nieuwe offerte" screen, which saves first.
  useEffect(() => {
    if (searchParams.get("sikta") !== "1") return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (offerte.stempel === "O") setSikta({});
    window.history.replaceState(null, "", window.location.pathname);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isDirty = useMemo(() => {
    const original = toFormState(offerte);
    return (Object.keys(original) as (keyof OfferteFormState)[]).some(
      (key) => original[key] !== form[key]
    );
  }, [offerte, form]);
  const markSaved = useUnsavedChanges(editing && isDirty);

  const setField = <K extends keyof OfferteFormState>(key: K, value: OfferteFormState[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  async function reloadAfterSikta() {
    setSiktaError(null);
    try {
      setCurrentLijnen(await getOfferteLijnen(offerte.offnr, offerte.versie));
      router.refresh();
    } catch {
      setSiktaError("De samenstelling is bewaard, maar de lijnen konden niet opnieuw geladen worden; ververs de pagina.");
    }
  }

  function startEditing() {
    setForm(toFormState(offerte));
    setError(null);
    setEditing(true);
  }

  function cancelEditing() {
    if (!confirmNavigation()) return;
    markSaved();
    setForm(toFormState(offerte));
    setError(null);
    setEditing(false);
  }

  async function handleSave() {
    const verkoopkans = Number(form.verkoopkans);
    if (!form.verkoopkans.trim() || !Number.isInteger(verkoopkans) || verkoopkans < 0 || verkoopkans > 100) {
      setError("Verkoopkans moet een geheel getal tussen 0 en 100 zijn.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const payload: UpdateOffertePayload = {
        datum: form.datum || undefined,
        naam: form.naam,
        adres: form.adres,
        postnr: form.postnr,
        stad: form.stad,
        munt: form.munt,
        offgroep: form.offgroep,
        soort: form.soort,
        verkoopkans,
        uRef: form.uRef,
        besteldatum: form.besteldatum || null,
        verkochtdatum: form.verkochtdatum || null,
        opm: form.opm,
        passief: form.passief,
        verloren: form.verloren,
        verkocht: form.verkocht,
      };
      await updateOfferte(offerte.offnr, offerte.versie, payload);
      markSaved();
      setEditing(false);
      router.refresh();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Er ging iets mis bij het opslaan van de offerte."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleOmzettenNaarOrder() {
    if (!window.confirm(`Offerte ${offerte.offnr}/${offerte.versie} omzetten naar order?`)) return;
    setConverting(true);
    setConvertError(null);
    try {
      const oldPriceChoice = offerte.creatieDatum && offerte.creatieDatum <= "2021-09-15";
      const result = oldPriceChoice
        ? await omzettenNaarOrder(offerte.offnr, offerte.versie, window.confirm("Prijzen herberekenen? Annuleren behoudt de oude prijzen."))
        : await omzettenNaarOrder(offerte.offnr, offerte.versie);
      router.push(`/orders/${result.bonnr}?edit=1`);
    } catch (e) {
      setConvertError(
        e instanceof Error ? e.message : "Er ging iets mis bij het omzetten naar order."
      );
      setConverting(false);
    }
  }

  const headerActions = editing ? (
    <>
      <Button type="button" variant="outline" onClick={cancelEditing} disabled={saving}>
        Annuleren
      </Button>
      <Button type="button" onClick={handleSave} disabled={saving}>
        {saving ? "Bezig..." : "Opslaan"}
      </Button>
    </>
  ) : (
    <>
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={handleOmzettenNaarOrder}
        disabled={offerte.stempel !== "O" || converting}
        aria-describedby={offerte.stempel !== "O" ? "offerte-omzetten-uitleg" : undefined}
      >
        {converting ? "Bezig..." : "Omzetten naar Order"}
      </Button>
      <Button type="button" size="sm" onClick={startEditing}>
        Verbeteren
      </Button>
    </>
  );

  return (
    <div>
      <Link
        href={backHref}
        className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "mb-3 -ml-2.5")}
      >
        <ArrowLeft />
        Terug naar overzicht
      </Link>
      <div className="mb-1.5 text-[11px] font-semibold tracking-[0.08em] text-muted-foreground uppercase">
        Offertes
      </div>

      <EntityDetailHeader
        density="compact"
        title={`Offerte ${offerte.offnr}/${offerte.versie}`}
        subtitle={undefined}
        dirty={editing && isDirty}
        actions={headerActions}
      />

      <div className="mb-3 -mt-6 text-[13px] text-[#5e5e5e] md:-mt-1">
        Klant{" "}
        <Link href={`/klanten/${offerte.klnr}`} className="underline">
          {offerte.naam}
        </Link>
      </div>
      {!editing && offerte.stempel !== "O" && (
        <p id="offerte-omzetten-uitleg" className="mb-3 text-sm text-muted-foreground">
          Alleen open offertes kunnen omgezet worden.
        </p>
      )}

      {convertError && (
        <p role="alert" className="mb-4 text-sm text-destructive">{convertError}</p>
      )}

      <Card className="mb-6 md:mb-4 md:[--card-spacing:--spacing(3)]">
        <CardContent>
          {editing ? (
            <>
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 md:gap-4">
                <FieldGroup title="Algemeen" density="compact">
                  <DetailField label="Offnr" value={String(offerte.offnr)} />
                  <DetailField label="Versie" value={String(offerte.versie)} />
                  <EditField label="Datum" value={form.datum} onChange={(v) => setField("datum", v)} type="date" />
                  <EditField label="Naam" value={form.naam} onChange={(v) => setField("naam", v)} />
                  <EditField label="Adres" value={form.adres} onChange={(v) => setField("adres", v)} />
                  <EditField label="Postnr" value={form.postnr} onChange={(v) => setField("postnr", v)} />
                  <EditField label="Stad" value={form.stad} onChange={(v) => setField("stad", v)} />
                  <EditField label="Munt" value={form.munt} onChange={(v) => setField("munt", v)} />
                </FieldGroup>

                <FieldGroup title="Commercieel" density="compact">
                  <DetailField label="Bedrag" value={formatBedrag(offerte.bedrag)} />
                  <DetailField label="Btw" value={formatBedrag(offerte.btw)} />
                  <EditField
                    label="Offertegroep"
                    value={form.offgroep}
                    onChange={(v) => setField("offgroep", v)}
                  />
                  <EditField label="Soort" value={form.soort} onChange={(v) => setField("soort", v)} />
                  <EditField
                    label="Verkoopkans"
                    value={form.verkoopkans}
                    onChange={(v) => setField("verkoopkans", v)}
                    type="number"
                  />
                  <EditField label="Uw referentie" value={form.uRef} onChange={(v) => setField("uRef", v)} />
                  <EditField
                    label="Besteldatum"
                    value={form.besteldatum}
                    onChange={(v) => setField("besteldatum", v)}
                    type="date"
                  />
                  <EditField
                    label="Verkoopdatum"
                    value={form.verkochtdatum}
                    onChange={(v) => setField("verkochtdatum", v)}
                    type="date"
                  />
                  <EditField label="Opmerking" value={form.opm} onChange={(v) => setField("opm", v)} />
                </FieldGroup>
              </div>

              <div className="mt-6 md:mt-3">
                <FlagGrid
                  density="compact"
                  title="Kenmerken"
                  items={[
                    {
                      key: "passief",
                      label: "Passief",
                      checked: form.passief,
                      onToggle: () => setField("passief", !form.passief),
                    },
                    {
                      key: "verloren",
                      label: "Verloren",
                      checked: form.verloren,
                      onToggle: () => setField("verloren", !form.verloren),
                    },
                    {
                      key: "verkocht",
                      label: "Verkocht",
                      checked: form.verkocht,
                      onToggle: () => setField("verkocht", !form.verkocht),
                    },
                  ]}
                />
                <p className="mt-1 text-xs text-muted-foreground">
                  Wordt bij opslaan automatisch uitgezet tenzij hier aangevinkt.
                </p>
              </div>

              {error && <p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}
            </>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 md:gap-4">
                <FieldGroup title="Algemeen" density="compact">
                  <DetailField label="Offnr" value={String(offerte.offnr)} />
                  <DetailField label="Versie" value={String(offerte.versie)} />
                  <DetailField label="Datum" value={formatDatum(offerte.datum)} />
                  <DetailField label="Naam" value={offerte.naam} />
                  <DetailField label="Adres" value={offerte.adres} />
                  <DetailField label="Postnr" value={offerte.postnr} />
                  <DetailField label="Stad" value={offerte.stad} />
                  <DetailField label="Munt" value={offerte.munt} />
                </FieldGroup>

                <FieldGroup title="Commercieel" density="compact">
                  <DetailField label="Status" value={statusLabel(offerte)} />
                  <DetailField label="Bedrag" value={formatBedrag(offerte.bedrag)} />
                  <DetailField label="Btw" value={formatBedrag(offerte.btw)} />
                  <DetailField label="Offertegroep" value={offerte.offgroep} />
                  <DetailField label="Soort" value={offerte.soort} />
                  <DetailField label="Verkoopkans" value={String(offerte.verkoopkans)} />
                  <DetailField label="Uw referentie" value={offerte.uRef} />
                  <DetailField label="Besteldatum" value={formatDatum(offerte.besteldatum)} />
                  <DetailField label="Verkoopdatum" value={formatDatum(offerte.verkochtdatum)} />
                  <DetailField label="Opmerking" value={offerte.opm} />
                </FieldGroup>
              </div>

              <div className="mt-6 md:mt-3">
                <FlagGrid
                  density="compact"
                  title="Kenmerken"
                  items={[
                    {
                      key: "passief",
                      label: "Passief",
                      checked: offerte.passief,
                      onToggle: () => {},
                      disabled: true,
                    },
                    {
                      key: "verloren",
                      label: "Verloren",
                      checked: offerte.verloren,
                      onToggle: () => {},
                      disabled: true,
                    },
                    {
                      key: "verkocht",
                      label: "Verkocht",
                      checked: offerte.verkocht,
                      onToggle: () => {},
                      disabled: true,
                    },
                  ]}
                />
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <h2 className="mb-3 text-[16px] font-semibold text-foreground">Lijnen</h2>
      <p className="mb-3 text-sm text-muted-foreground">
        Wijzigingen aan lijnen worden automatisch opgeslagen.
      </p>

      {lijnFouten.length > 0 && (
        <Card role="alert" className="mb-4 border-destructive">
          <CardContent>
            <p className="text-sm font-semibold text-destructive">
              Niet alle lijnen zijn opgeslagen. De volgende lijn(en) ontbreken - voeg ze hieronder
              alsnog toe:
            </p>
            <ul className="mt-2 list-inside list-disc text-sm text-destructive">
              {lijnFouten.map((fout, index) => (
                <li key={index}>
                  {fout.omschrijving}: {fout.error}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {canConfigureSikta && (
        <div className="mb-2 flex justify-end">
          <Button type="button" variant="outline" size="sm" onClick={() => setSikta({})}>
            Sikta-spot samenstellen
          </Button>
        </div>
      )}
      {siktaError && <p role="alert" className="mb-2 text-sm text-destructive">{siktaError}</p>}
      {sikta && (
        <SiktaConfigurator
          document={{ type: "offerte", offnr: offerte.offnr, versie: offerte.versie }}
          lijnnr={sikta.lijnnr}
          onClose={() => setSikta(null)}
          onSaved={() => {
            setSikta(null);
            void reloadAfterSikta();
          }}
        />
      )}

      <OfferteLijnenEditor
        mode="persisted"
        onConfigureSikta={canConfigureSikta ? (lijnnr) => setSikta({ lijnnr }) : undefined}
        offnr={offerte.offnr}
        versie={offerte.versie}
        lijnen={currentLijnen}
        pricingContext={prijsContext}
        onLijnenChange={(updatedLijnen) => {
          setCurrentLijnen(updatedLijnen);
          router.refresh();
        }}
      />
      <ExistingFormPricing context={prijsContext} regels={currentLijnen.map((lijn) => ({
        ...lijn, vprijs: lijn.verkoopprijs, aprijs: lijn.aankoopprijs, vastBedrag: true,
      }))} />
    </div>
  );
}
