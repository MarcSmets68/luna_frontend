"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import {
  confirmSikta,
  getSiktaConfiguration,
  previewSikta,
  type SiktaColor,
  type SiktaColorOptions,
  type SiktaColorPart,
  type SiktaDocument,
  type SiktaField,
  type SiktaInput,
  type SiktaOption,
  type SiktaPreview,
  type SiktaResult,
} from "@/lib/api/sikta";
import { ApiError } from "@/lib/api/http";
import { formatBedrag } from "@/lib/format";
import { finishSurface, SIKTA_SETS, siktaLook } from "../lib/appearance";
import { DEFAULT_MODEL, modelSpec, SIKTA_FAMILIES, SIKTA_MODELS } from "../lib/models";
import type { SiktaPart } from "../lib/scene-types";
import { NomaledLogo } from "./nomaled-logo";
import { SiktaViewer } from "./sikta-viewer";
import styles from "./sikta.module.css";

type Draft = Omit<SiktaInput, "aantal" | "korting"> & { aantal: string; korting: string };

const PARTS: { field: SiktaPart; title: string }[] = [
  { field: "coat", title: "Coat" },
  { field: "skirt", title: "Skirt" },
  { field: "body", title: "Heatsink" },
  { field: "hinge", title: "Hinge" },
];

const SPOT_FIELDS: { field: SiktaField; title: string }[] = [
  { field: "ip", title: "IP-waarde" },
  { field: "led", title: "Lichtkleur" },
  { field: "bundel", title: "Stralingsbundel" },
];

const ACCESSORY_FIELDS: { field: SiktaField; title: string }[] = [
  { field: "montage", title: "Bevestiging" },
  { field: "monKleur", title: "Montagekleur" },
  { field: "monExtra", title: "Extra montage" },
  { field: "filter", title: "Filter" },
  { field: "driver", title: "Driver" },
];

const EMPTY_COLOR: SiktaColor = { soort: "", kode: "", afwerking: "", techniek: "" };

const NEW_DRAFT: Draft = { choice: { type: DEFAULT_MODEL }, colors: {}, kleurTbd: false, aantal: "1", korting: "" };

function toInput(draft: Draft): SiktaInput {
  const number = (value: string) => Number(value.replace(",", "."));
  const { aantal, korting, ...rest } = draft;
  return {
    ...rest,
    aantal: number(aantal) || 0,
    ...(korting.trim() === "" ? {} : { korting: number(korting) }),
  };
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : "Er ging iets mis.";
}

export function SiktaConfigurator({
  document,
  lijnnr,
  onClose,
  onSaved,
}: {
  document: SiktaDocument;
  /** Spot line to change; omit for a new configuration. */
  lijnnr?: number;
  onClose: () => void;
  onSaved: (result: SiktaResult) => void;
}) {
  const [draft, setDraft] = useState<Draft | null>(lijnnr === undefined ? NEW_DRAFT : null);
  // Bumped by user changes only; the server's normalisation must not re-preview.
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<{ revision: number; preview: SiktaPreview } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [history, setHistory] = useState<Draft[]>([]);
  const [picked, setPicked] = useState<SiktaPart | null>(null);
  const [copied, setCopied] = useState(false);
  const [heatsinkPicks, setHeatsinkPicks] = useState(0);
  const savingRef = useRef(false);
  const draftRef = useRef(draft);
  const documentRef = useRef(document);
  const groups = useRef(new Map<string, HTMLFieldSetElement>());

  useEffect(() => {
    draftRef.current = draft;
    documentRef.current = document;
  });

  useEffect(() => {
    if (lijnnr === undefined) return;
    let cancelled = false;
    getSiktaConfiguration(documentRef.current, lijnnr).then(
      (configuration) => {
        if (cancelled) return;
        setDraft({
          lijnnr,
          choice: configuration.choice,
          colors: configuration.colors,
          kleurTbd: configuration.kleurTbd,
          aantal: String(configuration.aantal),
          korting: String(configuration.korting),
        });
        if (configuration.onbekendeLijnen.length > 0) {
          setNotice(
            `Deze lijnen in de samenstelling zijn niet herkend en worden vervangen: ${configuration.onbekendeLijnen.join(", ")}.`,
          );
        }
      },
      (cause: unknown) => {
        if (!cancelled) setError(message(cause));
      },
    );
    return () => {
      cancelled = true;
    };
  }, [lijnnr]);

  const loaded = draft !== null;
  useEffect(() => {
    if (!loaded) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      previewSikta(documentRef.current, toInput(draftRef.current!)).then(
        (preview) => {
          if (cancelled) return;
          setResult({ revision, preview });
          setDraft((current) => {
            if (!current) return current;
            const choice = Object.fromEntries(Object.entries(preview.choice).filter(([, value]) => value !== ""));
            return { ...current, choice: { type: DEFAULT_MODEL, ...choice } };
          });
        },
        (cause: unknown) => {
          if (!cancelled) setError(message(cause));
        },
      );
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [revision, loaded]);

  function change(update: (current: Draft) => Draft) {
    if (!draft || saving) return;
    setHistory((previous) => [...previous.slice(-49), draft]);
    setDraft(update(draft));
    setRevision((value) => value + 1);
    setError(null);
  }

  function choose(field: SiktaField, code: string) {
    change((current) => ({ ...current, choice: { ...current.choice, [field]: code } }));
  }

  function chooseColor(part: SiktaColorPart, patch: Partial<SiktaColor>) {
    change((current) => ({
      ...current,
      colors: { ...current.colors, [part]: { ...EMPTY_COLOR, ...current.colors[part], ...patch } },
    }));
  }

  function undo() {
    const previous = history.at(-1);
    if (!previous || saving) return;
    setHistory(history.slice(0, -1));
    setDraft(previous);
    setRevision((value) => value + 1);
    setError(null);
  }

  const preview = result?.preview;
  const fresh = result !== null && result.revision === revision;
  const canConfirm = fresh && preview!.errors.length === 0 && !saving;

  async function confirm() {
    if (!canConfirm || !draft || savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setError(null);
    try {
      onSaved(await confirmSikta(document, toInput(draft), preview!.token));
    } catch (cause) {
      setError(message(cause));
      // Show what changed before the user confirms again.
      if (cause instanceof ApiError && cause.status === 409) setRevision((value) => value + 1);
      savingRef.current = false;
      setSaving(false);
    }
  }

  const choice = useMemo(() => draft?.choice ?? {}, [draft]);
  const label = (field: SiktaField) =>
    preview?.options[field].find((option) => option.code === choice[field])?.label ?? "";
  const model = choice.type || DEFAULT_MODEL;
  const mountLabel = label("montage");
  const look = useMemo(
    () => siktaLook(choice, draft?.colors ?? {}, preview?.colorOptions, mountLabel),
    [choice, draft?.colors, preview?.colorOptions, mountLabel],
  );

  const pick = useCallback((part: SiktaPart) => {
    setPicked(part);
    groups.current.get(part)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, []);

  async function copy() {
    const rows = [...SPOT_FIELDS, ...PARTS, ...ACCESSORY_FIELDS]
      .filter(({ field }) => label(field))
      .map(({ field, title }) => `${title}: ${label(field)}`);
    try {
      await navigator.clipboard.writeText([`Sikta 50 ${preview?.artnr ?? ""}`, ...rows].join("\n"));
      setCopied(true);
    } catch {
      setError("Kopiëren lukt hier niet.");
    }
  }

  function selectField(field: SiktaField, title: string) {
    const options = preview?.options[field] ?? [];
    if (options.length === 0) return null;
    return (
      <label key={field} className={styles.field}>
        {title}
        <select value={choice[field] ?? ""} disabled={saving} onChange={(event) => choose(field, event.target.value)}>
          <option value="">Maak een keuze</option>
          {options.map((option) => (
            <option key={option.code} value={option.code}>{option.label}</option>
          ))}
        </select>
      </label>
    );
  }

  function swatchGroup(field: SiktaPart, title: string) {
    const options = preview?.options[field] ?? [];
    if (options.length === 0) return null;
    const value = choice[field] ?? "";
    return (
      <fieldset
        key={field}
        ref={(element) => {
          if (element) groups.current.set(field, element);
          else groups.current.delete(field);
        }}
        className={`${styles.group} ${picked === field ? styles.on : ""}`}
        disabled={saving}
      >
        <legend className={styles.legend}>
          <b>{title}</b>
          <span>{label(field) || "Maak een keuze"}</span>
        </legend>
        <div className={styles.swatches}>
          {options.map((option) => (
            <Swatch key={option.code} part={field} title={title} option={option}
              checked={value === option.code} onSelect={() => {
                choose(field, option.code);
                if (field === "body") setHeatsinkPicks((count) => count + 1);
              }} />
          ))}
        </div>
        {field !== "body" && value === "80" && preview && (
          <ColorFields title={title} color={draft!.colors[field] ?? EMPTY_COLOR} options={preview.colorOptions}
            disabled={draft!.kleurTbd} onChange={(patch) => chooseColor(field, patch)} />
        )}
      </fieldset>
    );
  }

  return (
    <Dialog open disablePointerDismissal onOpenChange={(open) => { if (!open && !saving) onClose(); }}>
      <DialogContent className="block h-[min(720px,calc(100dvh-2rem))] max-w-[min(1080px,calc(100%-2rem))] overflow-hidden p-0 sm:max-w-[min(1080px,calc(100%-2rem))] [&>[data-slot=dialog-close]]:z-10">
        <div className={styles.root}>
          <header className={styles.header}>
            <NomaledLogo />
            <DialogTitle className={styles.title}>{SIKTA_MODELS[model]?.name ?? "Sikta"}</DialogTitle>
            <p className={styles.code} title="Artikelcode van de gekozen spot">{preview?.artnr}</p>
          </header>
          <div className={styles.stage}>
            <p className={styles.spec}>{modelSpec(model)}</p>
            <SiktaViewer look={look} showBack={heatsinkPicks} onPick={pick} />
            {preview && (
              <section className={styles.summary} aria-label="Voorstel">
                <p>{preview.omschrijving}</p>
                {preview.lines.length > 0 && (
                  <table>
                    <thead>
                      <tr><th>Artikel</th><th>Aantal</th><th>Prijs</th><th>Korting</th><th>Bedrag</th></tr>
                    </thead>
                    <tbody>
                      {preview.lines.map((line) => (
                        <tr key={line.rol}>
                          <td>{line.artnr}<br /><span className={styles.note}>{line.omschrijving}</span></td>
                          <td>{line.aantal}</td>
                          <td>{formatBedrag(line.verkoopprijs)}</td>
                          <td>{line.korting}%</td>
                          <td>{formatBedrag(line.bedrag)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
                {preview.stuklijst.length > 0 && (
                  <details>
                    <summary>Stuklijst van de spot (productie)</summary>
                    <ul className={styles.note}>
                      {preview.stuklijst.map((item, index) => (
                        <li key={index}>{item.aantal} × {item.artnr} {item.omschrijving}</li>
                      ))}
                    </ul>
                  </details>
                )}
                {preview.teVerwijderen.length > 0 && (
                  <p className={styles.note}>
                    Vervangt ook: {preview.teVerwijderen.map((line) => `lijn ${line.lijnnr} (${line.artnr})`).join(", ")}.
                  </p>
                )}
              </section>
            )}
          </div>
          <aside className={styles.aside} aria-busy={!fresh}>
            <div className={styles.options}>
              <p className={`${styles.note} ${styles.heading}`}>
                {lijnnr === undefined ? "Nieuwe samenstelling" : `Samenstelling van lijn ${lijnnr} wijzigen`}
              </p>
              {notice && <p className={styles.note}>{notice}</p>}
              {!preview && !error && <p className={styles.note}>Keuzes laden…</p>}
              <ModelPicker options={preview?.options.type ?? []} value={choice.type ?? ""} disabled={saving}
                onSelect={(code) => choose("type", code)} />
              <div className={`${styles.line} ${styles.sets}`}>
                <b>Combinatie</b>
                <div className={styles.row}>
                {SIKTA_SETS.map((set) => (
                  <button key={set.name} type="button" className={styles.pill}
                    disabled={saving || !preview || !(["coat", "skirt", "hinge"] as const).every((part) =>
                      preview.options[part].some((option) => option.code === set[part]))}
                    onClick={() => change((current) => ({
                      ...current,
                      choice: { ...current.choice, coat: set.coat, skirt: set.skirt, hinge: set.hinge },
                    }))}>
                    {set.name}
                  </button>
                ))}
                </div>
              </div>
              <div className={styles.grid}>{SPOT_FIELDS.map(({ field, title }) => selectField(field, title))}</div>
              <div className={styles.parts}>{PARTS.map(({ field, title }) => swatchGroup(field, title))}</div>
              {preview && preview.colorParts.length > 0 && (
                <label className={styles.note}>
                  <input type="checkbox" checked={draft!.kleurTbd} disabled={saving}
                    onChange={(event) => change((current) => ({ ...current, kleurTbd: event.target.checked }))} />{" "}
                  Speciale kleur nog te bepalen
                </label>
              )}
              <div className={styles.grid}>
                {ACCESSORY_FIELDS.map(({ field, title }) => selectField(field, title))}
                {draft && (
                  <>
                    <label className={styles.field}>
                      Aantal
                      <input inputMode="decimal" value={draft.aantal} disabled={saving}
                        onChange={(event) => change((current) => ({ ...current, aantal: event.target.value }))} />
                    </label>
                    <label className={styles.field}>
                      Korting %
                      <input inputMode="decimal" value={draft.korting} disabled={saving}
                        placeholder={preview ? String(preview.voorgesteldeKorting) : ""}
                        onChange={(event) => change((current) => ({ ...current, korting: event.target.value }))} />
                    </label>
                  </>
                )}
              </div>
            {preview && preview.errors.length > 0 && (
              <ul className={styles.errors} aria-label="Nog te doen">
                {preview.errors.map((item) => (
                  <li key={`${item.code}-${item.field}`}>{item.message}</li>
                ))}
              </ul>
            )}
              <p className={styles.note}>Kleuren op scherm zijn een benadering: vergelijk altijd met een staal.</p>
              <Link href="/beheer/sikta" target="_blank" rel="noopener noreferrer"
                className={`${styles.note} underline underline-offset-2`}>Sikta-stamdata beheren (nieuw tabblad)</Link>
            </div>

            <div className={styles.footer}>
              {error && <p role="alert" className={styles.errors}>{error}</p>}
              <div className={styles.row}>
                <button type="button" className={`${styles.pill} ${styles.primary}`} disabled={!canConfirm} onClick={() => void confirm()}>
                  {saving ? "Bezig…" : lijnnr === undefined ? "Toevoegen" : "Wijzigingen bewaren"}
                </button>
                <button type="button" className={styles.pill} disabled={saving} onClick={onClose}>Annuleren</button>
                <button type="button" className={styles.pill} disabled={history.length === 0 || saving} onClick={undo}>Ongedaan maken</button>
                <button type="button" className={styles.pill} disabled={!preview} onClick={() => void copy()}>
                  {copied ? "Gekopieerd" : "Kopieer keuze"}
                </button>
              </div>
            </div>
          </aside>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Swatch({ part, title, option, checked, onSelect }: {
  part: SiktaPart;
  title: string;
  option: SiktaOption;
  checked: boolean;
  onSelect: () => void;
}) {
  const none = option.code === "00";
  const custom = !none && (option.code === "80" || option.code === "90");
  const surface = finishSurface(part, option.code);
  const background = none ? "transparent" : custom ? "var(--muted)"
    : surface.t === "m"
      ? `linear-gradient(115deg,${surface.c},color-mix(in srgb,${surface.c},#fff 45%) 45%,${surface.c} 70%)`
      : surface.c;
  return (
    <label title={option.label}>
      <input type="radio" name={`sikta-${part}`} aria-label={`${title}: ${option.label}`} checked={checked} onChange={onSelect} />
      <em style={{ background }}>{none ? "geen" : custom ? option.code : ""}</em>
    </label>
  );
}

function ColorFields({ title, color, options, disabled, onChange }: {
  title: string;
  color: SiktaColor;
  options: SiktaColorOptions;
  disabled: boolean;
  onChange: (patch: Partial<SiktaColor>) => void;
}) {
  const codes = color.soort === "SP" ? options.specialPowder : color.soort === "SC" ? options.specialCustom : null;
  const select = (name: string, value: string, items: SiktaOption[], update: (value: string) => void) => (
    <label className={styles.field}>
      {name}
      <select aria-label={`${name} ${title}`} value={value} disabled={disabled} onChange={(event) => update(event.target.value)}>
        <option value="">Kies…</option>
        {items.map((item) => (
          <option key={item.code} value={item.code}>{item.label || item.code}</option>
        ))}
      </select>
    </label>
  );
  return (
    <div className={styles.fields}>
      {select("Kleursoort", color.soort, options.soorten, (soort) => onChange({ soort, kode: "", afwerking: "", techniek: "" }))}
      {codes
        ? select("Kleurcode", color.kode, codes, (kode) => onChange({ kode }))
        : (
          <label className={styles.field}>
            Kleurcode
            <input aria-label={`Kleurcode ${title}`} value={color.kode} disabled={disabled} maxLength={24}
              onChange={(event) => onChange({ kode: event.target.value })} />
          </label>
        )}
      {select("Afwerking", color.afwerking, options.afwerkingen.filter((item) => item.soort === color.soort),
        (afwerking) => onChange({ afwerking, techniek: "" }))}
      {select("Techniek", color.techniek,
        options.technieken.filter((item) => item.afwerking === color.afwerking && item.soorten.includes(color.soort)),
        (techniek) => onChange({ techniek }))}
    </div>
  );
}

function ModelPicker({ options, value, disabled, onSelect }: {
  options: SiktaOption[];
  value: string;
  disabled: boolean;
  onSelect: (code: string) => void;
}) {
  if (options.length === 0) return null;
  const known = new Set(Object.keys(SIKTA_MODELS));
  const groups = [
    ...SIKTA_FAMILIES.map((family) => ({
      title: family.title,
      items: options.filter((option) => SIKTA_MODELS[option.code]?.family === family.id),
    })),
    { title: "Overige", items: options.filter((option) => !known.has(option.code)) },
  ].filter((group) => group.items.length > 0);
  return (
    <>
      {groups.map((group) => (
        <div key={group.title} className={styles.line} role="radiogroup" aria-label={group.title}>
          <b>{group.title}</b>
          <div className={styles.models}>
            {group.items.map((option) => (
              <label key={option.code} title={SIKTA_MODELS[option.code]?.name ?? option.label}>
                <input type="radio" name="sikta-model" aria-label={`Model: ${SIKTA_MODELS[option.code]?.name ?? option.label}`}
                  checked={value === option.code} disabled={disabled} onChange={() => onSelect(option.code)} />
                {option.code}
              </label>
            ))}
          </div>
        </div>
      ))}
    </>
  );
}
