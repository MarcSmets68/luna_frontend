"use client";

import { useState } from "react";
import { berekenFormulier, type PrijsContext, type Kortingstype } from "@/lib/api/pricing";
import { useFormPricing } from "@/components/form-pricing";
import { Prijsoverzicht } from "@/components/prijsoverzicht";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { confirmDiscardOtherChanges, useGuardedRouter, useUnsavedChanges } from "@/lib/unsaved-changes";
import { ArrowLeft } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { createOfferte, createOfflijn, type CreateOffertePayload, type KlantItem } from "@/lib/api-client";
import { OfferteLijnenEditor, type LocalLijn } from "./offerte-lijnen-editor";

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
    <div>
      <label className="text-[11px] font-semibold tracking-[0.04em] text-muted-foreground uppercase">
        {label}
        <Input
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="mt-1 font-normal normal-case"
        />
      </label>
    </div>
  );
}

type OfferteCreateFormState = {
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

function initialFormState(klant: KlantItem): OfferteCreateFormState {
  return {
    datum: new Date().toISOString().slice(0, 10),
    naam: klant.naam,
    adres: klant.adres,
    postnr: klant.postnr,
    stad: klant.stad,
    munt: klant.munt,
    offgroep: "",
    soort: "",
    verkoopkans: "",
    uRef: "",
    besteldatum: "",
    verkochtdatum: "",
    opm: "",
    passief: false,
    verloren: false,
    verkocht: false,
  };
}

export function OfferteCreatePage({ klant }: { klant: KlantItem }) {
  const router = useGuardedRouter();
  const savedRouter = useRouter();
  const [form, setForm] = useState<OfferteCreateFormState>(() => initialFormState(klant));
  const [lijnen, setLijnen] = useState<LocalLijn[]>([]);
  const [korting, setKorting] = useState(0);
  const [kortBedrag, setKortBedrag] = useState(0);
  const [kortingsregel, setKortingsregel] = useState(false);
  const [typeKorting, setTypeKorting] = useState<Kortingstype>("K1");
  const [saving, setSaving] = useState(false);
  const [addingLine, setAddingLine] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [initialForm] = useState(form);
  const dirty = JSON.stringify(form) !== JSON.stringify(initialForm) || lijnen.length > 0 ||
    typeKorting !== "K1" || korting !== 0 || kortBedrag !== 0 || kortingsregel;
  const markSaved = useUnsavedChanges(dirty);

  const setField = <K extends keyof OfferteCreateFormState>(
    key: K,
    value: OfferteCreateFormState[K]
  ) => setForm((prev) => ({ ...prev, [key]: value }));

  const context: PrijsContext = { document: "offerte", klnr: klant.klnr, typeKorting, soort: form.soort, korting, kortBedrag, kortingsregel };
  const regels = lijnen.map((lijn) => ({
    ...lijn, vprijs: lijn.verkoopprijs, aprijs: lijn.aankoopprijs,
    titel: !lijn.artnr && !lijn.subtotaal,
    herprijs: (typeKorting === "K1" || typeKorting === "K2") && !lijn.handmatigePrijs,
    korting: typeKorting === "K3" || typeKorting === "K5" ? 0
      : typeKorting === "K4" && !lijn.handmatigeKorting ? korting : lijn.korting,
  }));
  const hasPricing = lijnen.length > 0 || kortingsregel;
  const pricing = useFormPricing(context, regels, hasPricing);
  const kortinglijn = pricing?.result?.regels.find((regel) => regel.kortingsregel);

  async function handleSave(openSikta = false) {
    if (addingLine) return;
    if (!form.datum.trim()) {
      setError("Datum is verplicht.");
      return;
    }

    if (!confirmDiscardOtherChanges(dirty)) return;

    setSaving(true);
    setError(null);
    try {
      const resultaat = hasPricing ? pricing?.result ?? await berekenFormulier(context, regels) : undefined;
      const payload: CreateOffertePayload = {
        klnr: klant.klnr,
        datum: form.datum,
        naam: form.naam,
        adres: form.adres,
        postnr: form.postnr,
        stad: form.stad,
        munt: form.munt,
        offgroep: form.offgroep,
        soort: form.soort,
        verkoopkans: Number(form.verkoopkans) || 0,
        uRef: form.uRef,
        besteldatum: form.besteldatum || undefined,
        verkochtdatum: form.verkochtdatum || undefined,
        opm: form.opm,
        passief: form.passief,
        verloren: form.verloren,
        verkocht: form.verkocht,
        bedrag: resultaat?.inclBtw ?? 0,
        btw: resultaat?.btw ?? 0,
        korting,
        typeKorting,
        kortBedrag,
      };
      const created = await createOfferte(payload);

      const failed: { omschrijving: string; error: string }[] = [];
      for (let index = 0; index < (resultaat?.regels.length ?? lijnen.length); index++) {
        const lijn = lijnen[index];
        const priced = resultaat?.regels[index];
        if (priced?.kortingsregel) {
          try {
            await createOfflijn(created.offnr, created.versie, {
              artnr: priced.artnr, omschrijving: "Korting", aantal: -1, teLeveren: -1,
              verkoopprijs: priced.vprijs, aankoopprijs: 0, btwKode: priced.btwKode, korting: 0,
              bedrag: priced.bedrag, bruto: 0, recupel: 0, totaalRecupel: 0,
            });
          } catch (e) {
            failed.push({ omschrijving: "Korting", error: e instanceof Error ? e.message : "Onbekende fout" });
          }
          continue;
        }
        // eslint-disable-next-line @typescript-eslint/no-unused-vars -- strip draft-only fields from the payload
        const { clientId, vastBedrag, ...rest } = lijn;
        try {
          await createOfflijn(created.offnr, created.versie, priced ? {
            ...rest, verkoopprijs: priced.vprijs, aankoopprijs: priced.aprijs,
            korting: priced.korting, btwKode: priced.btwKode, bedrag: priced.bedrag,
            recupel: priced.recupel, totaalRecupel: priced.totaalRecupel,
          } : rest);
        } catch (e) {
          failed.push({
            omschrijving: lijn.omschrijvingOfferte || lijn.omschrijving || lijn.artnr,
            error: e instanceof Error ? e.message : "Onbekende fout",
          });
        }
      }

      markSaved();
      if (failed.length > 0) {
        sessionStorage.setItem(
          `luna:offerte-lijn-fout:${created.offnr}:${created.versie}`,
          JSON.stringify({ failed })
        );
        savedRouter.push(`/offertes/${created.offnr}/${created.versie}?lijnFout=1`);
      } else {
        savedRouter.push(`/offertes/${created.offnr}/${created.versie}${openSikta ? "?sikta=1" : ""}`);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Er ging iets mis bij het aanmaken van de offerte.");
      setSaving(false);
    }
  }

  return (
    <div>
      <Link
        href={`/klanten/${klant.klnr}`}
        className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "mb-3 -ml-2.5")}
      >
        <ArrowLeft />
        Terug naar overzicht
      </Link>
      <div className="mb-1.5 text-[11px] font-semibold tracking-[0.08em] text-muted-foreground uppercase">
        Offertes
      </div>
      <div className="mb-6 flex items-baseline justify-between">
        <h1 className="text-[26px] font-bold text-foreground">Nieuwe offerte</h1>
      </div>

      <Card className="mb-6">
        <CardContent>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <div className="text-[11px] font-semibold tracking-[0.04em] text-muted-foreground uppercase">
                Klantnr
              </div>
              <div className="mt-1 text-sm text-foreground">{klant.klnr}</div>
            </div>
            <EditField
              label="Datum"
              value={form.datum}
              onChange={(v) => setField("datum", v)}
              type="date"
            />
            <EditField label="Naam" value={form.naam} onChange={(v) => setField("naam", v)} />
            <EditField label="Adres" value={form.adres} onChange={(v) => setField("adres", v)} />
            <EditField label="Postnr" value={form.postnr} onChange={(v) => setField("postnr", v)} />
            <EditField label="Stad" value={form.stad} onChange={(v) => setField("stad", v)} />
            <EditField label="Munt" value={form.munt} onChange={(v) => setField("munt", v)} />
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
            <div>
              <div className="text-[11px] font-semibold tracking-[0.04em] text-muted-foreground uppercase">
                Passief
              </div>
              <label className="mt-1 flex h-8 items-center gap-2">
                <Checkbox
                  checked={form.passief}
                  onCheckedChange={() => setField("passief", !form.passief)}
                  aria-label="Passief"
                />
                <span className="text-sm text-foreground">{form.passief ? "Ja" : "Nee"}</span>
              </label>
            </div>
            <div>
              <div className="text-[11px] font-semibold tracking-[0.04em] text-muted-foreground uppercase">
                Verloren
              </div>
              <label className="mt-1 flex h-8 items-center gap-2">
                <Checkbox
                  checked={form.verloren}
                  onCheckedChange={() => setField("verloren", !form.verloren)}
                  aria-label="Verloren"
                />
                <span className="text-sm text-foreground">{form.verloren ? "Ja" : "Nee"}</span>
              </label>
            </div>
            <div>
              <div className="text-[11px] font-semibold tracking-[0.04em] text-muted-foreground uppercase">
                Verkocht
              </div>
              <label className="mt-1 flex h-8 items-center gap-2">
                <Checkbox
                  checked={form.verkocht}
                  onCheckedChange={() => setField("verkocht", !form.verkocht)}
                  aria-label="Verkocht"
                />
                <span className="text-sm text-foreground">{form.verkocht ? "Ja" : "Nee"}</span>
              </label>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="mb-4 flex flex-wrap items-end gap-4">
        <label className="text-sm">Kortingstype
          <select className="ml-2 rounded border p-2" value={typeKorting}
            onChange={(event) => {
              setTypeKorting(event.target.value as Kortingstype);
              setKorting(0);
              setKortBedrag(0);
              setKortingsregel(false);
              setField("soort", "");
            }}>
            <option value="K1">K1 – Soort 1</option>
            <option value="K2">K2 – Soort 2</option>
            <option value="K3">K3 – Korting bedrag</option>
            <option value="K4">K4 – Korting percentage</option>
            <option value="K5">K5 – Algemene korting</option>
          </select>
        </label>
        {typeKorting === "K3" && <EditField label="Korting bedrag" type="number" value={String(kortBedrag)} onChange={(v) => setKortBedrag(Number(v))} />}
        {typeKorting === "K3" && <Button type="button" variant="outline" aria-pressed={kortingsregel}
          onClick={() => setKortingsregel(!kortingsregel)}>{kortingsregel ? "Kortingsregel verwijderen" : "+ Kortingsregel"}</Button>}
        {(typeKorting === "K4" || typeKorting === "K5") && <EditField label="Korting (%)" type="number" value={String(korting)} onChange={(v) => setKorting(Number(v))} />}
      </div>
      {kortinglijn && <p className="mb-3 text-sm">Kortingsregel {kortinglijn.artnr}: {kortinglijn.bedrag}</p>}
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <h2 className="text-[16px] font-semibold text-foreground">Lijnen</h2>
        <Button type="button" variant="outline" size="sm" className="ml-auto" onClick={() => handleSave(true)}
          disabled={saving || addingLine}>
          Sikta-spot samenstellen
        </Button>
        <p className="w-full text-right text-xs text-muted-foreground">De offerte wordt eerst bewaard.</p>
      </div>
      <Card className="mb-6">
        <CardContent>
          <OfferteLijnenEditor mode="local" lijnen={lijnen} pricingContext={context}
            pricingBedragen={pricing?.result?.regels.map((regel) => regel.bedrag)}
            onChange={setLijnen} onAddPendingChange={setAddingLine} />
        </CardContent>
      </Card>

      {pricing?.result && <Prijsoverzicht resultaat={pricing.result} />}
      {pricing?.error && <p role="alert" className="mb-4 text-sm text-destructive">{pricing.error}</p>}
      {error && <p className="mb-4 text-sm text-destructive">{error}</p>}

      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={() => router.push(`/klanten/${klant.klnr}`)}
          disabled={saving}
        >
          Annuleren
        </Button>
        <Button type="button" onClick={() => handleSave()} disabled={saving || addingLine}>
          {saving ? "Bezig..." : "Opslaan"}
        </Button>
      </div>
    </div>
  );
}
