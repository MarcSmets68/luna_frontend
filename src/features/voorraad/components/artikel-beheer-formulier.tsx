"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { Textarea } from "@/components/ui/textarea";
import {
  kopieerArtikel, maakArtikel, wijzigArtikel,
  type ArtikelStamdata, type ArtikelStamvelden,
} from "@/lib/api/artikelbeheer";
import { withOverviewContext } from "@/lib/overview-navigation";
import { useUnsavedChanges } from "@/lib/unsaved-changes";

type Field = {
  name: keyof ArtikelStamvelden;
  label: string;
  maxLength?: number;
  step?: string;
  multiline?: boolean;
  emptyOnCopy?: boolean;
};

const fields: Field[] = [
  { name: "omschr-n", label: "Omschrijving (N)", maxLength: 150 },
  { name: "omschr-f", label: "Omschrijving (F)", maxLength: 150 },
  { name: "merk", label: "Merk", maxLength: 30 },
  { name: "type", label: "Type", maxLength: 15 },
  { name: "x-ref", label: "Externe referentie", maxLength: 40, emptyOnCopy: true },
  { name: "groep", label: "Groep", maxLength: 5 },
  { name: "levnr", label: "Leveranciersnummer", step: "1" },
  { name: "magazijn", label: "Magazijn", maxLength: 10 },
  { name: "doos", label: "Doos", step: "1" },
  { name: "pickingkode", label: "Pickingcode", maxLength: 4, emptyOnCopy: true },
  { name: "pickingkleur", label: "Pickingkleur", maxLength: 5, emptyOnCopy: true },
  { name: "barcode", label: "Barcode", maxLength: 30, emptyOnCopy: true },
  { name: "omschr-off", label: "Offerteomschrijving", maxLength: 500, multiline: true },
  { name: "tekst", label: "Korte tekst", maxLength: 60, emptyOnCopy: true },
  { name: "info", label: "Info", maxLength: 5000, multiline: true },
  { name: "gewicht", label: "Gewicht", step: "0.001" },
  { name: "minv", label: "Minimumvoorraad (grenswaarde)", step: "0.001" },
  { name: "maxv", label: "Maximumvoorraad (grenswaarde)", step: "0.001" },
  { name: "verpakking", label: "Verpakking", step: "0.001" },
  { name: "nomaverpakking", label: "Verpakking NomaLED", step: "0.001" },
];

const titles = {
  nieuw: "Artikel aanmaken",
  kopie: "Stamdata kopiëren",
  wijzigen: "Artikelstamdata",
};

export function ArtikelBeheerFormulier({
  mode, writesEnabled, bron, backHref, overzicht,
}: {
  mode: keyof typeof titles;
  writesEnabled: boolean;
  bron: ArtikelStamdata | null;
  backHref: string;
  overzicht: string;
}) {
  const router = useRouter();
  const [artnr, setArtnr] = useState(mode === "wijzigen" ? bron?.artnr ?? "" : "");
  const [draft, setDraft] = useState<Partial<Record<Field["name"], string>>>({});
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const clearDirty = useUnsavedChanges(Object.keys(draft).length > 0 || (mode !== "wijzigen" && artnr !== ""));

  function initial(field: Field) {
    if (mode === "kopie" && field.emptyOnCopy) return "";
    return String(bron?.velden[field.name] ?? "");
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!writesEnabled || pending) return;
    setError("");
    const values: ArtikelStamvelden = {};
    for (const field of fields) {
      const value = draft[field.name];
      if (value === undefined || value === initial(field)) continue;
      if (field.step && value === "") {
        setError(`Vul bij ${field.label} een getal in (0 is toegestaan).`);
        return;
      }
      values[field.name] = field.step ? Number(value) : value;
    }

    setPending(true);
    try {
      const result = mode === "wijzigen" && bron ? await wijzigArtikel(bron, values)
        : mode === "kopie" && bron ? await kopieerArtikel(artnr.trim(), bron, values)
          : await maakArtikel(artnr.trim(), values);
      clearDirty();
      router.replace(withOverviewContext(`/voorraad/${encodeURIComponent(result.artnr)}`, overzicht, "/voorraad"));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Opslaan mislukt. Controleer het artikel vóór een nieuwe poging.");
      setPending(false);
    }
  }

  return (
    <div>
      <Link href={backHref} className={buttonVariants({ variant: "ghost" })}>Terug naar {bron ? "artikel" : "voorraad"}</Link>
      <PageHeader section="Voorraad" title={titles[mode]} />
      {!writesEnabled && <p className="mb-4 text-sm text-muted-foreground">Alleen-lezen: artikelbeheer is uitgeschakeld.</p>}
      {mode === "kopie" && (
        <p className="mb-4 text-sm text-muted-foreground">
          Bron: {bron?.artnr}. Alleen lokale en beschrijvende stamdata worden gekopieerd, geen voorraad, bestellingen, prijzen of stuklijst.
        </p>
      )}
      {bron && mode === "wijzigen" && <p className="mb-4 text-sm text-muted-foreground">Intern nummer: {bron.nummer}</p>}
      {(writesEnabled || mode === "wijzigen") && (
        <form onSubmit={save} className="rounded-xl border bg-card p-4">
          <fieldset disabled={pending} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <label className="grid gap-1 text-sm font-medium">
              Artikelnummer
              <Input value={artnr} maxLength={50} required readOnly={!writesEnabled || mode === "wijzigen"}
                onChange={(event) => setArtnr(event.target.value)} />
            </label>
            {fields.map((field) => {
              const props = {
                value: draft[field.name] ?? initial(field),
                maxLength: field.maxLength,
                readOnly: !writesEnabled,
                onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
                  const value = event.target.value;
                  setDraft((current) => ({ ...current, [field.name]: value }));
                },
              };
              return (
                <label key={field.name} className="grid gap-1 text-sm font-medium">
                  {field.label}
                  {field.multiline ? <Textarea {...props} /> : <Input {...props}
                    type={field.step ? "number" : "text"} step={field.step} min={field.step ? 0 : undefined} />}
                </label>
              );
            })}
          </fieldset>
          <p className="mt-4 text-sm text-muted-foreground">Voorraadgrenzen zijn geen boekvoorraad. Een nul zegt niet of de grens bewust is ingesteld.</p>
          {error && <p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}
          {writesEnabled && <Button type="submit" disabled={pending} className="mt-4">{pending ? "Opslaan…" : "Opslaan"}</Button>}
        </form>
      )}
    </div>
  );
}
