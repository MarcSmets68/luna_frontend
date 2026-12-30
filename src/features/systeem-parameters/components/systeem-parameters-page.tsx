"use client";

import { useState, type FormEvent } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { Textarea } from "@/components/ui/textarea";
import { ApiError, updateSysteemParameters } from "@/lib/api-client";
import { useUnsavedChanges } from "@/lib/unsaved-changes";
import type {
  SysteemParameterChanges,
  SysteemParameterField,
  SysteemParameters,
} from "../types";

type Draft = Record<string, string | boolean>;
type Feedback = { type: "error" | "success"; message: string };

function collectChanges(parameters: SysteemParameters, draft: Draft) {
  const changes: SysteemParameterChanges = {};
  let invalidField: SysteemParameterField | undefined;

  if (parameters.canWrite) {
    for (const { velden } of parameters.groepen) {
      for (const field of velden) {
        if (field.readOnly || !Object.hasOwn(draft, field.name)) continue;
        const value = draft[field.name];
        const original = parameters.waarden[field.name];
        if (field.type === "integer" || field.type === "decimal") {
          if (value === "" && original == null) continue;
          const number = Number(value);
          if (value === "" || !Number.isFinite(number)
            || (field.type === "integer" && !Number.isInteger(number))) {
            invalidField ??= field;
          } else if (number !== original) {
            changes[field.name] = number;
          }
        } else if (value !== (field.type === "string" ? original ?? "" : original)) {
          changes[field.name] = value;
        }
      }
    }
  }

  return { changes, invalidField };
}

function saveErrorMessage(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 400) return error.backendMessage ?? "Controleer de opgegeven waarden.";
    if (error.status === 403) return error.backendMessage ?? "Je mag deze systeemparameters niet wijzigen.";
    if (error.status === 409) return error.backendMessage ?? "De systeemparameters worden elders gewijzigd. Probeer het opnieuw.";
  }
  return "De systeemparameters konden niet worden opgeslagen. Probeer het opnieuw.";
}

function ParameterInput({ field, value, readOnly, pending, onChange }: {
  field: SysteemParameterField;
  value: string | number | boolean | null | undefined;
  readOnly: boolean;
  pending: boolean;
  onChange: (value: string | boolean) => void;
}) {
  const id = `systeem-parameter-${field.name}`;
  const props = { id, disabled: readOnly || pending };

  return (
    <div className={`grid content-start gap-2 rounded-lg border p-3 ${field.multiline ? "sm:col-span-2" : ""}`}>
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={id} className="text-sm font-medium">{field.label}</label>
        {readOnly && <Badge variant="outline">Alleen-lezen</Badge>}
      </div>
      {field.type === "boolean" ? (
        <Checkbox {...props} checked={value === true} indeterminate={value == null} onCheckedChange={onChange} />
      ) : field.multiline ? (
        <Textarea {...props} rows={4} maxLength={field.maxLength} value={String(value ?? "")}
          onChange={(event) => onChange(event.target.value)} />
      ) : (
        <Input {...props} type={field.type === "string" ? "text" : "number"}
          step={field.type === "integer" ? 1 : field.type === "decimal" ? "any" : undefined}
          maxLength={field.maxLength} value={String(value ?? "")} onChange={(event) => onChange(event.target.value)} />
      )}
    </div>
  );
}

export function SysteemParametersPage({ initialParameters }: { initialParameters: SysteemParameters }) {
  const [parameters, setParameters] = useState(initialParameters);
  const [draft, setDraft] = useState<Draft>({});
  const [search, setSearch] = useState("");
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const query = search.trim().toLowerCase();
  const groups = parameters.groepen.map((group) => ({
    ...group,
    velden: group.velden.filter(({ name, label }) =>
      name.toLowerCase().includes(query) || label.toLowerCase().includes(query)),
  })).filter((group) => group.velden.length > 0);
  const { changes, invalidField } = collectChanges(parameters, draft);
  const changeCount = Object.keys(changes).length;
  const dirty = changeCount > 0 || !!invalidField;
  useUnsavedChanges(dirty);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!parameters.canWrite || !dirty || pending) return;
    if (invalidField) {
      const type = invalidField.type === "integer" ? "een geheel getal" : "een getal";
      setFeedback({ type: "error", message: `${invalidField.label}: geef ${type} op.` });
      return;
    }

    setPending(true);
    setFeedback(null);
    try {
      setParameters(await updateSysteemParameters(changes));
      setDraft({});
      setFeedback({ type: "success", message: "Systeemparameters opgeslagen." });
    } catch (error) {
      setFeedback({ type: "error", message: saveErrorMessage(error) });
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <PageHeader section="Systeem" title="Systeemparameters">
        Raadpleeg en beheer de actieve systeemparameters.
      </PageHeader>
      <form onSubmit={save} noValidate className="space-y-4">
        <Card className="sticky top-0 z-10">
          <CardContent className="space-y-3">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="grid w-full gap-1.5 sm:w-80">
                <label htmlFor="systeem-parameter-search" className="text-sm font-medium">Zoek parameters</label>
                <Input id="systeem-parameter-search" type="search" placeholder="Zoek op label of veldnaam"
                  value={search} onChange={(event) => setSearch(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") event.preventDefault();
                  }} />
              </div>
              {parameters.canWrite ? (
                <div className="flex items-center gap-2">
                  <Button type="button" variant="outline" disabled={!dirty || pending} onClick={() => {
                    setDraft({});
                    setFeedback(null);
                  }}>Annuleren</Button>
                  <Button type="submit" disabled={!dirty || pending}>{pending ? "Opslaan…" : "Opslaan"}</Button>
                </div>
              ) : <p className="text-sm text-muted-foreground">Je kunt deze systeemparameters bekijken, maar niet wijzigen.</p>}
            </div>
            {groups.length > 0 && (
              <nav aria-label="Parametergroepen" className="flex flex-wrap gap-x-4 gap-y-2 border-t pt-3 text-sm">
                {groups.map((group) => (
                  <a key={group.key} href={`#systeem-parameters-${group.key}`}
                    className="font-medium text-primary underline-offset-4 hover:underline">{group.label}</a>
                ))}
              </nav>
            )}
            {feedback && (
              <p role={feedback.type === "error" ? "alert" : "status"}
                className={feedback.type === "error" ? "text-sm text-destructive" : "text-sm text-foreground"}>
                {feedback.message}
              </p>
            )}
          </CardContent>
        </Card>
        {groups.length === 0 && (
          <p role="status" className="text-sm text-muted-foreground">
            {query ? "Geen systeemparameters gevonden." : "Er zijn geen systeemparameters beschikbaar."}
          </p>
        )}
        {groups.map((group) => (
          <Card key={group.key} id={`systeem-parameters-${group.key}`} className="scroll-mt-52">
            <CardHeader><CardTitle><h2>{group.label}</h2></CardTitle></CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              {group.velden.map((field) => {
                const readOnly = !parameters.canWrite || field.readOnly;
                return (
                  <ParameterInput key={field.name} field={field} readOnly={readOnly} pending={pending}
                    value={readOnly ? parameters.waarden[field.name] : draft[field.name] ?? parameters.waarden[field.name]}
                    onChange={(value) => {
                      if (readOnly || pending) return;
                      setDraft((previous) => ({ ...previous, [field.name]: value }));
                      setFeedback(null);
                    }} />
                );
              })}
            </CardContent>
          </Card>
        ))}
      </form>
    </>
  );
}
