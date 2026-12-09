"use client";

import { useId, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDatum } from "@/lib/format";
import type { HerstelRapport, HerstelRapportVelden } from "@/lib/api/herstel";

const velden = [
  ["naam", "Naam", "text"],
  ["datum", "Intakedatum", "date"],
  ["klnr", "Klantnummer", "number"],
  ["land", "Land", "text"],
  ["netFax", "Netnummer fax", "text"],
  ["fax", "Fax", "text"],
  ["benaming", "Benaming", "text"],
  ["artnr", "Artikelnummer", "text"],
  ["omschr", "Omschrijving", "text"],
  ["lot", "Lot", "text"],
  ["levDatum", "Leverdatum (referentie)", "text"],
  ["verzendnota", "Verzendnota", "text"],
  ["aantal", "Aantal", "number"],
  ["probleem", "Probleem", "text"],
  ["actie", "Actie", "checkbox"],
  ["actieOpm", "Opmerking bij actie", "text"],
  ["maatregelen", "Maatregelen", "checkbox"],
  ["nummer", "Nummer", "number"],
  ["opgesteld", "Opgesteld door", "text"],
  ["goedgekeurd", "Goedgekeurd door", "text"],
  ["stock", "Eigen voorraad", "checkbox"],
  ["klassementmap", "Klassementmap", "text"],
] as const satisfies readonly (readonly [keyof HerstelRapportVelden, string, string])[];

export function HerstelRapportForm({ rapport, busy, disabled, stockAllowed, onSave, onCancel }: {
  rapport?: HerstelRapport;
  busy: boolean;
  disabled: boolean;
  stockAllowed: boolean;
  onSave: (body: Partial<HerstelRapportVelden> & { naam: string }) => void;
  onCancel: () => void;
}) {
  const id = useId();
  const [changes, setChanges] = useState<Partial<Omit<HerstelRapportVelden, "klnr" | "aantal" | "nummer">>>({});
  const [numericChanges, setNumericChanges] = useState<Partial<Record<"klnr" | "aantal" | "nummer", string>>>({});
  const naam = changes.naam ?? rapport?.naam ?? "";
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled || busy || !naam.trim()) return;
    const body: Partial<HerstelRapportVelden> & { naam: string } = { ...changes, naam: naam.trim() };
    for (const key of ["klnr", "aantal", "nummer"] as const) {
      const raw = numericChanges[key];
      if (raw !== undefined && raw !== "") body[key] = Number(raw);
    }
    onSave(body);
  }
  return (
    <form onSubmit={submit} className="space-y-4 rounded-lg border p-4">
      <fieldset disabled={disabled || busy} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <legend className="mb-3 font-medium">{rapport ? "Herstelrapport bewerken" : "Nieuw herstelrapport"}</legend>
        {velden.map(([key, label, type]) => {
          const value = (type === "number" ? numericChanges[key] : changes[key]) ?? rapport?.[key];
          const fieldId = `${id}-${key}`;
          return (
            <div key={key}>
              <label htmlFor={fieldId} className="text-sm font-medium">{label}</label>
              {type === "checkbox" ? (
                <input id={fieldId} className="ml-2" type="checkbox"
                  checked={value === true} disabled={key === "stock" && !stockAllowed}
                  onChange={event => setChanges(prev => ({ ...prev, [key]: event.target.checked }))} />
              ) : (
                <Input id={fieldId} type={type} value={String(value ?? "")} required={key === "naam"}
                  min={type === "number" ? 0 : undefined}
                  step={key === "aantal" ? "any" : type === "number" ? 1 : undefined}
                  onChange={event => {
                    const text = event.target.value;
                    if (type === "number") {
                      setNumericChanges(prev => ({ ...prev, [key]: text }));
                    } else {
                      setChanges(prev => {
                        const next = { ...prev };
                        if (type === "date" && text === "") delete next[key];
                        else next[key] = text;
                        return next;
                      });
                    }
                  }} />
              )}
            </div>
          );
        })}
      </fieldset>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onCancel} disabled={busy}>Annuleren</Button>
        <Button type="submit" disabled={disabled || busy || !naam.trim()}>Opslaan</Button>
      </div>
    </form>
  );
}

export function HerstelRapportVeldenLijst({ rapport }: { rapport: HerstelRapport }) {
  const detailVelden = [
    ["rapnr", "Rapportnummer", "number"],
    ["stempel", "Stempel", "text"],
    ...velden,
    ["datumAfsluiting", "Afsluitdatum", "date"],
    ["afsluitOpm", "Afsluitopmerking", "text"],
  ] as const;
  return (
    <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {detailVelden.map(([key, label, type]) => {
        const value = rapport[key];
        return (
          <div key={key} className="min-w-0">
            <dt className="text-sm font-medium text-muted-foreground">{label}</dt>
            <dd className="whitespace-pre-wrap break-words">{value == null || value === "" ? "—"
              : type === "date" ? formatDatum(String(value))
              : typeof value === "boolean" ? (value ? "Ja" : "Nee") : value}</dd>
          </div>
        );
      })}
    </dl>
  );
}
