"use client";

import { useEffect, useState } from "react";
import { Download, LockKeyhole, Pencil, Plus, Search, Trash2, TriangleAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ApiError } from "@/lib/api-client";
import { CSV_BOM, CSV_DELIMITER, escapeCsvField } from "@/lib/export/csv";
import { downloadBlob } from "@/lib/export/download";
import { createCodeItem, deleteCodeItem, getCodeItems, updateCodeItem } from "../api";
import { financieelCategory, financieelGeenLeesrecht } from "../financieel";
import { codeKeyFields } from "../types";
import type { CodeFields, CodeItem, CodeListField, CodeListMetadata, CodeListResponse, CodeValue } from "../types";
import { codeArrayLabel, CodeListDialog, type CodeListAction } from "./code-list-dialog";
import { KleurLakTab } from "./kleur-lak-tab";
import { KortingenActiesTab } from "./kortingen-acties-tab";
import { QCControlepuntenTab } from "./qc-controlepunten-tab";

type Category = { key: string; label: string };
const kortingCategory = "kortingen-acties";
const kleurLakCategory = "kleur-lak";
const qcCategory = "qc-controlepunten";
const fixedStatusMessage = "Vaste herstelstatus kan niet verwijderd worden.";
const listWarnings: Record<string, string> = {
  land: "Landen verwijderen is uitgeschakeld tot de databasefase.",
  taal: "Talen verwijderen is uitgeschakeld tot de databasefase.",
  mail_tekst: "Alleen Directie/Beheer kan mailteksten toevoegen of wijzigen. Verwijderen is niet mogelijk.",
  privacy: "Alleen Directie/Beheer kan privacyteksten wijzigen.",
  verkvwde: "Alleen Directie/Beheer kan verkoopsvoorwaarden wijzigen.",
};

function displayValue(value: CodeValue | undefined): string {
  if (Array.isArray(value)) return value.filter(Boolean).join(" · ");
  if (typeof value === "boolean") return value ? "Ja" : "Nee";
  return String(value ?? "");
}

function matchesSearch(item: CodeItem, keyFields: string[], query: string) {
  return [...keyFields.map((key) => item[key]), item.omschr, item.naam, item.omschrijving, item.stad,
    ...(Array.isArray(item.vomschr) ? item.vomschr : []), ...(Array.isArray(item.opm) ? item.opm : [item.opm])]
    .some((value) => (typeof value === "string" || typeof value === "number") && String(value).toLowerCase().includes(query));
}

function exportCsv(metadata: CodeListMetadata, items: CodeItem[]) {
  const columns = metadata.fields.flatMap<{ field: CodeListField; index?: number; label: string }>((field) =>
    field.arrayLength
      ? Array.from({ length: field.arrayLength }, (_, index) => ({
        field, index, label: codeArrayLabel(field, index, metadata.category === "documentteksten"),
      }))
      : [{ field, label: field.label }],
  );
  const header = columns.map(({ label }) => escapeCsvField(label)).join(CSV_DELIMITER);
  const rows = items.map((item) => columns.map(({ field, index }) => {
    const value = item[field.key];
    const cell = Array.isArray(value) && index !== undefined ? value[index] : value;
    return escapeCsvField(displayValue(cell), { numeric: typeof cell === "number" });
  }).join(CSV_DELIMITER));
  const content = [header, ...rows].join("\r\n");
  downloadBlob(new Blob([CSV_BOM, content], { type: "text/csv;charset=utf-8" }), `${metadata.key}.csv`);
}

function CodeCell({ field, item }: { field: CodeListField; item: CodeItem }) {
  const value = item[field.key];
  if (field.key === "standaard" || field.key === "passief") {
    return value === true
      ? <Badge variant={field.key === "standaard" ? "secondary" : "outline"}>{field.label}</Badge>
      : <span className="text-muted-foreground">—</span>;
  }
  const text = displayValue(value);
  if (!text) return <span className="text-muted-foreground">—</span>;
  return field.multiline ? <span className="block max-w-xs truncate">{text.replace(/\s+/g, " ")}</span> : text;
}

function CodeListTable({ metadata }: { metadata: CodeListMetadata }) {
  const [data, setData] = useState<CodeListResponse>();
  const [loadError, setLoadError] = useState("");
  const [version, setVersion] = useState(0);
  const [query, setQuery] = useState("");
  const [action, setAction] = useState<CodeListAction>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    getCodeItems(metadata.key).then(
      (response) => { if (active) setData(response); },
      (error) => {
        if (!active) return;
        if (metadata.category === financieelCategory.key && error instanceof ApiError && error.status === 403) {
          setLoadError(financieelGeenLeesrecht);
        } else {
          setLoadError(error instanceof ApiError && error.backendMessage
            ? error.backendMessage : "De codes konden niet worden geladen.");
        }
      },
    );
    return () => { active = false; };
  }, [metadata.category, metadata.key, version]);

  const canWrite = data?.canWrite === true && data.writable !== false && metadata.canWrite && metadata.writable !== false;
  const canCreate = canWrite && data.canCreate !== false && metadata.canCreate !== false;
  const canDelete = canWrite && data.canDelete !== false && metadata.canDelete !== false;
  const hasRowActions = canWrite && (metadata.supportsUpdate || canDelete);
  const keyFields = codeKeyFields(metadata);
  const search = query.trim().toLowerCase();
  const items = data?.items.filter((item) => !search || matchesSearch(item, keyFields, search)) ?? [];
  const warning = metadata.category === "sikta" && metadata.canDelete === false
    ? "Sikta-stamdata verwijderen is uitgeschakeld tot de databasefase."
    : listWarnings[metadata.key];

  function itemKey(item: CodeItem) {
    const values = keyFields.map((field) => String(item[field]));
    return values.length === 1 ? values[0] : values;
  }

  function open(next: CodeListAction) {
    setError("");
    setNotice("");
    setAction(next);
  }

  async function save(edit: CodeListAction, values: CodeFields) {
    if (!canWrite || pending || (edit.kind === "create" && !canCreate) || (edit.kind === "delete" && !canDelete)) return;
    setPending(true);
    setError("");
    try {
      if (edit.kind === "create") await createCodeItem(metadata.key, values);
      else if (edit.kind === "edit") await updateCodeItem(metadata.key, itemKey(edit.item), values);
      else await deleteCodeItem(metadata.key, itemKey(edit.item));
      setAction(undefined);
      setData(undefined);
      setLoadError("");
      setVersion((current) => current + 1);
      setNotice(edit.kind === "delete" ? "Code verwijderd." : "Code opgeslagen.");
    } catch (error) {
      setError(error instanceof ApiError && error.backendMessage ? error.backendMessage : "De wijziging is mislukt.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-4">
      {warning && (
        <aside className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
          <TriangleAlert aria-hidden="true" className="size-5 shrink-0 text-amber-600" />
          <p>{warning}</p>
        </aside>
      )}
      <div className="flex flex-wrap items-end gap-3">
        <label className="grid w-full gap-1.5 text-sm font-medium sm:w-80">
          Zoek codes
          <span className="relative">
            <Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-muted-foreground" aria-hidden="true" />
            <Input className="pl-9" type="search" value={query} placeholder="Code, naam of omschrijving"
              onChange={(event) => { setQuery(event.target.value); setNotice(""); }} />
          </span>
        </label>
        <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
          {data && !canWrite && (
            <span className="inline-flex items-center gap-1.5 px-2 text-sm text-muted-foreground">
              <LockKeyhole className="size-3.5" aria-hidden="true" /> Alleen lezen
            </span>
          )}
          <Button variant="outline" disabled={!items.length} onClick={() => {
            exportCsv(metadata, items);
            setNotice(`CSV gedownload: ${metadata.key}.csv`);
          }}>
            <Download aria-hidden="true" /> CSV exporteren
          </Button>
          {canCreate && <Button onClick={() => open({ kind: "create" })}><Plus aria-hidden="true" /> Code toevoegen</Button>}
        </div>
      </div>
      {notice && <p role="status" className="rounded-lg border bg-muted/40 px-3 py-2 text-sm">{notice}</p>}
      {loadError ? (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          {loadError}
          <Button size="sm" variant="outline" onClick={() => {
            setLoadError("");
            setVersion((current) => current + 1);
          }}>Opnieuw proberen</Button>
        </div>
      ) : data ? (
        <>
          <p className="text-sm text-muted-foreground">
            {search ? `${items.length} van ${data.total}` : data.total} {data.total === 1 ? "code" : "codes"}
          </p>
          {items.length === 0 ? (
            <p className="border-t pt-4 text-sm text-muted-foreground">
              {search && data.total > 0 ? "Geen codes gevonden voor deze zoekopdracht." : "Deze codelijst is leeg."}
            </p>
          ) : (
            <Table aria-label={metadata.label}>
              <TableHeader>
                <TableRow>
                  {metadata.fields.map((field) => <TableHead key={field.key}>{field.label}</TableHead>)}
                  {hasRowActions && <TableHead className="text-right">Acties</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item) => {
                  const key = itemKey(item);
                  const keyLabel = typeof key === "string" ? key : key.join(" · ");
                  const fixed = metadata.key === "herstelstatus" && item.swVast === true;
                  return (
                    <TableRow key={typeof key === "string" ? key : JSON.stringify(key)}>
                      {metadata.fields.map((field) => (
                        <TableCell key={field.key} className={keyFields.includes(field.key) ? "font-semibold" : undefined}>
                          <CodeCell field={field} item={item} />
                        </TableCell>
                      ))}
                      {hasRowActions && (
                        <TableCell className="text-right">
                          {metadata.supportsUpdate && (
                            <Button variant="ghost" size="icon-sm" title="Wijzigen" aria-label={`Wijzig ${keyLabel}`}
                              onClick={() => open({ kind: "edit", item })}><Pencil aria-hidden="true" /></Button>
                          )}
                          {canDelete && <span title={fixed ? fixedStatusMessage : undefined}>
                            <Button variant="ghost" size="icon-sm" title={fixed ? fixedStatusMessage : "Verwijderen"}
                              aria-label={`Verwijder ${keyLabel}`} disabled={fixed}
                              onClick={() => open({ kind: "delete", item })}><Trash2 aria-hidden="true" /></Button>
                          </span>}
                        </TableCell>
                      )}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </>
      ) : <p role="status" className="border-t pt-4 text-sm text-muted-foreground">Codes laden…</p>}
      {action && canWrite && (action.kind !== "create" || canCreate) && (action.kind !== "delete" || canDelete) && (
        <CodeListDialog metadata={metadata} action={action} pending={pending} error={error}
          onCancel={() => setAction(undefined)} onSubmit={(fields) => save(action, fields)} />
      )}
    </div>
  );
}

export function CodeListPage({ lists, categories, initialCategory, title = "Codelijsten", description = "Raadpleeg en beheer de stamcodes per codelijst." }: {
  lists: CodeListMetadata[];
  categories: Category[];
  initialCategory?: string;
  title?: string;
  description?: string;
}) {
  const [category, setCategory] = useState(initialCategory ?? categories[0]?.key ?? kortingCategory);
  const [selectedLists, setSelectedLists] = useState<Record<string, string>>({});
  const options = lists.filter((list) => list.category === category);
  const selected = options.find((list) => list.key === selectedLists[category]) ?? options[0];
  const codelijsten = selected ? (
    <div className="space-y-4">
      <label className="grid w-full gap-1.5 text-sm font-medium sm:w-80">
        Codelijst
        <select className="h-9 rounded-lg border border-input bg-card px-3 shadow-xs" value={selected.key}
          onChange={(event) => setSelectedLists({ ...selectedLists, [category]: event.target.value })}>
          {options.map((list) => <option key={list.key} value={list.key}>{list.label}</option>)}
        </select>
      </label>
      <CodeListTable key={selected.key} metadata={selected} />
    </div>
  ) : category === financieelCategory.key
    ? <p role="alert" className="text-sm text-destructive">{financieelGeenLeesrecht}</p>
    : <p className="text-sm text-muted-foreground">Er zijn geen codelijsten in deze categorie.</p>;

  return (
    <>
      <PageHeader section="Beheer" title={title}>{description}</PageHeader>
      <Card>
        <CardContent>
          <Tabs value={category} onValueChange={setCategory}>
            <TabsList aria-label="Categorie">
              {categories.map(({ key, label }) => <TabsTrigger value={key} key={key}>{label}</TabsTrigger>)}
              <TabsTrigger value={qcCategory}>QC-controlepunten</TabsTrigger>
              <TabsTrigger value={kortingCategory}>Kortingen &amp; Acties</TabsTrigger>
            </TabsList>
            <TabsContent key={category} value={category}>
              {category === financieelCategory.key && selected && (
                <aside className="mb-4 flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
                  <TriangleAlert aria-hidden="true" className="size-5 shrink-0 text-amber-600" />
                  <p><strong>Let op:</strong> Wijzigingen in deze codelijsten kunnen gevolgen hebben voor de boekhouding, Peppol-facturen, btw-berekeningen en prijzen. Controleer de gevolgen voordat je wijzigingen opslaat.</p>
                </aside>
              )}
              {category === kortingCategory ? <KortingenActiesTab />
                : category === kleurLakCategory ? <KleurLakTab codelijsten={codelijsten} />
                : category === qcCategory ? <QCControlepuntenTab />
                : codelijsten}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </>
  );
}
