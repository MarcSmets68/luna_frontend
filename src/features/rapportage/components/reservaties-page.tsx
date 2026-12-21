"use client";

import Link from "next/link";
import { DataTablePanel } from "@/components/ui/data-table-panel";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getReservaties } from "@/lib/api/rapportage";
import { downloadReservatiesCsv } from "./reservaties-csv";
import {
  ficheLinkClass, leesVoorraadFilter, voorraadGetal, VoorraadFilter, VoorraadOverzicht, VoorraadTotalen,
} from "./voorraad-overzicht";

const columns = [
  "Artikel", "Omschrijving", "Groep", "Voorraad", "Artikel gereserveerd", "Bonregels gereserveerd", "Verschil",
  "Order / regel", "Bondatum", "Klant",
];

export function ReservatiesPage() {
  return (
    <VoorraadOverzicht
      title="Reservaties"
      description="Artikelreservaties en bijbehorende klantorderregels. Bij een klant- of orderfilter telt het bonregeltotaal alleen de getoonde regels."
      filename="reservaties.csv"
      filters={
        <>
          <VoorraadFilter name="artnr" label="Artikelnummer begint met" />
          <VoorraadFilter name="groep" label="Artikelgroep (code)" />
          <VoorraadFilter name="klnr" label="Klantnummer" inputMode="numeric" />
          <VoorraadFilter name="bonnr" label="Ordernummer" inputMode="numeric" />
        </>
      }
      fetchReport={(form) => getReservaties({
        artnr: leesVoorraadFilter(form, "artnr"),
        groep: leesVoorraadFilter(form, "groep"),
        klnr: leesVoorraadFilter(form, "klnr"),
        bonnr: leesVoorraadFilter(form, "bonnr"),
      })}
      downloadReport={downloadReservatiesCsv}
    >
      {(report) => (
        <>
          <VoorraadTotalen items={[
            ["Aantal artikels", report.aantalArtikels],
            ["Aantal bonregels", report.aantalRegels],
            ["Artikel gereserveerd", voorraadGetal(report.totalen.artikelGereserveerd)],
            ["Bonregels gereserveerd", voorraadGetal(report.totalen.bonlijnGereserveerd)],
            ["Verschil", voorraadGetal(report.totalen.verschil)],
          ]} />
          <DataTablePanel title="Artikels en bonregels">
            {report.artikels.length === 0 ? <p>Geen reservaties voor deze selectie.</p> : (
              <Table>
                <TableHeader><TableRow>
                  {columns.map((column, index) => (
                    <TableHead key={column} className={index >= 3 && index <= 6 ? "text-right" : undefined}>
                      {column}
                    </TableHead>
                  ))}
                </TableRow></TableHeader>
                {report.artikels.map((article, index) => (
                  <TableBody key={article.artnr ?? index}>
                    <TableRow className="border-t bg-muted/40 font-medium">
                      <TableCell>
                        {article.artnr
                          ? <Link className={ficheLinkClass} href={`/voorraad/${encodeURIComponent(article.artnr)}`}>{article.artnr}</Link>
                          : "—"}
                      </TableCell>
                      <TableCell>{article.omschrijving ?? "—"}</TableCell>
                      <TableCell>{article.groep ?? "—"}</TableCell>
                      {[article.voorraad, article.gereserveerd, article.bonlijnGereserveerd, article.verschil].map((value, index) => (
                        <TableCell key={columns[index + 3]} className="text-right tabular-nums">{voorraadGetal(value)}</TableCell>
                      ))}
                      <TableCell colSpan={3}>
                        {article.aantalRegels === 1 ? "1 bonregel" : `${article.aantalRegels} bonregels`}
                      </TableCell>
                    </TableRow>
                    {article.regels.map((line) => (
                      <TableRow key={`${line.bonnr}-${line.lijnnr}`}>
                        <TableCell colSpan={5} className="pl-6 text-muted-foreground">
                          Bonregel {line.lijnnr ?? "—"}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">{voorraadGetal(line.gereserveerd)}</TableCell>
                        <TableCell />
                        <TableCell>
                          {line.bonnr !== null && line.bonnr > 0
                            ? <Link className={ficheLinkClass} href={`/orders/${line.bonnr}`}>{line.bonnr}</Link>
                            : line.bonnr ?? "—"}
                        </TableCell>
                        <TableCell>{line.bonDatum ?? "—"}</TableCell>
                        <TableCell>
                          {line.klnr !== null && line.klnr > 0
                            ? <Link className={ficheLinkClass} href={`/klanten/${line.klnr}`}>{line.klnr}{line.klantNaam ? ` ${line.klantNaam}` : ""}</Link>
                            : line.klantNaam ?? "—"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                ))}
              </Table>
            )}
          </DataTablePanel>
        </>
      )}
    </VoorraadOverzicht>
  );
}
