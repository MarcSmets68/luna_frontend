"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { CodeFields, CodeItem, CodeListField, CodeListMetadata, CodeValue } from "../types";

export type CodeListAction = { kind: "create" } | { kind: "edit" | "delete"; item: CodeItem };

function fieldValue(field: CodeListField, item?: CodeItem): CodeValue {
  const value = item?.[field.key];
  if (field.type === "boolean") return value === true;
  if (field.type === "string[]") {
    return Array.from({ length: field.arrayLength ?? 0 }, (_, index) => Array.isArray(value) ? value[index] ?? "" : "");
  }
  return typeof value === "string" ? value : "";
}

export function CodeListDialog({ metadata, action, pending, error, onCancel, onSubmit }: {
  metadata: CodeListMetadata;
  action: CodeListAction;
  pending: boolean;
  error: string;
  onCancel: () => void;
  onSubmit: (fields: CodeFields) => void;
}) {
  const item = action.kind === "create" ? undefined : action.item;
  const fields = metadata.fields.filter((field) =>
    (field.editable || field.key === "kode") &&
    (field.key !== "standaard" || metadata.supportsStandard) &&
    (field.key !== "passief" || metadata.supportsPassief),
  );
  const [values, setValues] = useState<CodeFields>(() => Object.fromEntries(
    fields.map((field) => [field.key, fieldValue(field, item)]),
  ));
  const isDelete = action.kind === "delete";
  const submitted = action.kind === "edit"
    ? Object.fromEntries(fields.filter((field) => field.key !== "kode" &&
      JSON.stringify(values[field.key]) !== JSON.stringify(fieldValue(field, item)))
      .map((field) => [field.key, values[field.key]]))
    : values;
  const unchanged = action.kind === "edit" && Object.keys(submitted).length === 0;

  function setField(key: string, value: CodeValue) {
    setValues((previous) => ({ ...previous, [key]: value }));
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !pending) onCancel(); }}>
      <DialogContent showCloseButton={false} className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isDelete ? "Code verwijderen" : action.kind === "create" ? "Code toevoegen" : "Code wijzigen"}</DialogTitle>
          <DialogDescription>
            {isDelete ? `Wil je code ${item?.kode} uit ${metadata.label} verwijderen?` : metadata.label}
          </DialogDescription>
        </DialogHeader>
        <form className="grid gap-4" onSubmit={(event) => {
          event.preventDefault();
          if (pending || unchanged) return;
          onSubmit(submitted);
        }}>
          {!isDelete && (
            <fieldset disabled={pending} className="grid gap-4">
              {fields.map((field) => {
                const value = values[field.key];
                if (field.type === "boolean") return (
                  <label key={field.key} className="flex items-center gap-2 font-medium">
                    <input type="checkbox" className="size-4 accent-primary" checked={value === true}
                      onChange={(event) => setField(field.key, event.target.checked)} />
                    {field.label}
                  </label>
                );
                if (Array.isArray(value)) return (
                  <fieldset key={field.key} className="grid gap-2 sm:grid-cols-2">
                    <legend className="mb-1 font-medium">{field.label}</legend>
                    {value.map((text, index) => (
                      <label key={index} className="grid gap-1 text-muted-foreground">
                        {field.label} {index + 1}
                        <Input value={text ?? ""} maxLength={field.maxLength}
                          onChange={(event) => setField(field.key, value.map((current, position) => position === index ? event.target.value : current))} />
                      </label>
                    ))}
                  </fieldset>
                );
                return (
                  <label key={field.key} className="grid gap-1.5 font-medium">
                    {field.label}
                    <Input value={typeof value === "string" ? value : ""} maxLength={field.maxLength}
                      required={field.key === "kode"} readOnly={field.key === "kode" && action.kind === "edit"}
                      onChange={(event) => setField(field.key, event.target.value)} />
                  </label>
                );
              })}
            </fieldset>
          )}
          {error && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-destructive">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={pending} onClick={onCancel}>Annuleren</Button>
            <Button type="submit" variant={isDelete ? "destructive" : "default"} disabled={pending || unchanged}>
              {isDelete ? "Verwijderen" : "Opslaan"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
