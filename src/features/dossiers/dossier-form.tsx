"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useUnsavedChanges } from "@/lib/unsaved-changes";
import { ApiError } from "@/lib/api/http";
import { withOverviewContext } from "@/lib/overview-navigation";
import { saveDossier, type Dossier, type DossierChild, type DossierFields, type DossierKind, type DossierValue } from "@/lib/api/dossiers";
import { childFields, childGroups, headGroups, timingIsValid, type Field } from "./fields";

type DraftRow = { key: number; fields: DossierFields };

function FieldInput({ field: [, label, type = "text"], value, onChange, storedWay }: {
  field: Field; value?: DossierValue; onChange: (value: DossierValue) => void; storedWay?: string;
}) {
  const text = typeof value === "number" || typeof value === "string" ? value : "";
  return (
    <label className="flex flex-col gap-1 text-sm font-medium">
      {label}
      {type === "checkbox" ? (
        <input type="checkbox" checked={value === true} onChange={(e) => onChange(e.target.checked)} className="size-4 accent-primary" />
      ) : type === "wijze" ? (
        <select required={storedWay !== ""} value={String(text)} onChange={(e) => onChange(e.target.value)} className="h-9 rounded-md border border-input bg-background px-2">
          {storedWay === "" ? <option value="">Niet ingevuld (opgeslagen)</option> : <option value="">Kies plaatsingswijze</option>}
          {storedWay && storedWay !== "Gratis" && storedWay !== "Aan uurloon" && <option value={storedWay}>{storedWay} (opgeslagen)</option>}
          <option>Gratis</option>
          <option>Aan uurloon</option>
        </select>
      ) : type === "textarea" ? (
        <textarea value={text} onChange={(e) => onChange(e.target.value)} className="min-h-20 rounded-md border border-input bg-background p-2" />
      ) : (
        <Input type={type} value={text} step={type === "number" ? "any" : undefined}
          onChange={(e) => onChange(type === "number" ? (e.target.value === "" ? null : Number(e.target.value)) : type === "date" ? e.target.value || null : e.target.value)} />
      )}
    </label>
  );
}

export function DossierForm({ kind, nr, initial, backHref, klantContactEnabled }: {
  kind: DossierKind; nr?: number; initial: Dossier; backHref: string; klantContactEnabled: boolean;
}) {
  const router = useRouter();
  const [kop, setKop] = useState<DossierFields>({});
  const [rows, setRows] = useState<Partial<Record<DossierChild, DraftRow[]>>>({});
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const pending = useRef(false);
  const sequence = useRef(-1);
  const clearDirty = useUnsavedChanges(Object.keys(kop).length > 0 || Object.keys(rows).length > 0);
  const values = { ...initial.kop, ...kop };
  const storedWay = nr === undefined ? undefined : String(initial.kop.plaatsing ?? "");

  function editField(key: string, value: DossierValue) {
    setKop((current) => {
      const next = { ...current, [key]: value };
      if (key === "plaatsing" && value === storedWay) delete next[key];
      return next;
    });
  }

  function children(name: DossierChild) {
    return rows[name] ?? (initial[name] ?? []).map((fields, index) => ({ key: index, fields }));
  }

  function editChildren(name: DossierChild, update: (items: DraftRow[]) => DraftRow[]) {
    setRows((current) => ({ ...current, [name]: update(current[name] ?? (initial[name] ?? []).map((fields, index) => ({ key: index, fields })) ) }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current) return;
    if (typeof values.klnr !== "number" || !Number.isInteger(values.klnr) || values.klnr < 1) {
      setError("Vul een geldig klantnummer in.");
      return;
    }
    if (kind === "project" && !timingIsValid(values)) {
      setError("Vul bij timing minstens een datum te bestellen in.");
      return;
    }
    setError("");
    const body: Dossier = { kop: nr === undefined ? values : kop, version: initial.version };
    for (const name of childGroups[kind]) {
      if (rows[name]) body[name] = rows[name].map(({ fields }) => {
        if (name !== "notities") return fields;
        const note: DossierFields = {};
        if (fields.lijnnr != null) note.lijnnr = fields.lijnnr;
        if (fields.opm !== undefined) note.opm = fields.opm;
        return note;
      });
    }
    pending.current = true;
    setSaving(true);
    try {
      const saved = await saveDossier(kind, nr, body);
      clearDirty();
      const target = kind === "project" ? `/projecten/${saved.kop.projectnr}` : `/plaatsingen/${saved.kop.planr}`;
      router.replace(nr === undefined
        ? (kind === "plaatsing" ? withOverviewContext(target, backHref, "/plaatsingen") : target)
        : backHref);
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Opslaan niet bevestigd. Controleer het overzicht voordat u opnieuw opslaat.");
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="max-w-6xl space-y-5">
      <fieldset disabled={saving} className="space-y-5">
        {headGroups[kind].map(([title, fields]) => (
          <fieldset key={title} className="rounded-lg border bg-card p-4">
            <legend className="px-1 font-semibold">{title}</legend>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {fields.filter(([key]) => key !== "contact-nr" || klantContactEnabled).map((field) => (
                <FieldInput key={field[0]} field={field} value={values[field[0]]} storedWay={storedWay} onChange={(value) => editField(field[0], value)} />
              ))}
            </div>
          </fieldset>
        ))}
        {childGroups[kind].map((name) => {
          const [title, fields] = childFields[name];
          return (
            <fieldset key={name} className="space-y-3 rounded-lg border bg-card p-4">
              <legend className="px-1 font-semibold">{title}</legend>
              {children(name).map((row, index) => (
                <section key={row.key} aria-label={`${title} regel ${index + 1}`} className="space-y-3 rounded-md border p-3">
                  {name === "notities" && row.fields.lijnnr != null && <p className="text-sm text-muted-foreground">{row.fields.datum} · {row.fields.id}</p>}
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {fields.map((field) => <FieldInput key={field[0]} field={field} value={row.fields[field[0]]} onChange={(value) => editChildren(name, (items) =>
                      items.map((item) => item.key === row.key ? { ...item, fields: { ...item.fields, [field[0]]: value } } : item))} />)}
                  </div>
                  <Button type="button" variant="outline" size="sm" onClick={() => editChildren(name, (items) => items.filter((item) => item.key !== row.key))}>Regel {index + 1} verwijderen</Button>
                </section>
              ))}
              <Button type="button" variant="outline" onClick={() => {
                const key = sequence.current--;
                editChildren(name, (items) => [...items, { key, fields: {} }]);
              }}>{name === "contacten" ? "Contact toevoegen" : name === "uren" ? "Uren toevoegen" : "Notitie toevoegen"}</Button>
            </fieldset>
          );
        })}
        {error && <p role="alert" className="rounded-md border border-destructive p-3 text-sm text-destructive">{error}</p>}
        <div className="flex gap-3">
          <Button type="submit">{saving ? "Bezig met opslaan…" : "Opslaan"}</Button>
          <Link href={backHref} className={buttonVariants({ variant: "outline" })}>Annuleren</Link>
        </div>
      </fieldset>
    </form>
  );
}
