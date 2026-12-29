"use client";

import { Fragment, useEffect, useId, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2, Settings2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { useUnsavedChanges } from "@/lib/unsaved-changes";
import {
  TITLE_LINE_TEXT_CLASS,
  classifyLineKind,
  flagsForLineKind,
  type LineKind,
} from "@/lib/line-classification";
import {
  createOfflijn,
  getArtikel,
  deleteOfflijn,
  reorderOfflijn,
  updateOfflijn,
  type OfflijnItem,
} from "@/lib/api-client";
import { ArtikelLookupDropdown } from "./artikel-lookup-dropdown";
import { artikelPrefillPatch } from "../lib/artikel-prefill";
import { berekenRegel } from "@/lib/form-price-line";
import type { PrijsContext } from "@/lib/api/pricing";
import { useFormPricing } from "@/components/form-pricing";
import { isSiktaSpot } from "@/features/sikta/lib/is-sikta-spot";

async function lookupArtikel(artnr: string) {
  if (!artnr.trim()) return null;
  try {
    const artikel = await getArtikel(artnr);
    return artikel && !artikel.geblokkeerd ? artikel : null;
  } catch {
    return null;
  }
}

function linePatch(fields: LineFields, patch: Partial<LineFields>): Partial<LineFields> {
  const changesAmount = "artnr" in patch
    ? fields.artnr.trim().toUpperCase() !== patch.artnr?.trim().toUpperCase()
    : "aantal" in patch || "verkoopprijs" in patch || "korting" in patch;
  return {
    ...patch,
    ...("bedrag" in patch ? { vastBedrag: true } :
      changesAmount ? { vastBedrag: false } : {}),
    ...("verkoopprijs" in patch && !("artnr" in patch) ? { handmatigePrijs: true } : {}),
    ...("korting" in patch && !("artnr" in patch) ? { handmatigeKorting: true } : {}),
    ...(fields.artnr !== patch.artnr && "artnr" in patch ? { handmatigePrijs: false, handmatigeKorting: false } : {}),
  };
}
import type { ArtikelLookupItem } from "../lib/actions";

export type LocalLijn = {
  clientId: string;
  artnr: string;
  omschrijving: string;
  omschrijvingOfferte: string;
  aantal: number;
  teLeveren: number;
  verkoopprijs: number;
  brutoVerkoopprijs: number;
  korting: number;
  btwKode: string;
  bedrag: number;
  bruto: number;
  aankoopprijs: number;
  opm: string;
  bestellen: boolean;
  blokkeren: boolean;
  subtotaal: boolean;
  kolomtitel: boolean;
  infolijn: boolean;
  handmatigePrijs?: boolean;
  handmatigeKorting?: boolean;
  vastBedrag?: boolean;
  recupel?: number;
  meerMin?: number;
};

export type LineFields = Omit<LocalLijn, "clientId">;

type OfferteLijnenEditorProps = { pricingContext?: PrijsContext; pricingBedragen?: readonly number[] } & (
  | { mode: "local"; lijnen: LocalLijn[]; onChange: React.Dispatch<React.SetStateAction<LocalLijn[]>>; onAddPendingChange?: (pending: boolean) => void }
  | {
      mode: "persisted";
      offnr: number;
      versie: number;
      lijnen: OfflijnItem[];
      onLijnenChange: (update: (lijnen: OfflijnItem[]) => OfflijnItem[]) => void;
      onConfigureSikta?: (lijnnr: number) => void;
    });

const NEW_LINE_TYPE_OPTIONS: { value: LineKind; label: string }[] = [
  { value: "artikel", label: "Artikellijn" },
  { value: "titel", label: "Titellijn" },
  { value: "subtotaal", label: "Subtotaal" },
  { value: "kolomtitel", label: "Kolomtitel" },
  { value: "infolijn", label: "Infolijn" },
];

const KIND_LABELS: Record<LineKind, string> = {
  artikel: "Artikel",
  titel: "Titel",
  subtotaal: "Subtotaal",
  kolomtitel: "Kolomtitel",
  infolijn: "Infolijn",
};

const SUBTOTAAL_REORDER_ERROR = "Cannot move a subtotaal line upward above the lines it sums";
const SUBTOTAAL_REORDER_UITLEG = "Een subtotaallijn kan niet boven de lijnen komen die ze optelt.";

function reorderErrorMessage(e: unknown): string {
  if (!(e instanceof Error)) return "Er ging iets mis bij het herordenen van de lijn.";
  return e.message.includes(SUBTOTAAL_REORDER_ERROR) ? SUBTOTAAL_REORDER_UITLEG : e.message;
}

function emptyLineFields(): LineFields {
  return {
    artnr: "",
    omschrijving: "",
    omschrijvingOfferte: "",
    aantal: 0,
    teLeveren: 0,
    verkoopprijs: 0,
    brutoVerkoopprijs: 0,
    korting: 0,
    btwKode: "",
    bedrag: 0,
    bruto: 0,
    aankoopprijs: 0,
    opm: "",
    bestellen: false,
    blokkeren: false,
    subtotaal: false,
    kolomtitel: false,
    infolijn: false,
  };
}

function KindBadge({ kind }: { kind: LineKind }) {
  return (
    <span className="inline-flex h-5 w-fit shrink-0 items-center justify-center rounded-4xl bg-muted px-2 py-0.5 text-xs font-medium whitespace-nowrap text-muted-foreground">
      {KIND_LABELS[kind]}
    </span>
  );
}

/**
 * Text/number input for a *persisted* offlijn field. Keeps its own local,
 * uncommitted value while the user is typing (no API call per keystroke -
 * see the "commit on blur" fix for the flicker/data-loss race described in
 * the frontend-tester report) and only calls `onCommit` on blur (or Enter)
 * when the value actually changed. While the user is focused on the field,
 * or while a commit is still pending/failed (unsaved local change), an
 * external `value` prop update (e.g. a server round-trip for another field
 * on the same row, or a reorder replacing the whole list) is NOT applied
 * on top of the local value - avoids clobbering what the user just typed
 * or silently discarding an edit whose save failed. Once not focused and
 * there is no pending/failed edit, the local value re-syncs to `value`.
 */
function PersistedFieldInput({
  value,
  onCommit,
  numeric = false,
  disabled,
  className,
  ariaLabel,
  onPickArtikel,
}: {
  value: string | number;
  onCommit: (value: string | number) => Promise<boolean>;
  numeric?: boolean;
  disabled?: boolean;
  className?: string;
  ariaLabel?: string;
  /**
   * When set, an artikel lookup dropdown is attached to this field. Called
   * once with the full prefill patch when the user picks an artikel.
   */
  onPickArtikel?: (patch: Partial<LineFields>) => Promise<boolean>;
}) {
  const [localValue, setLocalValue] = useState<string | number>(value);
  const [lookupOpen, setLookupOpen] = useState(false);
  // True while a lookup pick is being committed; a blur during that window
  // must not fire a second, artnr-only commit.
  const [picking, setPicking] = useState(false);
  const [focused, setFocused] = useState(false);
  // True while there is a local edit that hasn't been successfully
  // committed yet (either the commit is in flight, or it failed and the
  // user's change is still only held locally).
  const [pendingEdit, setPendingEdit] = useState(false);
  const markSaved = useUnsavedChanges(localValue !== value || pendingEdit);
  // Tracks the last `value` we've synced `localValue` from, so an external
  // prop update can be picked up (adjusted during render, per
  // https://react.dev/learn/you-might-not-need-an-effect#adjusting-some-state-when-a-prop-changes)
  // without a setState-in-effect cascade, and only while the user isn't
  // actively editing/has no unsaved change pending. Deliberately a second
  // piece of state rather than a ref - this project's lint config
  // (react-hooks/refs) forbids reading/writing ref.current during render.
  const [lastSyncedValue, setLastSyncedValue] = useState(value);
  if (!focused && !pendingEdit && lastSyncedValue !== value) {
    setLastSyncedValue(value);
    setLocalValue(value);
  }

  async function pickArtikel(item: ArtikelLookupItem) {
    if (!onPickArtikel) return;
    setLookupOpen(false);
    setLocalValue(item.artnr);
    setPendingEdit(true);
    setPicking(true);
    try {
      const success = await onPickArtikel(artikelPrefillPatch(item));
      if (success) {
        markSaved();
        setPendingEdit(false);
      }
      // On failure: keep pendingEdit and the picked value locally (no clobber).
    } finally {
      setPicking(false);
    }
  }

  async function commitIfChanged() {
    if (picking) return;
    if (localValue === value) {
      setPendingEdit(false);
      return;
    }
    setPendingEdit(true);
    if (onPickArtikel) setPicking(true);
    const artikel = onPickArtikel ? await lookupArtikel(String(localValue)) : null;
    const success = artikel && onPickArtikel
      ? await onPickArtikel(artikelPrefillPatch(artikel))
      : await onCommit(localValue);
    if (onPickArtikel) setPicking(false);
    if (success) {
      markSaved();
      setPendingEdit(false);
    }
    // On failure: keep pendingEdit true and keep showing the user's local
    // value - the parent already surfaces the error message; we must not
    // silently overwrite the unsaved edit with the stale server value.
  }

  const input = (
    <Input
      type={numeric ? "number" : "text"}
      value={localValue}
      disabled={disabled}
      className={className}
      aria-label={ariaLabel}
      onFocus={() => setFocused(true)}
      onBlur={() => {
        setFocused(false);
        setLookupOpen(false);
        void commitIfChanged();
      }}
      onChange={(e) => {
        setLocalValue(numeric ? Number(e.target.value) : e.target.value);
        if (onPickArtikel) setLookupOpen(true);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.currentTarget.blur();
        }
      }}
    />
  );

  if (!onPickArtikel) return input;
  return (
    <div className="relative">
      <ArtikelLookupDropdown
        input={input}
        term={String(localValue)}
        open={lookupOpen}
        onSelect={(item) => void pickArtikel(item)}
        onClose={() => setLookupOpen(false)}
      />
    </div>
  );
}

/** Local-mode artnr input with an artikel lookup dropdown attached. */
function LocalArtnrLookupInput({
  value,
  onFieldChange,
  disabled,
  className,
  ariaLabel,
}: {
  value: string;
  onFieldChange: (patch: Partial<LineFields>) => boolean | Promise<boolean>;
  disabled?: boolean;
  className?: string;
  ariaLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const revision = useRef(0);
  const latestChange = useRef(onFieldChange);
  useEffect(() => { latestChange.current = onFieldChange; }, [onFieldChange]);
  return (
    <div className="relative">
      <ArtikelLookupDropdown
        input={
          <Input
            type="text"
            value={value}
            disabled={disabled}
            className={className}
            aria-label={ariaLabel}
            onBlur={async () => {
              setOpen(false);
              if (!open) return;
              const attempt = ++revision.current;
              const artikel = await lookupArtikel(value);
              if (artikel && attempt === revision.current) {
                void latestChange.current(artikelPrefillPatch(artikel));
              }
            }}
            onChange={(e) => {
              revision.current++;
              void onFieldChange({ artnr: e.target.value });
              setOpen(true);
            }}
          />
        }
        term={value}
        open={open}
        onSelect={(item) => {
          revision.current++;
          // One call with the full patch - sequential per-field calls would
          // each rebuild from the same stale lijnen and clobber each other.
          void onFieldChange(artikelPrefillPatch(item));
          setOpen(false);
        }}
        onClose={() => setOpen(false)}
      />
    </div>
  );
}

/**
 * Renders either a plain, always-immediate-onChange `Input` (local mode -
 * unchanged behaviour, no API calls involved at all) or a `PersistedFieldInput`
 * (persisted mode - commit-on-blur, see above) for one text/number offlijn
 * field, based on `mode`.
 */
function LineField({
  mode,
  fieldKey,
  value,
  onFieldChange,
  numeric = false,
  disabled,
  className,
  ariaLabel,
  artikelLookup = false,
}: {
  mode: "local" | "persisted";
  fieldKey: keyof LineFields;
  value: string | number;
  onFieldChange: (patch: Partial<LineFields>) => boolean | Promise<boolean>;
  numeric?: boolean;
  disabled?: boolean;
  className?: string;
  ariaLabel?: string;
  /** Attach the artikel lookup dropdown (artnr field of artikel rows only). */
  artikelLookup?: boolean;
}) {
  const withLookup = artikelLookup && fieldKey === "artnr";
  if (mode === "local" && withLookup) {
    return (
      <LocalArtnrLookupInput
        value={String(value)}
        onFieldChange={onFieldChange}
        disabled={disabled}
        className={className}
        ariaLabel={ariaLabel}
      />
    );
  }
  if (mode === "persisted") {
    return (
      <PersistedFieldInput
        value={value}
        numeric={numeric}
        disabled={disabled}
        className={className}
        ariaLabel={ariaLabel}
        onCommit={(v) =>
          Promise.resolve(
            onFieldChange({ [fieldKey]: v } as Partial<LineFields>)
          ) as Promise<boolean>
        }
        onPickArtikel={
          withLookup
            ? (patch) => Promise.resolve(onFieldChange(patch)) as Promise<boolean>
            : undefined
        }
      />
    );
  }
  return (
    <Input
      type={numeric ? "number" : "text"}
      value={value}
      disabled={disabled}
      className={className}
      aria-label={ariaLabel}
      onChange={(e) =>
        onFieldChange({
          [fieldKey]: numeric ? Number(e.target.value) : e.target.value,
        } as Partial<LineFields>)
      }
    />
  );
}

function SavedLineStatus() {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setVisible(false), 3000);
    return () => clearTimeout(timer);
  }, []);
  return <span role="status" className="block text-xs font-normal text-muted-foreground">{visible ? "Opgeslagen" : ""}</span>;
}

export function OfferteLijnenEditor(props: OfferteLijnenEditorProps) {
  const detailsId = useId();
  const { mode } = props;
  const latestPersistedLines = useRef(new Map<number, OfflijnItem>());
  const persistedUpdates = useRef(new Map<number, Promise<boolean>>());
  useEffect(() => {
    if (props.mode === "persisted") {
      latestPersistedLines.current = new Map(props.lijnen.map((line) => [line.lijnnr, line]));
    }
  }, [props.mode, props.lijnen]);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [busyKeys, setBusyKeys] = useState<Set<string>>(new Set());
  const reordering = [...busyKeys].some((key) => key.startsWith("move-"));
  function setBusy(key: string, busy: boolean) {
    setBusyKeys((prev) => {
      const next = new Set(prev);
      if (busy) next.add(key);
      else next.delete(key);
      return next;
    });
  }
  const [savedLines, setSavedLines] = useState<Record<string, number>>({});
  function markLineSaved(lijnnr: number) {
    setSavedLines((prev) => ({ ...prev, [lijnnr]: (prev[lijnnr] ?? 0) + 1 }));
  }
  function clearLineSaved(key: string) {
    setSavedLines((prev) => {
      if (!(key in prev)) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }
  const [newLineKind, setNewLineKind] = useState<LineKind>("artikel");
  const [newLineFields, setNewLineFields] = useState<LineFields>(emptyLineFields());
  const [newDeliveryQuantityEdited, setNewDeliveryQuantityEdited] = useState(false);
  const [newPriceIncludesVat, setNewPriceIncludesVat] = useState(false);
  const pricingContext = props.pricingContext ?? { document: "offerte" };
  const newPrice = useFormPricing(pricingContext, [{
    ...newLineFields, vprijs: newLineFields.verkoopprijs, aprijs: newLineFields.aankoopprijs,
  }], newLineKind === "artikel" && newLineFields.artnr !== "");
  const pendingNewArticle = useRef<ReturnType<typeof lookupArtikel> | null>(null);
  const addingLocal = useRef(false);
  const addingPersisted = useRef(false);
  const newLineRevision = useRef(0);
  useUnsavedChanges(JSON.stringify(newLineFields) !== JSON.stringify(emptyLineFields()));
  const [newLineLookupOpen, setNewLineLookupOpen] = useState(false);

  function toggleExpanded(key: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  // ---- local mode helpers ----
  function updateLocal(clientId: string, patch: Partial<LineFields>): boolean {
    if (mode !== "local") return false;
    props.onChange(
      props.lijnen.map((lijn) => (lijn.clientId === clientId ? { ...lijn, ...linePatch(lijn, patch) } : lijn))
    );
    return true;
  }

  function deleteLocal(clientId: string) {
    if (mode !== "local") return;
    props.onChange(props.lijnen.filter((lijn) => lijn.clientId !== clientId));
  }

  function moveLocal(index: number, direction: "up" | "down") {
    if (mode !== "local") return;
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= props.lijnen.length) return;
    const next = [...props.lijnen];
    [next[index], next[targetIndex]] = [next[targetIndex], next[index]];
    props.onChange(next);
  }

  async function addLocal() {
    if (mode !== "local" || addingLocal.current) return;
    addingLocal.current = true;
    props.onAddPendingChange?.(true);
    try {
      const pending = pendingNewArticle.current;
      const artikel = pending && newLineKind === "artikel" ? await pending : null;
      const fields = artikel ? { ...newLineFields, ...linePatch(newLineFields, artikelPrefillPatch(artikel)) } : newLineFields;
      const flags = flagsForLineKind(newLineKind);
      const priced = newLineKind === "artikel" && fields.artnr
        ? await berekenRegel(pricingContext, { ...fields, vastBedrag: false, vprijs: fields.verkoopprijs, aprijs: fields.aankoopprijs, prijsInclusiefBtw: newPriceIncludesVat })
        : undefined;
      const newLijn: LocalLijn = {
        clientId:
          typeof crypto !== "undefined" && "randomUUID" in crypto
            ? crypto.randomUUID()
            : `local-${Date.now()}-${Math.random()}`,
        ...emptyLineFields(),
        ...fields,
        ...flags,
        ...(priced ? { bedrag: fields.vastBedrag ? fields.bedrag : priced.bedrag, verkoopprijs: priced.vprijs } : {}),
        artnr: flags.artnr ?? fields.artnr,
      };
      props.onChange((latest) => [...latest, newLijn]);
      setNewLineFields(emptyLineFields());
      setNewDeliveryQuantityEdited(false);
      setNewPriceIncludesVat(false);
      setNewLineKind("artikel");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Prijsberekening mislukt.");
    } finally {
      addingLocal.current = false;
      props.onAddPendingChange?.(false);
    }
  }

  // ---- persisted mode helpers ----
  async function updatePersisted(lijnnr: number, patch: Partial<LineFields>): Promise<boolean> {
    if (mode !== "persisted") return false;
    setBusy(`update-${lijnnr}`, true);
    setError(null);
    const previous = persistedUpdates.current.get(lijnnr);
    const save = async () => {
      if (previous) await previous;
      try {
        const lijn = latestPersistedLines.current.get(lijnnr);
        const next = lijn ? { ...lijn, ...patch } : undefined;
        const priced = next && ("aantal" in patch || "verkoopprijs" in patch || "korting" in patch)
          ? await berekenRegel(pricingContext, { ...next, vprijs: next.verkoopprijs, aprijs: next.aankoopprijs, totaalRecupel: undefined, handmatigeKorting: true })
          : undefined;
        const updated = await updateOfflijn(props.offnr, props.versie, lijnnr, priced ? {
          ...patch, bedrag: priced.bedrag,
          ...("aantal" in patch && next?.recupel !== undefined ? { totaalRecupel: priced.totaalRecupel } : {}),
        } : patch);
        latestPersistedLines.current.set(lijnnr, updated);
        props.onLijnenChange((latest) => latest.map((l) => (l.lijnnr === lijnnr ? updated : l)));
        markLineSaved(lijnnr);
        return true;
      } catch (e) {
        setError(e instanceof Error ? e.message : "Er ging iets mis bij het opslaan van de lijn.");
        return false;
      }
    };
    const operation = save();
    persistedUpdates.current.set(lijnnr, operation);
    try {
      return await operation;
    } finally {
      if (persistedUpdates.current.get(lijnnr) === operation) {
        persistedUpdates.current.delete(lijnnr);
        setBusy(`update-${lijnnr}`, false);
      }
    }
  }

  async function deletePersisted(lijnnr: number) {
    if (mode !== "persisted") return;
    if (!window.confirm("Lijn verwijderen? Dit kan niet ongedaan worden gemaakt.")) return;
    setBusy(`delete-${lijnnr}`, true);
    setError(null);
    try {
      await deleteOfflijn(props.offnr, props.versie, lijnnr);
      props.onLijnenChange((latest) => latest.filter((l) => l.lijnnr !== lijnnr));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Er ging iets mis bij het verwijderen van de lijn.");
    } finally {
      setBusy(`delete-${lijnnr}`, false);
    }
  }

  async function movePersisted(lijnnr: number, direction: "up" | "down") {
    if (mode !== "persisted") return;
    setBusy(`move-${lijnnr}`, true);
    setError(null);
    try {
      const reordered = await reorderOfflijn(props.offnr, props.versie, lijnnr, direction);
      props.onLijnenChange((latest) => {
        const byId = new Map(latest.map((lijn) => [lijn.lijnnr, lijn]));
        const ordered = reordered.flatMap((lijn) => {
          const current = byId.get(lijn.lijnnr);
          byId.delete(lijn.lijnnr);
          return current ? [current] : [];
        });
        return [...ordered, ...byId.values()];
      });
      markLineSaved(lijnnr);
    } catch (e) {
      setError(reorderErrorMessage(e));
    } finally {
      setBusy(`move-${lijnnr}`, false);
    }
  }

  async function addPersisted() {
    if (mode !== "persisted" || addingPersisted.current) return;
    addingPersisted.current = true;
    setBusy("add", true);
    setError(null);
    try {
      const pending = pendingNewArticle.current;
      const artikel = pending && newLineKind === "artikel" ? await pending : null;
      const fields = artikel ? { ...newLineFields, ...linePatch(newLineFields, artikelPrefillPatch(artikel)) } : newLineFields;
      const flags = flagsForLineKind(newLineKind);
      const { vastBedrag, ...lineFields } = fields;
      const payload = {
        ...lineFields,
        ...flags,
        artnr: flags.artnr ?? fields.artnr,
      };
      const priced = newLineKind === "artikel" && payload.artnr
        ? await berekenRegel(pricingContext, { ...payload, vprijs: payload.verkoopprijs, aprijs: payload.aankoopprijs, prijsInclusiefBtw: newPriceIncludesVat })
        : undefined;
      const created = await createOfflijn(props.offnr, props.versie, priced ? { ...payload, bedrag: vastBedrag ? fields.bedrag : priced.bedrag, verkoopprijs: priced.vprijs } : payload);
      props.onLijnenChange((latest) => [...latest, created]);
      markLineSaved(created.lijnnr);
      setNewLineFields(emptyLineFields());
      setNewDeliveryQuantityEdited(false);
      setNewPriceIncludesVat(false);
      setNewLineKind("artikel");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Er ging iets mis bij het toevoegen van de lijn.");
    } finally {
      addingPersisted.current = false;
      setBusy("add", false);
    }
  }

  type Row = {
    key: string;
    displayLijnnr: number;
    kind: LineKind;
    fields: LineFields;
    isFirst: boolean;
    isLast: boolean;
    upBlocked: boolean;
    downBlocked: boolean;
    onFieldChange: (patch: Partial<LineFields>) => boolean | Promise<boolean>;
    onDelete: () => void;
    onMoveUp: () => void;
    onMoveDown: () => void;
    busy: boolean;
  };

  const rows: Row[] =
    mode === "local"
      ? props.lijnen.map((lijn, index) => ({
          key: lijn.clientId,
          displayLijnnr: (index + 1) * 10,
          kind: classifyLineKind(lijn),
          fields: lijn,
          isFirst: index === 0,
          isLast: index === props.lijnen.length - 1,
          upBlocked: false,
          downBlocked: false,
          onFieldChange: (patch) => updateLocal(lijn.clientId, patch),
          onDelete: () => deleteLocal(lijn.clientId),
          onMoveUp: () => moveLocal(index, "up"),
          onMoveDown: () => moveLocal(index, "down"),
          busy: false,
        }))
      : props.lijnen.map((lijn, index) => ({
          key: String(lijn.lijnnr),
          displayLijnnr: lijn.lijnnr,
          kind: classifyLineKind(lijn),
          fields: lijn,
          isFirst: index === 0,
          isLast: index === props.lijnen.length - 1,
          upBlocked: index > 0 && lijn.subtotaal,
          downBlocked: props.lijnen[index + 1]?.subtotaal ?? false,
          onFieldChange: (patch) => updatePersisted(lijn.lijnnr, patch),
          onDelete: () => deletePersisted(lijn.lijnnr),
          onMoveUp: () => movePersisted(lijn.lijnnr, "up"),
          onMoveDown: () => movePersisted(lijn.lijnnr, "down"),
          busy:
            busyKeys.has(`update-${lijn.lijnnr}`) ||
            busyKeys.has(`delete-${lijn.lijnnr}`) ||
            busyKeys.has(`move-${lijn.lijnnr}`),
        }));

  const isSpecialKind = (kind: LineKind) => kind !== "artikel";
  const actions = (row: Row) => (
    <div className="flex items-center gap-1">
      {mode === "persisted" && props.onConfigureSikta && isSiktaSpot(row.fields.artnr) && (
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-label={`Wijzig Sikta-spot van lijn ${row.displayLijnnr}`}
          title="Sikta-spot wijzigen"
          disabled={row.busy}
          onClick={() => props.onConfigureSikta?.(row.displayLijnnr)}
        >
          <Settings2 />
        </Button>
      )}
      <span title={row.upBlocked ? SUBTOTAAL_REORDER_UITLEG : undefined}>
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-label="Omhoog"
          disabled={row.isFirst || row.upBlocked || row.busy || reordering}
          onClick={row.onMoveUp}
        >
          <ArrowUp />
        </Button>
      </span>
      <span title={row.downBlocked ? SUBTOTAAL_REORDER_UITLEG : undefined}>
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-label="Omlaag"
          disabled={row.isLast || row.downBlocked || row.busy || reordering}
          onClick={row.onMoveDown}
        >
          <ArrowDown />
        </Button>
      </span>
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        aria-label={`Verwijder lijn ${row.displayLijnnr}`}
        disabled={row.busy}
        onClick={row.onDelete}
      >
        <Trash2 />
      </Button>
    </div>
  );

  return (
    <div>
      <Table density="compact" className="md:[&_input]:h-8 md:[&_input]:text-[13px] md:[&_select]:text-[13px]" containerClassName="scroll-pr-48">
        <TableHeader>
          <TableRow>
            <TableHead>Lijnnr</TableHead>
            <TableHead>Type</TableHead>
            <TableHead>Artnr</TableHead>
            <TableHead>Omschrijving (offerte)</TableHead>
            <TableHead>Aantal</TableHead>
            <TableHead>Te leveren</TableHead>
            <TableHead>Vprijs</TableHead>
            <TableHead>Korting</TableHead>
            <TableHead>Bedrag</TableHead>
            <TableHead>Aankoopprijs</TableHead>
            <TableHead />
            <TableHead className="sticky right-0 z-20 bg-muted">Acties</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 ? (
            <TableRow>
              <TableCell colSpan={12} className="text-sm text-muted-foreground">
                Geen lijnen.
              </TableCell>
            </TableRow>
          ) : null}
          {rows.map((row) => {
            const isExpanded = expanded.has(row.key);
            if (isSpecialKind(row.kind)) {
              const highlight = mode === "persisted" && row.kind === "kolomtitel";
              return (
                <TableRow
                  key={row.key}
                  className={highlight ? "bg-green-100 hover:bg-green-200 dark:bg-green-950 dark:hover:bg-green-900" : undefined}
                  onChangeCapture={() => clearLineSaved(row.key)}
                >
                  <TableCell className="font-semibold">
                    {row.displayLijnnr}
                    {savedLines[row.key] && <SavedLineStatus key={savedLines[row.key]} />}
                  </TableCell>
                  <TableCell>
                    <KindBadge kind={row.kind} />
                  </TableCell>
                  <TableCell
                    colSpan={9}
                    className={cn("whitespace-normal", row.kind === "titel" && TITLE_LINE_TEXT_CLASS)}
                  >
                    <LineField
                      mode={mode}
                      fieldKey="omschrijvingOfferte"
                      value={row.fields.omschrijvingOfferte.trim() || row.fields.omschrijving}
                      onFieldChange={row.onFieldChange}
                      ariaLabel={`Omschrijving lijn ${row.displayLijnnr}`}
                      disabled={row.busy}
                    />
                  </TableCell>
                  <TableCell className={cn("sticky right-0 z-10", highlight ? "bg-inherit" : "bg-card")}>
                    {actions(row)}
                  </TableCell>
                </TableRow>
              );
            }

            return (
              <Fragment key={row.key}>
                <TableRow onChangeCapture={() => clearLineSaved(row.key)}>
                  <TableCell className="font-semibold">
                    {row.displayLijnnr}
                    {savedLines[row.key] && <SavedLineStatus key={savedLines[row.key]} />}
                  </TableCell>
                  <TableCell>
                    <KindBadge kind={row.kind} />
                  </TableCell>
                  <TableCell>
                    <LineField
                      mode={mode}
                      fieldKey="artnr"
                      value={row.fields.artnr}
                      onFieldChange={row.onFieldChange}
                      ariaLabel={`Artnr lijn ${row.displayLijnnr}`}
                      disabled={row.busy}
                      className="w-28"
                      artikelLookup={row.kind === "artikel"}
                    />
                  </TableCell>
                  <TableCell className="whitespace-normal">
                    <LineField
                      mode={mode}
                      fieldKey="omschrijvingOfferte"
                      value={row.fields.omschrijvingOfferte}
                      onFieldChange={row.onFieldChange}
                      ariaLabel={`Omschrijving lijn ${row.displayLijnnr}`}
                      disabled={row.busy}
                      className="w-32 sm:w-full"
                    />
                  </TableCell>
                  <TableCell>
                    <LineField
                      mode={mode}
                      fieldKey="aantal"
                      numeric
                      value={row.fields.aantal}
                      onFieldChange={row.onFieldChange}
                      ariaLabel={`Aantal lijn ${row.displayLijnnr}`}
                      disabled={row.busy}
                      className="w-20"
                    />
                  </TableCell>
                  <TableCell>
                    <LineField
                      mode={mode}
                      fieldKey="teLeveren"
                      numeric
                      value={row.fields.teLeveren}
                      onFieldChange={row.onFieldChange}
                      ariaLabel={`Te leveren lijn ${row.displayLijnnr}`}
                      disabled={row.busy}
                      className="w-20"
                    />
                  </TableCell>
                  <TableCell>
                    <LineField
                      mode={mode}
                      fieldKey="verkoopprijs"
                      numeric
                      value={row.fields.verkoopprijs}
                      onFieldChange={row.onFieldChange}
                      ariaLabel={`Vprijs lijn ${row.displayLijnnr}`}
                      disabled={row.busy}
                      className="w-24"
                    />
                  </TableCell>
                  <TableCell>
                    <LineField
                      mode={mode}
                      fieldKey="korting"
                      numeric
                      value={row.fields.korting}
                      onFieldChange={row.onFieldChange}
                      ariaLabel={`Korting lijn ${row.displayLijnnr}`}
                      disabled={row.busy}
                      className="w-20"
                    />
                  </TableCell>
                  <TableCell>
                    <LineField
                      mode={mode}
                      fieldKey="bedrag"
                      numeric
                      value={row.fields.vastBedrag ? row.fields.bedrag : props.pricingBedragen?.[row.displayLijnnr / 10 - 1] ?? row.fields.bedrag}
                      onFieldChange={row.onFieldChange}
                      ariaLabel={`Bedrag lijn ${row.displayLijnnr}`}
                      disabled={row.busy}
                      className="w-24"
                    />
                  </TableCell>
                  <TableCell>
                    <LineField
                      mode={mode}
                      fieldKey="aankoopprijs"
                      numeric
                      value={row.fields.aankoopprijs}
                      onFieldChange={row.onFieldChange}
                      ariaLabel={`Aankoopprijs lijn ${row.displayLijnnr}`}
                      disabled={row.busy}
                      className="w-24"
                    />
                  </TableCell>
                  <TableCell>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => toggleExpanded(row.key)}
                      aria-expanded={isExpanded}
                      aria-controls={`${detailsId}-${row.key}`}
                    >
                      {isExpanded ? "Minder velden" : "Meer velden"}
                    </Button>
                  </TableCell>
                  <TableCell className="sticky right-0 z-10 bg-card">
                    {actions(row)}
                  </TableCell>
                </TableRow>
                <TableRow hidden={!isExpanded} key={`${row.key}-extra`} onChangeCapture={() => clearLineSaved(row.key)}>
                  <TableCell colSpan={12} className="whitespace-normal bg-muted/30">
                    <div id={`${detailsId}-${row.key}`} role="region" aria-label={`Details lijn ${row.displayLijnnr}`} className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                      {isExpanded && <>
                        <label className="text-[11px] font-semibold tracking-[0.04em] text-muted-foreground uppercase">
                          BTW-kode
                          <LineField
                            mode={mode}
                            fieldKey="btwKode"
                            value={row.fields.btwKode}
                            onFieldChange={row.onFieldChange}
                            disabled={row.busy}
                            className="mt-1 font-normal normal-case"
                          />
                        </label>
                        <label className="text-[11px] font-semibold tracking-[0.04em] text-muted-foreground uppercase">
                          Bruto verkoopprijs
                          <LineField
                            mode={mode}
                            fieldKey="brutoVerkoopprijs"
                            numeric
                            value={row.fields.brutoVerkoopprijs}
                            onFieldChange={row.onFieldChange}
                            disabled={row.busy}
                            className="mt-1 font-normal normal-case"
                          />
                        </label>
                        <label className="text-[11px] font-semibold tracking-[0.04em] text-muted-foreground uppercase">
                          Bruto
                          <LineField
                            mode={mode}
                            fieldKey="bruto"
                            numeric
                            value={row.fields.bruto}
                            onFieldChange={row.onFieldChange}
                            disabled={row.busy}
                            className="mt-1 font-normal normal-case"
                          />
                        </label>
                        <label className="text-[11px] font-semibold tracking-[0.04em] text-muted-foreground uppercase">
                          Opmerking
                          <LineField
                            mode={mode}
                            fieldKey="opm"
                            value={row.fields.opm}
                            onFieldChange={row.onFieldChange}
                            disabled={row.busy}
                            className="mt-1 font-normal normal-case"
                          />
                        </label>
                        <label className="mt-1 flex items-center gap-2">
                          <Checkbox
                            checked={row.fields.bestellen}
                            onCheckedChange={() =>
                              row.onFieldChange({ bestellen: !row.fields.bestellen })
                            }
                            disabled={row.busy}
                            aria-label={`Bestellen lijn ${row.displayLijnnr}`}
                          />
                          <span className="text-sm text-foreground">Bestellen</span>
                        </label>
                        <label className="mt-1 flex items-center gap-2">
                          <Checkbox
                            checked={row.fields.blokkeren}
                            onCheckedChange={() =>
                              row.onFieldChange({ blokkeren: !row.fields.blokkeren })
                            }
                            disabled={row.busy}
                            aria-label={`Blokkeren lijn ${row.displayLijnnr}`}
                          />
                          <span className="text-sm text-foreground">Blokkeren</span>
                        </label>
                      </>}
                    </div>
                  </TableCell>
                </TableRow>
              </Fragment>
            );
          })}

          {/* Nieuwe lijn toevoegen */}
          <TableRow>
            <TableCell />
            <TableCell>
              <select
                value={newLineKind}
                onChange={(e) => {
                  const kind = e.target.value as LineKind;
                  setNewLineKind(kind);
                  if (kind !== "artikel") {
                    setNewLineFields((prev) => ({ ...prev, aantal: 0, teLeveren: 0 }));
                    setNewDeliveryQuantityEdited(false);
                  }
                }}
                aria-label="Type nieuwe lijn"
                className="h-8 w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 py-1 text-sm outline-none"
              >
                {NEW_LINE_TYPE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </TableCell>
            {newLineKind === "artikel" ? (
              <>
                <TableCell>
                  <div className="relative">
                    <ArtikelLookupDropdown
                      input={
                        <Input
                          value={newLineFields.artnr}
                          onChange={(e) => {
                            newLineRevision.current++;
                            pendingNewArticle.current = null;
                            setNewLineFields((prev) => ({ ...prev, ...linePatch(prev, { artnr: e.target.value }) }));
                            setNewLineLookupOpen(true);
                          }}
                          onBlur={async (e) => {
                            setNewLineLookupOpen(false);
                            if (!newLineLookupOpen) return;
                            const artnr = e.target.value;
                            const attempt = ++newLineRevision.current;
                            const pending = lookupArtikel(artnr).then((artikel) => (
                              attempt === newLineRevision.current ? artikel : null
                            ));
                            pendingNewArticle.current = pending;
                            const artikel = await pending;
                            if (attempt !== newLineRevision.current) return;
                            if (artikel) {
                              setNewLineFields((prev) => ({
                                ...prev, ...linePatch(prev, artikelPrefillPatch(artikel)),
                              }));
                            }
                            pendingNewArticle.current = null;
                          }}
                          aria-label="Artnr nieuwe lijn"
                          className="w-28"
                        />
                      }
                      term={newLineFields.artnr}
                      open={newLineLookupOpen}
                      onSelect={(item) => {
                        newLineRevision.current++;
                        pendingNewArticle.current = null;
                        setNewLineFields((prev) => ({ ...prev, ...linePatch(prev, artikelPrefillPatch(item)) }));
                        setNewLineLookupOpen(false);
                      }}
                      onClose={() => setNewLineLookupOpen(false)}
                    />
                  </div>
                </TableCell>
                <TableCell className="whitespace-normal">
                  <Input
                    value={newLineFields.omschrijvingOfferte}
                    onChange={(e) =>
                      setNewLineFields((prev) => ({ ...prev, omschrijvingOfferte: e.target.value }))
                    }
                    aria-label="Omschrijving nieuwe lijn"
                  />
                </TableCell>
                <TableCell>
                  <Input
                    type="number"
                    value={newLineFields.aantal}
                    onChange={(e) => {
                      const aantal = Number(e.target.value);
                      setNewLineFields((prev) => ({
                        ...prev,
                        ...linePatch(prev, { aantal, teLeveren: newDeliveryQuantityEdited ? prev.teLeveren : aantal }),
                      }));
                    }}
                    aria-label="Aantal nieuwe lijn"
                    className="w-20"
                  />
                </TableCell>
                <TableCell>
                  <Input
                    type="number"
                    value={newLineFields.teLeveren}
                    onChange={(e) => {
                      const teLeveren = Number(e.target.value);
                      setNewDeliveryQuantityEdited(true);
                      setNewLineFields((prev) => ({ ...prev, teLeveren }));
                    }}
                    aria-label="Te leveren nieuwe lijn"
                    className="w-20"
                  />
                </TableCell>
                <TableCell>
                  <Input
                    type="number"
                    value={newLineFields.verkoopprijs}
                    onChange={(e) =>
                      setNewLineFields((prev) => ({
                        ...prev,
                        ...linePatch(prev, { verkoopprijs: Number(e.target.value) }),
                      }))
                    }
                    aria-label="Vprijs nieuwe lijn"
                    className="w-24"
                  />
                  <label className="whitespace-nowrap"><input type="checkbox" checked={newPriceIncludesVat}
                    onChange={(e) => setNewPriceIncludesVat(e.target.checked)} /> Inclusief BTW</label>
                </TableCell>
                <TableCell>
                  <Input
                    type="number"
                    value={newLineFields.korting}
                    onChange={(e) =>
                      setNewLineFields((prev) => ({ ...prev, ...linePatch(prev, { korting: Number(e.target.value) }) }))
                    }
                    aria-label="Korting nieuwe lijn"
                    className="w-20"
                  />
                </TableCell>
                <TableCell>
                  <Input
                    type="number"
                    value={newLineFields.vastBedrag ? newLineFields.bedrag : newPrice?.result?.regels[0]?.bedrag ?? newLineFields.bedrag}
                    onChange={(e) =>
                      setNewLineFields((prev) => ({ ...prev, ...linePatch(prev, { bedrag: Number(e.target.value) }) }))
                    }
                    aria-label="Bedrag nieuwe lijn"
                    className="w-24"
                  />
                </TableCell>
                <TableCell>
                  <Input
                    type="number"
                    value={newLineFields.aankoopprijs}
                    onChange={(e) =>
                      setNewLineFields((prev) => ({
                        ...prev,
                        aankoopprijs: Number(e.target.value),
                      }))
                    }
                    aria-label="Aankoopprijs nieuwe lijn"
                    className="w-24"
                  />
                </TableCell>
                <TableCell />
              </>
            ) : (
              <TableCell colSpan={9} className="whitespace-normal">
                <Input
                  value={newLineFields.omschrijvingOfferte}
                  onChange={(e) =>
                    setNewLineFields((prev) => ({ ...prev, omschrijvingOfferte: e.target.value }))
                  }
                  aria-label="Omschrijving nieuwe lijn"
                />
              </TableCell>
            )}
            <TableCell className="sticky right-0 z-10 bg-card">
              <Button
                type="button"
                size="sm"
                onClick={mode === "local" ? addLocal : addPersisted}
                disabled={mode === "persisted" && busyKeys.has("add")}
              >
                <Plus />
                Lijn toevoegen
              </Button>
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>

      {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
    </div>
  );
}
