"use client";

import { qcControlepunten, type QCControlepunt } from "@/lib/api/kleur-lak-beheer";
import { tekst, type KleurLakVeld } from "./kleur-lak-dialogs";
import { KleurLakTabel } from "./kleur-lak-tab";

const velden: KleurLakVeld<QCControlepunt>[] = [
  { name: "profielgroep", label: "Profielgroep", type: "text", key: true, required: true, maxLength: 15 },
  { name: "swComplex", label: "Complex", type: "checkbox", key: true },
  { name: "lijnnr", label: "Lijnnummer", type: "integer", key: true, only: "edit" },
  { name: "omschr", label: "Omschrijving", type: "text", maxLength: 80 },
  { name: "swInfo", label: "Extra info opvragen", type: "checkbox" },
  { name: "insertBeforeLijnnr", label: "Invoegen vóór lijnnummer (optioneel)", type: "integer", only: "create", min: 1,
    hint: "Kies een bestaand lijnnummer in dezelfde profielgroep en complexiteit. Laat leeg om achteraan toe te voegen." },
];

export function QCControlepuntenTab() {
  return (
    <KleurLakTabel title="QC-controlepunten" label="QC-controlepunt" fields={velden}
      description="De server kent nieuwe lijnnummers toe per profielgroep en complexiteit."
      load={qcControlepunten.list} remove={qcControlepunten.remove} save={(row, form) => {
        const fields = { omschr: tekst(form, "omschr"), swInfo: form.has("swInfo") };
        if (row) return qcControlepunten.update(row, fields);
        const before = tekst(form, "insertBeforeLijnnr");
        return qcControlepunten.create({
          profielgroep: tekst(form, "profielgroep").trim(), swComplex: form.has("swComplex"), ...fields,
          ...(before ? { insertBeforeLijnnr: Number(before) } : {}),
        });
      }} />
  );
}
