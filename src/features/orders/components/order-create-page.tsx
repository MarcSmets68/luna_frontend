"use client";

import { useState } from "react";
import { berekenFormulier, type PrijsContext } from "@/lib/api/pricing";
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
import { createBon, createBonLijn, type CreateBonPayload, type KlantItem } from "@/lib/api-client";
import { OrderLijnenEditor, type LocalLijn } from "./order-lijnen-editor";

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

type OrderCreateFormState = {
  datum: string;
  naam: string;
  adres: string;
  postnr: string;
  stad: string;
  munt: string;
  uRef: string;
  besteldatum: string;
  levDatum: string;
  opm: string;
  geparkeerd: boolean;
  verzonden: boolean;
};

function initialFormState(klant: KlantItem): OrderCreateFormState {
  return {
    datum: new Date().toISOString().slice(0, 10),
    naam: klant.naam,
    adres: klant.adres,
    postnr: klant.postnr,
    stad: klant.stad,
    munt: klant.munt,
    uRef: "",
    besteldatum: "",
    levDatum: "",
    opm: "",
    geparkeerd: false,
    verzonden: false,
  };
}

export function OrderCreatePage({ klant }: { klant: KlantItem }) {
  const router = useGuardedRouter();
  const savedRouter = useRouter();
  const [form, setForm] = useState<OrderCreateFormState>(() => initialFormState(klant));
  const [lijnen, setLijnen] = useState<LocalLijn[]>([]);
  const [korting, setKorting] = useState(0);
  const [saving, setSaving] = useState(false);
  const [addingLine, setAddingLine] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [initialForm] = useState(form);
  const dirty = JSON.stringify(form) !== JSON.stringify(initialForm) || lijnen.length > 0;
  const markSaved = useUnsavedChanges(dirty);

  const setField = <K extends keyof OrderCreateFormState>(
    key: K,
    value: OrderCreateFormState[K]
  ) => setForm((prev) => ({ ...prev, [key]: value }));

  const context: PrijsContext = { document: "bon", klnr: klant.klnr, korting, munt: form.munt };
  const regels = lijnen.map((lijn) => ({
    ...lijn, vprijs: lijn.vprijs,
    titel: !lijn.artnr && !lijn.subtotaal,

  }));
  const pricing = useFormPricing(context, regels, lijnen.length > 0);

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
      const resultaat = lijnen.length ? pricing?.result ?? await berekenFormulier(context, regels) : undefined;
      const payload: CreateBonPayload = {
        klnr: klant.klnr,
        type: "ORDERBEVESTIGING",
        datum: form.datum,
        naam: form.naam,
        adres: form.adres,
        postnr: form.postnr,
        stad: form.stad,
        munt: form.munt,
        uRef: form.uRef,
        besteldatum: form.besteldatum || undefined,
        levDatum: form.levDatum || undefined,
        opm: form.opm,
        geparkeerd: form.geparkeerd,
        verzonden: form.verzonden,
        bedrag: resultaat?.inclBtw ?? 0,
        btw: resultaat?.btw ?? 0,
        korting,
      };
      const created = await createBon(payload);

      const failed: { omschrijving: string; error: string }[] = [];
      for (const [index, lijn] of lijnen.entries()) {
        const priced = resultaat?.regels[index];
        // eslint-disable-next-line @typescript-eslint/no-unused-vars -- destructured only to strip clientId from the payload
        const { clientId, levDatum, ...rest } = lijn;
        const prijslijn = priced ? { ...rest, vprijs: priced.vprijs, aprijs: priced.aprijs,
          korting: priced.korting, btwKode: priced.btwKode, bedrag: priced.bedrag } : rest;
        try {
          const date = /^(?!0000)\d{4}-\d{2}-\d{2}$/.test(levDatum) ? new Date(levDatum) : null;
          await createBonLijn(
            created.bonnr,
            date && Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === levDatum
              ? { ...prijslijn, levDatum }
              : prijslijn
          );
        } catch (e) {
          failed.push({
            omschrijving: lijn.omschrijving || lijn.artnr,
            error: e instanceof Error ? e.message : "Onbekende fout",
          });
        }
      }

      markSaved();
      if (failed.length > 0) {
        sessionStorage.setItem(
          `luna:bon-lijn-fout:${created.bonnr}`,
          JSON.stringify({ failed })
        );
        savedRouter.push(`/orders/${created.bonnr}?lijnFout=1`);
      } else {
        savedRouter.push(`/orders/${created.bonnr}${openSikta ? "?sikta=1" : ""}`);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Er ging iets mis bij het aanmaken van de order.");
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
        Orders
      </div>
      <div className="mb-6 flex items-baseline justify-between">
        <h1 className="text-[26px] font-bold text-foreground">Nieuwe order</h1>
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
            <EditField label="Uw referentie" value={form.uRef} onChange={(v) => setField("uRef", v)} />
            <EditField
              label="Besteldatum"
              value={form.besteldatum}
              onChange={(v) => setField("besteldatum", v)}
              type="date"
            />
            <EditField
              label="Leverdatum"
              value={form.levDatum}
              onChange={(v) => setField("levDatum", v)}
              type="date"
            />
            <EditField label="Opmerking" value={form.opm} onChange={(v) => setField("opm", v)} />
            <div>
              <div className="text-[11px] font-semibold tracking-[0.04em] text-muted-foreground uppercase">
                Geparkeerd
              </div>
              <label className="mt-1 flex h-8 items-center gap-2">
                <Checkbox
                  checked={form.geparkeerd}
                  onCheckedChange={() => setField("geparkeerd", !form.geparkeerd)}
                  aria-label="Geparkeerd"
                />
                <span className="text-sm text-foreground">{form.geparkeerd ? "Ja" : "Nee"}</span>
              </label>
            </div>
            <div>
              <div className="text-[11px] font-semibold tracking-[0.04em] text-muted-foreground uppercase">
                Verzonden
              </div>
              <label className="mt-1 flex h-8 items-center gap-2">
                <Checkbox
                  checked={form.verzonden}
                  onCheckedChange={() => setField("verzonden", !form.verzonden)}
                  aria-label="Verzonden"
                />
                <span className="text-sm text-foreground">{form.verzonden ? "Ja" : "Nee"}</span>
              </label>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="mb-4 max-w-xs">
        <EditField label="Algemene korting (%)" type="number" value={String(korting)} onChange={(v) => setKorting(Number(v))} />
      </div>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <h2 className="text-[16px] font-semibold text-foreground">Lijnen</h2>
        <Button type="button" variant="outline" size="sm" className="ml-auto" onClick={() => handleSave(true)}
          disabled={saving || addingLine}>
          Sikta-spot samenstellen
        </Button>
        <p className="w-full text-right text-xs text-muted-foreground">De order wordt eerst bewaard.</p>
      </div>
      <Card className="mb-6">
        <CardContent>
          <OrderLijnenEditor lijnen={lijnen} pricingContext={context}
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
