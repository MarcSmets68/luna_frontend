"use client";

import Link from "next/link";
import { DataTablePanel } from "@/components/ui/data-table-panel";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getInventarisverschillen } from "@/lib/api/rapportage";
import { downloadInventarisverschillenCsv, INVENTARIS_TOTALEN } from "./inventarisverschillen-csv";
import {
  ficheLinkClass, leesVoorraadFilter, voorraadGetal, VoorraadFilter, VoorraadOverzicht, VoorraadTotalen,
} from "./voorraad-overzicht";

const percentages = [["percAantal", "% Aantal"], ["percWaarde", "% Waarde"]] as const;

export function InventarisverschillenPage() {
  return (
    <VoorraadOverzicht
      title="Inventarisverschillen"
      description="Vergelijk geboekte voorraad met het totaal van de tellingen. Het verschil is voorraad min geteld; het waardeverschil gebruikt de aankoopprijs zonder valutaconversie."
      filename="inventarisverschillen.csv"
      filters={
        <>
          <VoorraadFilter name="groep" label="Artikelgroep (code)" />
          <VoorraadFilter name="artnr" label="Artikelnummer of omschrijving" />
          <VoorraadFilter name="minPercAantal" label="Min. % Aantal" inputMode="decimal" />
          <VoorraadFilter name="minPercWaarde" label="Min. % Waarde" inputMode="decimal" />
          <label className="flex min-h-8 items-center gap-2 text-sm font-medium">
            <input type="checkbox" name="alleenVerschillen" className="size-4 accent-primary" />
            Alleen verschillen
          </label>
        </>
      }
      fetchReport={(form) => getInventarisverschillen({
        groep: leesVoorraadFilter(form, "groep"),
        artnr: leesVoorraadFilter(form, "artnr"),
        minPercAantal: leesVoorraadFilter(form, "minPercAantal").replace(",", "."),
        minPercWaarde: leesVoorraadFilter(form, "minPercWaarde").replace(",", "."),
        alleenVerschillen: form.has("alleenVerschillen"),
      })}
      downloadReport={downloadInventarisverschillenCsv}
    >
      {(report) => (
        <>
          <VoorraadTotalen items={[
            ["Aantal lijnen", report.aantalLijnen],
            ...INVENTARIS_TOTALEN.map(([key, label]) => [label, voorraadGetal(report.totalen[key])] as const),
          ]} />
          <DataTablePanel title="Getelde artikels">
            {report.regels.length === 0 ? <p>Geen getelde artikels voor deze selectie.</p> : (
              <Table>
                <TableHeader><TableRow>
                  {["Groep", "Artnr", "Omschrijving"].map((label) => <TableHead key={label}>{label}</TableHead>)}
                  {[...INVENTARIS_TOTALEN, ...percentages].map(([key, label]) => (
                    <TableHead key={key} className="text-right">{label}</TableHead>
                  ))}
                  <TableHead>Tellers</TableHead>
                </TableRow></TableHeader>
                <TableBody>
                  {report.regels.map((row, index) => (
                    <TableRow key={row.artnr ?? index}>
                      <TableCell>{row.groep ?? "—"}</TableCell>
                      <TableCell>
                        {row.artnr
                          ? <Link className={ficheLinkClass} href={`/voorraad/${encodeURIComponent(row.artnr)}`}>{row.artnr}</Link>
                          : "—"}
                      </TableCell>
                      <TableCell>{row.omschrijving ?? "—"}</TableCell>
                      {INVENTARIS_TOTALEN.map(([key]) => (
                        <TableCell key={key} className="text-right tabular-nums">{voorraadGetal(row[key])}</TableCell>
                      ))}
                      {percentages.map(([key]) => (
                        <TableCell key={key} className="text-right tabular-nums">{voorraadGetal(row[key], " %")}</TableCell>
                      ))}
                      <TableCell>{row.tellers ?? "—"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </DataTablePanel>
        </>
      )}
    </VoorraadOverzicht>
  );
}
