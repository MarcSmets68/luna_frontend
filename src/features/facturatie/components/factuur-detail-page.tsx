import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatBedrag, formatDatum } from "@/lib/format";
import type { FactuurItem, FactuurLijn } from "@/lib/api-client";
import { PakbonFactuurActies } from "./pakbon-factuur-acties";

function DetailField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-[11px] font-semibold tracking-[0.04em] text-muted-foreground uppercase">
        {label}
      </div>
      <div className="text-sm text-foreground">{value || "\u2014"}</div>
    </div>
  );
}

export function FactuurDetailPage({ factuur, lijnen }: { factuur: FactuurItem; lijnen: FactuurLijn[] | null }) {
  return (
    <div>
      <div className="mb-1.5 text-[11px] font-semibold tracking-[0.08em] text-muted-foreground uppercase">
        Facturatie
      </div>
      <div className="mb-6 flex items-baseline justify-between">
        <h1 className="text-[26px] font-bold text-foreground">
          Factuur {factuur.facnr}
        </h1>
        <div className="text-[13px] text-[#5e5e5e]">{formatDatum(factuur.datum)}</div>
      </div>

      <Card className="mb-6">
        <CardContent>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <DetailField label="Factuurnr" value={String(factuur.facnr)} />
            <DetailField label="Datum" value={formatDatum(factuur.datum)} />
            <DetailField label="Stempel" value={factuur.stempel} />
          </div>
        </CardContent>
      </Card>

      <Card className="mb-6">
        <CardContent>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <DetailField label="Klantnr" value={String(factuur.klnr)} />
            <DetailField label="Naam" value={factuur.naam} />
            <DetailField label="Adres" value={factuur.adres} />
            <DetailField label="Postnr" value={factuur.postnr} />
            <DetailField label="Stad" value={factuur.stad} />
          </div>
        </CardContent>
      </Card>

      <Card className="mb-6">
        <CardContent>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <DetailField label="Munt" value={factuur.munt} />
            <DetailField label="Netto bedrag" value={formatBedrag(factuur.nBedrag)} />
            <DetailField label="Recupel" value={factuur.recupelBedrag == null ? "" : formatBedrag(factuur.recupelBedrag)} />
            <DetailField label="BTW-basis bedrag" value={formatBedrag(factuur.bBedrag)} />
            <DetailField label="Totaal BTW" value={formatBedrag(factuur.totBtw)} />
            <DetailField label="Totaal" value={formatBedrag(factuur.totaal)} />
            <DetailField label="Voorschot" value={formatBedrag(factuur.voorschot)} />
          </div>
        </CardContent>
      </Card>

      <section aria-labelledby="factuurlijnen-heading" className="mb-6">
        <h2 id="factuurlijnen-heading" className="mb-3 text-lg font-semibold">Factuurlijnen</h2>
        {lijnen === null ? (
          <p role="alert" className="text-sm text-destructive">Factuurlijnen konden niet worden geladen.</p>
        ) : lijnen.length === 0 ? (
          <p className="text-sm text-muted-foreground">Geen factuurlijnen</p>
        ) : (
          <Table density="compact" mobileLabel="Factuurlijnen" aria-labelledby="factuurlijnen-heading">
            <TableHeader>
              <TableRow>
                <TableHead>Lijnnr</TableHead>
                <TableHead mobileHidden>Artikel</TableHead>
                <TableHead>Omschrijving</TableHead>
                <TableHead className="text-right">Aantal</TableHead>
                <TableHead className="text-right" mobileHidden>Eenheidsprijs</TableHead>
                <TableHead className="text-right" mobileHidden>Korting</TableHead>
                <TableHead className="text-right">Bedrag</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {lijnen.map((lijn) => (
                <TableRow key={lijn.lijnnr}>
                  <TableCell className="font-semibold">{lijn.lijnnr}</TableCell>
                  <TableCell mobileHidden>{lijn.artnr}</TableCell>
                  <TableCell className="whitespace-normal">{lijn.omschrijving}</TableCell>
                  <TableCell className="text-right">{lijn.aantal ?? "—"}</TableCell>
                  <TableCell className="text-right" mobileHidden>{lijn.verkoopprijs == null ? "—" : formatBedrag(lijn.verkoopprijs)}</TableCell>
                  <TableCell className="text-right" mobileHidden>{lijn.korting == null ? "—" : `${lijn.korting}%`}</TableCell>
                  <TableCell className="text-right">{lijn.bedrag == null ? "—" : formatBedrag(lijn.bedrag)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </section>

      <Card className="mb-6">
        <CardContent>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <DetailField label="Vervaldatum" value={formatDatum(factuur.vervaldat)} />
            <DetailField label="Betaald" value={factuur.swBetaald ? "Ja" : "Nee"} />
            <DetailField label="Betaaldatum" value={formatDatum(factuur.bdatum)} />
            <DetailField label="Factuur" value={factuur.swFactuur ? "Ja" : "Nee"} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent>
          <DetailField label="Opmerking" value={factuur.opm} />
        </CardContent>
      </Card>
      {process.env.NEXT_PUBLIC_PAKBON_FACTUUR_ENABLED === "true" && <PakbonFactuurActies key={factuur.facnr} factuur={factuur} />}
    </div>
  );
}
