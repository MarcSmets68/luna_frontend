import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatBedrag, formatDatum } from "@/lib/format";
import { EtiketPdfKnop } from "@/features/bestellingen/components/etiket-pdf-knop";
import { artikelbeheerHref } from "@/features/voorraad/lib/artikelbeheer-navigation";
import type { ArtikelBeschikbaarheid, ArtikelItem } from "@/lib/api-client";

const aantalFormat = new Intl.NumberFormat("nl-BE", { maximumFractionDigits: 3 });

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

function Bouwbaarheid({ beschikbaarheid }: { beschikbaarheid: ArtikelBeschikbaarheid | null }) {
  if (beschikbaarheid && !beschikbaarheid.isSamengesteld) return null;

  const bottlenecks = beschikbaarheid?.componenten.filter((component) => component.isBottleneck) ?? [];
  const legeSiktaBerekening = beschikbaarheid?.siktaUitzonderingToegepast
    && beschikbaarheid.bouwbareEenheden === 999999 && beschikbaarheid.componenten.length === 0;
  return (
    <Card className="mt-6">
      <CardHeader>
        <CardTitle>Bouwbaarheid</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {!beschikbaarheid ? (
          <p role="alert" className="text-sm">De bouwbaarheid kon niet worden geladen.</p>
        ) : (
          <>
            <p className="text-sm">
              {beschikbaarheid.bouwbareEenheden === null || legeSiktaBerekening
                ? "Geen bouwbaar aantal beschikbaar."
                : <><strong>{aantalFormat.format(beschikbaarheid.bouwbareEenheden)}</strong> bouwbaar uit vrije componentvoorraad</>}
            </p>
            {beschikbaarheid.siktaUitzonderingToegepast && (
              <p className="text-sm text-muted-foreground">Sikta Spot: montageonderdelen tellen niet mee.</p>
            )}
            {bottlenecks.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <caption className="pb-2 text-left font-semibold">Beperkende componenten</caption>
                  <thead className="text-muted-foreground">
                    <tr className="border-b">
                      <th scope="col" className="py-2 pr-4">Component</th>
                      <th scope="col" className="py-2 pr-4 text-right">Vrije voorraad</th>
                      <th scope="col" className="py-2 text-right">Norm per eenheid</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bottlenecks.map((component, index) => (
                      <tr key={`${component.componentArtnr}:${index}`} className="border-b last:border-0">
                        <td className="py-2 pr-4">
                          <span className="font-medium">{component.componentArtnr}</span>
                          {component.componentOmschrijving && (
                            <span className="block text-muted-foreground">{component.componentOmschrijving}</span>
                          )}
                        </td>
                        <td className="py-2 pr-4 text-right tabular-nums">{aantalFormat.format(component.componentVoorraad)}</td>
                        <td className="py-2 text-right tabular-nums">{aantalFormat.format(component.benodigdPerEenheid)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <p className="text-sm text-muted-foreground">Geen beperkende componenten gevonden.</p>}
          </>
        )}
      </CardContent>
    </Card>
  );
}

export function ArtikelDetailPage({
  artikel, backHref = "/voorraad", writesEnabled = false, beschikbaarheid,
}: { artikel: ArtikelItem; backHref?: string; writesEnabled?: boolean; beschikbaarheid?: ArtikelBeschikbaarheid | null }) {
  return (
    <div>
      <Link
        href={backHref}
        className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "mb-3 -ml-2.5")}
      >
        <ArrowLeft />
        Terug naar overzicht
      </Link>
      <div className="mb-1.5 text-[11px] font-semibold tracking-[0.08em] text-muted-foreground uppercase">
        Voorraad
      </div>
      <div className="mb-2 flex items-baseline justify-between">
        <h1 className="text-[26px] font-bold text-foreground">{artikel.omschrijvingNl || artikel.artnr}</h1>
        <div className="text-[13px] text-[#5e5e5e]">Artikelnr {artikel.artnr}</div>
      </div>
      <div className="mb-6 flex flex-wrap gap-2">
        {artikel.stock && <Badge variant="secondary">Stock</Badge>}
        {artikel.geblokkeerd && <Badge variant="destructive">Geblokkeerd</Badge>}
        <Link href={artikelbeheerHref("wijzigen", backHref, artikel.artnr)}
          className={buttonVariants({ variant: "outline", size: "sm" })}>
          {writesEnabled ? "Stamdata wijzigen" : "Stamdata bekijken"}
        </Link>
        {writesEnabled && (
          <Link href={artikelbeheerHref("kopie", backHref, artikel.artnr)}
            className={buttonVariants({ variant: "outline", size: "sm" })}>Stamdata kopiëren</Link>
        )}
        <Link className={buttonVariants({ variant: "outline", size: "sm" })} href={`/voorraad/inventaris?${new URLSearchParams({ artnr: artikel.artnr })}`}>Inventaris</Link>
        <EtiketPdfKnop soort="artikel" artnr={artikel.artnr} />
        <EtiketPdfKnop soort="prijs" artnr={artikel.artnr} />
        <Link className={buttonVariants({ variant: "outline", size: "sm" })} href={`/voorraad/correctie?${new URLSearchParams({ artnr: artikel.artnr })}`}>Voorraadcorrectie</Link>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Algemeen</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <DetailField label="Artikelnr" value={artikel.artnr} />
              <DetailField label="Merk" value={artikel.merk} />
              <DetailField label="Groep" value={artikel.groep} />
              <DetailField label="Type" value={artikel.type} />
              <DetailField label="Datum" value={formatDatum(artikel.datum)} />
              <DetailField label="Leverancier nr" value={String(artikel.leverancierNr)} />
              <DetailField label="Barcode" value={artikel.barcode} />
              <DetailField label="Omschrijving (N)" value={artikel.omschrijvingNl} />
              <DetailField label="Omschrijving (F)" value={artikel.omschrijvingFr} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Prijzen</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <DetailField label="Munt" value={artikel.munt} />
              <DetailField label="BTW-kode" value={artikel.btwKode} />
              <DetailField label="Aankoopprijs" value={formatBedrag(artikel.aankoopprijs)} />
              <DetailField label="Verkoopprijs" value={formatBedrag(artikel.verkoopprijs)} />
              <DetailField label="Verkoopprijs incl." value={formatBedrag(artikel.verkoopprijsIncl)} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Voorraadinformatie</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <DetailField label="Voorraad" value={String(artikel.voorraad)} />
              <DetailField label="Min. voorraad" value={String(artikel.voorraadMin)} />
              <DetailField label="Max. voorraad" value={String(artikel.voorraadMax)} />
              <DetailField label="Gewicht" value={String(artikel.gewicht)} />
            </div>
          </CardContent>
        </Card>
      </div>
      {beschikbaarheid !== undefined && <Bouwbaarheid beschikbaarheid={beschikbaarheid} />}
    </div>
  );
}
