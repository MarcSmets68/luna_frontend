"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { codeKeyFields } from "../types";
import type { CodeFields, CodeItem, CodeListField, CodeListMetadata, CodeValue } from "../types";

export type CodeListAction = { kind: "create" } | { kind: "edit" | "delete"; item: CodeItem };

export function codeArrayLabel(field: CodeListField, index: number, localized = false) {
  const language = localized || field.multiline ? ["NL", "FR", "EN", "DE"][index] : undefined;
  return `${field.label} ${language ?? index + 1}`;
}

function isNumeric(field: CodeListField) {
  return field.type === "integer" || field.type === "decimal";
}

function numberError(field: CodeListField, value: number) {
  const { key, type, min, max, exclusiveMin, decimals } = field;
  if (!Number.isFinite(value)) return `${key} is geen geldig getal.`;
  if (type === "integer" && (!Number.isInteger(value) || value < -2147483648 || value > 2147483647)) {
    return `${key} moet een geldig geheel getal zijn.`;
  }
  if (min !== undefined && value < min) return `${key} moet minimaal ${min} zijn.`;
  if (max !== undefined && value > max) return `${key} mag maximaal ${max} zijn.`;
  if (exclusiveMin !== undefined && value <= exclusiveMin) return `${key} moet groter zijn dan ${exclusiveMin}.`;
  if (decimals !== undefined && value !== Number(value.toFixed(decimals))) {
    return `${key} mag maximaal ${decimals} decimalen hebben.`;
  }
}

function fieldValue(field: CodeListField, item?: CodeItem): CodeValue {
  const value = item?.[field.key];
  if (field.type === "boolean") return value === true;
  if (field.type === "string[]") {
    return Array.from({ length: field.arrayLength ?? 0 }, (_, index) => Array.isArray(value) ? value[index] ?? "" : "");
  }
  return typeof value === "string" || typeof value === "number" ? String(value) : "";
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
  const keyFields = codeKeyFields(metadata);
  const isCreate = action.kind === "create";
  const isRequiredOnCreate = (field: CodeListField) =>
    isCreate && (keyFields.includes(field.key) || field.requiredOnCreate);
  const fields = metadata.fields.filter((field) =>
    (keyFields.includes(field.key) || (field.createOnly ? isCreate : field.editable)) &&
    (field.key !== "standaard" || metadata.supportsStandard) &&
    (field.key !== "passief" || metadata.supportsPassief),
  );
  const [values, setValues] = useState<CodeFields>(() => Object.fromEntries(
    fields.map((field) => [field.key, fieldValue(field, item)]),
  ));
  const [validationError, setValidationError] = useState("");
  const isDelete = action.kind === "delete";
  const submitted = Object.fromEntries(fields.flatMap<[string, CodeValue]>((field) => {
    const value = values[field.key];
    if (action.kind === "edit" && (keyFields.includes(field.key) ||
      JSON.stringify(value) === JSON.stringify(fieldValue(field, item)))) return [];
    if (isNumeric(field)) {
      if (value !== "") return [[field.key, Number(value)]];
      if (action.kind === "edit" && metadata.key === "post" && field.key === "boekhouding" && field.type === "integer") {
        return [[field.key, 0]];
      }
      return [];
    }
    return [[field.key, value]];
  }));
  const unchanged = action.kind === "edit" && Object.keys(submitted).length === 0;

  function setField(key: string, value: CodeValue) {
    setValidationError("");
    setValues((previous) => ({ ...previous, [key]: value }));
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !pending) onCancel(); }}>
      <DialogContent showCloseButton={false} className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isDelete ? "Code verwijderen" : action.kind === "create" ? "Code toevoegen" : "Code wijzigen"}</DialogTitle>
          <DialogDescription>
            {isDelete ? `Wil je code ${keyFields.map((key) => item?.[key]).join(" · ")} uit ${metadata.label} verwijderen?` : metadata.label}
          </DialogDescription>
        </DialogHeader>
        <form noValidate className="grid gap-4" onSubmit={(event) => {
          event.preventDefault();
          if (pending || unchanged) return;
          if (!isDelete) {
            if (metadata.key === "munt" && (values.koers === undefined || values.koers === "")) {
              setValidationError("Geef een koers op.");
              return;
            }
            for (const field of fields) {
              if (isRequiredOnCreate(field) && !String(values[field.key] ?? "").trim()) {
                setValidationError(`Geef een waarde op voor ${field.label}.`);
                return;
              }
              const value = submitted[field.key];
              if (!isNumeric(field) || typeof value !== "number") continue;
              const message = numberError(field, value);
              if (message) {
                setValidationError(message);
                return;
              }
            }
            if (!event.currentTarget.reportValidity()) return;
          }
          setValidationError("");
          onSubmit(submitted);
        }}>
          {!isDelete && (
            <fieldset disabled={pending} className="grid gap-4">
              {fields.map((field) => {
                const value = values[field.key];
                if (field.type === "boolean") return (
                  <label key={field.key} className="flex items-center gap-2 font-medium">
                    <input type="checkbox" className="size-4 accent-primary" checked={value === true}
                      disabled={metadata.key === "herstelstatus" && field.key === "swVast" && item?.swVast === true}
                      onChange={(event) => setField(field.key, event.target.checked)} />
                    {field.label}
                  </label>
                );
                if (Array.isArray(value)) {
                  const TranslationInput = field.multiline ? Textarea : Input;
                  return (
                    <fieldset key={field.key} className="grid gap-2 sm:grid-cols-2">
                      <legend className="mb-1 font-medium">{field.label}</legend>
                      {value.map((text, index) => (
                        <label key={index} className="grid gap-1 text-muted-foreground">
                          {codeArrayLabel(field, index, metadata.category === "documentteksten")}
                          <TranslationInput value={text ?? ""} maxLength={field.maxLength}
                            onChange={(event) => setField(field.key, value.map((current, position) => position === index ? event.target.value : current))} />
                        </label>
                      ))}
                    </fieldset>
                  );
                }
                const isKey = keyFields.includes(field.key);
                if (field.multiline && !isKey) return (
                  <label key={field.key} className="grid gap-1.5 font-medium">
                    {field.label}
                    <Textarea value={typeof value === "string" ? value : ""} maxLength={field.maxLength}
                      required={isRequiredOnCreate(field)}
                      onChange={(event) => setField(field.key, event.target.value)} />
                  </label>
                );
                return (
                  <label key={field.key} className="grid gap-1.5 font-medium">
                    {field.label}
                    <Input value={typeof value === "string" ? value : ""} maxLength={field.maxLength}
                      type={isNumeric(field) ? "number" : "text"}
                      step={field.type === "integer" ? "1" : field.type === "decimal" ? (10 ** -(field.decimals ?? 2)).toFixed(field.decimals ?? 2) : undefined}
                      min={field.min}
                      max={field.max}
                      required={isKey || isRequiredOnCreate(field) || (isCreate && metadata.key === "munt" && field.key === "koers")}
                      readOnly={isKey && action.kind === "edit"}
                      onChange={(event) => setField(field.key, event.target.value)} />
                  </label>
                );
              })}
            </fieldset>
          )}
          {(validationError || error) && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-destructive">{validationError || error}</p>}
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
