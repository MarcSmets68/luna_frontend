"use client";

import { useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ApiError } from "@/lib/api-client";

type Value = string | number | boolean;
export type BeheerRij = Record<string, Value>;
export type KleurLakVeld<Row> = {
  name: (keyof Row & string) | "insertBeforeLijnnr";
  label: string;
  key?: boolean;
  only?: "create" | "edit";
  hint?: string;
} & (
  { type: "text"; maxLength: number; required?: boolean }
  | { type: "integer" | "decimal"; min?: number; required?: boolean; initial?: number }
  | { type: "checkbox" }
  | { type: "select"; options: readonly string[] }
);
export type KleurLakActie<Row> = { kind: "create" } | { kind: "edit" | "delete"; row: Row };

export function kleurLakFout(error: unknown, fallback: string) {
  return error instanceof ApiError && error.backendMessage ? error.backendMessage : fallback;
}

function Field<Row extends BeheerRij>({ field, row }: { field: KleurLakVeld<Row>; row?: Row }) {
  const value = row?.[field.name];
  const disabled = Boolean(row && field.key);
  const hint = field.hint && <span className="font-normal text-muted-foreground">{field.hint}</span>;

  if (field.type === "checkbox") {
    return (
      <label className="flex items-center gap-2 text-sm font-medium">
        <input name={field.name} type="checkbox" className="size-4 accent-primary"
          defaultChecked={value === true} disabled={disabled} />
        {field.label}
      </label>
    );
  }

  return (
    <label className="grid gap-1.5 text-sm font-medium">
      {field.label}
      {field.type === "select" ? (
        <select className="h-9 rounded-lg border border-input bg-card px-3 shadow-xs" name={field.name}
          defaultValue={String(value ?? field.options[0] ?? "")} disabled={disabled} required>
          {field.options.map((option) => <option key={option} value={option}>{option}</option>)}
        </select>
      ) : field.type === "text" ? (
        <Input name={field.name} defaultValue={String(value ?? "")} disabled={disabled}
          maxLength={field.maxLength} required={field.required} />
      ) : (
        <Input name={field.name} type="number" defaultValue={value === undefined ? field.initial : String(value)}
          disabled={disabled} step={field.type === "integer" ? 1 : "any"} min={field.min} required={field.required} />
      )}
      {hint}
    </label>
  );
}

export function KleurLakDialog<Row extends BeheerRij>({ action, fields, label, description, rowLabel, onClose, onSave }: {
  action: KleurLakActie<Row>;
  fields: KleurLakVeld<Row>[];
  label: string;
  description: string;
  rowLabel: (row: Row) => string;
  onClose: () => void;
  onSave: (action: KleurLakActie<Row>, form: FormData) => Promise<void>;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const inFlight = useRef(false);
  const row = action.kind === "create" ? undefined : action.row;
  const deleting = action.kind === "delete";
  const verb = action.kind === "create" ? "toevoegen" : deleting ? "verwijderen" : "wijzigen";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;
    const form = new FormData(event.currentTarget);
    inFlight.current = true;
    setPending(true);
    setError("");
    try {
      await onSave(action, form);
    } catch (error) {
      setError(kleurLakFout(error, "De wijziging is mislukt. Probeer opnieuw."));
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !pending) onClose(); }}>
      <DialogContent showCloseButton={false} className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{label} {verb}</DialogTitle>
          <DialogDescription>
            {deleting && row ? `Wil je ${rowLabel(row)} verwijderen?` : description}
          </DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={submit}>
          {!deleting && (
            <fieldset className="grid gap-3" disabled={pending}>
              {fields.filter((field) => !field.only || field.only === action.kind).map((field) =>
                <Field key={field.name} field={field} row={row} />,
              )}
            </fieldset>
          )}
          {error && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={pending}>Annuleren</Button>
            <Button type="submit" variant={deleting ? "destructive" : "default"} disabled={pending}>
              {deleting ? "Verwijderen" : "Opslaan"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function tekst(form: FormData, name: string) {
  return String(form.get(name) ?? "");
}
