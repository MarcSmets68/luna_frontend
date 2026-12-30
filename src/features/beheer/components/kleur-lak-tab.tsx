"use client";

import { useEffect, useState, type ReactNode } from "react";
import { LockKeyhole, Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  afwerkingen, laktechnieken, ledTypes, technieklever, type Afwerking, type KleurLakLijst, type Laktechniek, type Technieklever,
} from "@/lib/api/kleur-lak-beheer";
import { KleurLakDialog, kleurLakFout, tekst, type BeheerRij, type KleurLakActie, type KleurLakVeld } from "./kleur-lak-dialogs";

type KleurLakTabelProps<Row extends BeheerRij> = {
  title: string;
  label: string;
  description: string;
  fields: KleurLakVeld<Row>[];
  load: () => Promise<KleurLakLijst<Row>>;
  remove: (row: Row) => Promise<unknown>;
  save: (edit: Row | undefined, form: FormData) => Promise<Row>;
};

function format(value: BeheerRij[string] | undefined) {
  if (typeof value === "boolean") return value ? "Ja" : "Nee";
  return value === "" || value == null ? "—" : String(value);
}

export function KleurLakTabel<Row extends BeheerRij>({ title, label, description, fields, load, remove, save }: KleurLakTabelProps<Row>) {
  const [data, setData] = useState<KleurLakLijst<Row>>();
  const [loadError, setLoadError] = useState("");
  const [version, setVersion] = useState(0);
  const [action, setAction] = useState<KleurLakActie<Row>>();
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    load().then(
      (response) => { if (active) setData(response); },
      (error) => { if (active) setLoadError(kleurLakFout(error, "De lijst kon niet worden geladen.")); },
    );
    return () => { active = false; };
  }, [load, version]);

  const canWrite = data?.canWrite === true && data.writable !== false;
  const canDelete = canWrite && data.canDelete !== false;
  const keyFields = fields.filter((field) => field.key);
  const columns = fields.filter((field) => field.only !== "create");
  const rowLabel = (row: Row) => keyFields.map((field) => format(row[field.name])).join(" · ");

  function refresh() {
    setData(undefined);
    setLoadError("");
    setVersion((value) => value + 1);
  }

  function open(next: KleurLakActie<Row>) {
    setNotice("");
    setAction(next);
  }

  async function saveAction(edit: KleurLakActie<Row>, form: FormData) {
    if (!canWrite || (edit.kind === "delete" && !canDelete)) return;
    if (edit.kind === "delete") {
      await remove(edit.row);
      setNotice(`${label} verwijderd.`);
    } else {
      const result = await save(edit.kind === "edit" ? edit.row : undefined, form);
      setNotice(`${label} opgeslagen: ${rowLabel(result)}.`);
    }
    setAction(undefined);
    refresh();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="font-semibold">{title}</h2>
        {data && <p className="text-sm text-muted-foreground">{data.total} {data.total === 1 ? "rij" : "rijen"}</p>}
        <div className="ml-auto">
          {canWrite ? <Button onClick={() => open({ kind: "create" })}><Plus aria-hidden="true" /> {label} toevoegen</Button>
            : data && <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
              <LockKeyhole className="size-3.5" aria-hidden="true" /> Alleen lezen
            </span>}
        </div>
      </div>
      {notice && <p role="status" className="rounded-lg border bg-muted/40 px-3 py-2 text-sm">{notice}</p>}
      {loadError ? (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          {loadError}
          <Button size="sm" variant="outline" onClick={refresh}>Opnieuw proberen</Button>
        </div>
      ) : !data ? <p role="status" className="text-sm text-muted-foreground">Lijst laden…</p> : data.items.length === 0 ? (
        <p className="border-t pt-4 text-sm text-muted-foreground">Deze codelijst is leeg.</p>
      ) : (
        <Table aria-label={title}>
          <TableHeader>
            <TableRow>
              {columns.map((field) => <TableHead key={field.name}>{field.label}</TableHead>)}
              {canWrite && <TableHead className="text-right">Acties</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.items.map((row) => (
              <TableRow key={JSON.stringify(keyFields.map((field) => row[field.name]))}>
                {columns.map((field) => <TableCell key={field.name} className={field.key ? "font-semibold" : undefined}>{format(row[field.name])}</TableCell>)}
                {canWrite && (
                  <TableCell className="whitespace-nowrap text-right">
                    <Button variant="ghost" size="icon-sm" title="Wijzigen" aria-label={`Wijzig ${rowLabel(row)}`}
                      onClick={() => open({ kind: "edit", row })}><Pencil aria-hidden="true" /></Button>
                    {canDelete && <Button variant="ghost" size="icon-sm" title="Verwijderen" aria-label={`Verwijder ${rowLabel(row)}`}
                      onClick={() => open({ kind: "delete", row })}><Trash2 aria-hidden="true" /></Button>}
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      {action && canWrite && (action.kind !== "delete" || canDelete) && <KleurLakDialog action={action} fields={fields} label={label} description={description}
        rowLabel={rowLabel} onClose={() => setAction(undefined)} onSave={saveAction} />}
    </div>
  );
}

const afwerkingVelden: KleurLakVeld<Afwerking>[] = [
  { name: "kleursoort", label: "Kleursoort", type: "text", key: true, required: true, maxLength: 5 },
  { name: "kode", label: "Code", type: "text", key: true, required: true, maxLength: 5 },
  { name: "omschr", label: "Omschrijving", type: "text", maxLength: 30 },
  { name: "standaard", label: "Standaard", type: "checkbox" },
];
const laktechniekVelden: KleurLakVeld<Laktechniek>[] = [
  { name: "kode", label: "Code", type: "text", key: true, required: true, maxLength: 5 },
  { name: "kleurafwerking", label: "Kleurafwerking", type: "text", key: true, required: true, maxLength: 5 },
  { name: "omschr", label: "Omschrijving", type: "text", maxLength: 30 },
  { name: "kleursoort", label: "Kleursoorten", type: "text", maxLength: 25, hint: "Scheid meerdere codes met een komma, bijvoorbeeld RAL,NCS." },
];
const leverancierVelden: KleurLakVeld<Technieklever>[] = [
  { name: "laktechniek", label: "Laktechniek", type: "text", key: true, required: true, maxLength: 5 },
  { name: "kleursoort", label: "Kleursoort", type: "text", key: true, required: true, maxLength: 5 },
  { name: "ledType", label: "LED-type", type: "select", key: true, options: ledTypes },
  { name: "levnr", label: "Leveranciersnummer", type: "integer", key: true, required: true, min: 1 },
  { name: "instelkost", label: "Instelkost", type: "decimal", required: true, initial: 0 },
  { name: "vprijs", label: "Verkoopprijs", type: "decimal", required: true, initial: 0 },
];

export function KleurLakTab({ codelijsten }: { codelijsten: ReactNode }) {
  const [section, setSection] = useState("codes");
  return (
    <Tabs value={section} onValueChange={setSection}>
      <TabsList aria-label="Kleur &amp; Lak">
        <TabsTrigger value="codes">Codelijsten</TabsTrigger>
        <TabsTrigger value="afwerkingen">Kleurafwerkingen</TabsTrigger>
        <TabsTrigger value="laktechnieken">Laktechnieken</TabsTrigger>
        <TabsTrigger value="technieklever">Leveranciersprijzen</TabsTrigger>
      </TabsList>
      <TabsContent key={section} value={section}>
        {section === "codes" && codelijsten}
        {section === "afwerkingen" && (
          <KleurLakTabel title="Kleurafwerkingen" label="Kleurafwerking" fields={afwerkingVelden}
            description="Een nieuwe standaard vervangt alleen de standaard van dezelfde kleursoort."
            load={afwerkingen.list} remove={afwerkingen.remove} save={(row, form) => {
              const omschr = tekst(form, "omschr");
              const standaard = form.has("standaard");
              return row ? afwerkingen.update(row, {
                omschr, ...(standaard !== row.standaard ? { standaard } : {}),
              }) : afwerkingen.create({
                kleursoort: tekst(form, "kleursoort").trim(), kode: tekst(form, "kode").trim(), omschr, standaard,
              });
            }} />
        )}
        {section === "laktechnieken" && (
          <KleurLakTabel title="Laktechnieken" label="Laktechniek" fields={laktechniekVelden}
            description="Geef de afwerkingscode en de bijbehorende kleursoorten op."
            load={laktechnieken.list} remove={laktechnieken.remove} save={(row, form) => {
              const fields = { omschr: tekst(form, "omschr"), kleursoort: tekst(form, "kleursoort") };
              return row ? laktechnieken.update(row, fields) : laktechnieken.create({
                kode: tekst(form, "kode").trim(), kleurafwerking: tekst(form, "kleurafwerking").trim(), ...fields,
              });
            }} />
        )}
        {section === "technieklever" && (
          <KleurLakTabel title="Leveranciersprijzen" label="Leveranciersprijs" fields={leverancierVelden}
            description="Beheer de instelkost en verkoopprijs per laktechniek, kleursoort, LED-type en leverancier."
            load={technieklever.list} remove={technieklever.remove} save={(row, form) => {
              const fields = { instelkost: Number(form.get("instelkost")), vprijs: Number(form.get("vprijs")) };
              return row ? technieklever.update(row, fields) : technieklever.create({
                laktechniek: tekst(form, "laktechniek").trim(), kleursoort: tekst(form, "kleursoort").trim(),
                ledType: ledTypes.find((type) => type === form.get("ledType")) ?? "Geen",
                levnr: Number(form.get("levnr")), ...fields,
              });
            }} />
        )}
      </TabsContent>
    </Tabs>
  );
}
