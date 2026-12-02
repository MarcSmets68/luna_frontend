"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { ArrowLeft, FlaskConical } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { controleerBestelregel, geldigBestelaantal } from "../lakorder-selectie";
import { ONBEKEND, type maakLakordersWerklijsten } from "../lakorder-werklijst";
import { BRON_LABELS, BronBadge } from "./bron-badge";
import { LakorderBestelpreview, type PreviewRegel } from "./lakorder-bestelpreview";

type Werklijsten = ReturnType<typeof maakLakordersWerklijsten>;
type Regel = Werklijsten["teBestellen"][number] | Werklijsten["besteld"][number];

const aantal = new Intl.NumberFormat("nl-BE", { maximumFractionDigits: 20 });

function Datum({ waarde, ontbreekt = ONBEKEND }: { waarde: string | null; ontbreekt?: string }) {
  if (!waarde) return ontbreekt;
  const [jaar, maand, dag] = waarde.split("-");
  return <time dateTime={waarde}>{dag}/{maand}/{jaar}</time>;
}

const filters = [
  { label: "Leverancier", leeg: "Alle leveranciers", waarde: (regel: Regel) => regel.leverancier ?? ONBEKEND },
  { label: "Kleur / techniek / afwerking", leeg: "Alle behandelingen", waarde: (regel: Regel) => regel.kleurTechniekAfwerking ?? ONBEKEND },
  { label: "Bronsoort", leeg: "Alle bronnen", waarde: (regel: Regel) => BRON_LABELS[regel.bron] },
  { label: "Opvolgstatus", leeg: "Alle statussen", waarde: (regel: Regel) => regel.status },
];

function Filter({
  label, leeg, opties, keuze, onChange,
}: {
  label: string;
  leeg: string;
  opties: string[];
  keuze: string;
  onChange: (waarde: string) => void;
}) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-xs font-medium text-muted-foreground">{label}</label>
      <Select
        value={keuze}
        items={[{ value: "", label: leeg }, ...opties.map((optie) => ({ value: optie, label: optie }))]}
        onValueChange={(waarde) => onChange(waarde ?? "")}
      >
        <SelectTrigger id={id} className="w-full"><SelectValue /></SelectTrigger>
        <SelectContent align="start" alignItemWithTrigger={false}>
          <SelectItem value="">{leeg}</SelectItem>
          {opties.map((optie) => <SelectItem key={optie} value={optie}>{optie}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );
}

function Bestelkeuze({
  regel, gegevens, keuze, onChange,
}: {
  regel: Regel;
  gegevens: ReturnType<typeof controleerBestelregel>;
  keuze: string | undefined;
  onChange: (waarde?: string) => void;
}) {
  const id = useId();
  const reden = "reden" in gegevens ? gegevens.reden : undefined;
  const maximum = "maximum" in gegevens ? gegevens.maximum : undefined;
  const gekozen = keuze !== undefined;
  const ongeldig = keuze !== undefined && maximum !== undefined && geldigBestelaantal(keuze, maximum) === null;

  return (
    <>
      <Checkbox
        className="col-start-1 row-start-1 mt-0.5 data-disabled:cursor-not-allowed data-disabled:opacity-50"
        aria-label={`Selecteer ${regel.artnr}`}
        aria-describedby={reden ? `${id}-reden` : undefined}
        checked={gekozen}
        disabled={maximum === undefined}
        onCheckedChange={(checked) => onChange(checked ? maximum : undefined)}
      />
      {reden && <span id={`${id}-reden`} className="col-start-2 whitespace-normal text-xs text-muted-foreground">{reden}</span>}
      {gekozen && maximum !== undefined && (
        <div className="col-start-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
          <label htmlFor={id}>Aantal</label>
          <Input
            id={id}
            inputMode="decimal"
            className="h-7 w-20"
            value={keuze}
            onChange={(event) => onChange(event.target.value)}
            aria-label={`Aantal ${regel.artnr}`}
            aria-invalid={ongeldig}
            aria-describedby={`${id}-maximum`}
          />
          <span id={`${id}-maximum`} className={ongeldig ? "text-destructive" : "text-muted-foreground"}>
            {ongeldig ? `Kies meer dan 0 en maximaal ${maximum}.` : `Max. ${maximum}`}
          </span>
        </div>
      )}
    </>
  );
}

function Werklijst({ regels, opvolgen }: { regels: Regel[]; opvolgen: boolean }) {
  const [keuzes, setKeuzes] = useState<Record<string, string>>({});
  const [selectie, setSelectie] = useState(() => new Map<string, string>());
  const rijen = regels.map((regel) => ({ regel, gegevens: opvolgen ? null : controleerBestelregel(regel) }));
  const gefilterd = rijen.filter(({ regel }) =>
    filters.every(({ label, waarde }) => !keuzes[label] || keuzes[label] === waarde(regel)),
  );
  const previewRegels: PreviewRegel[] = [];
  let geselecteerd = 0;
  for (const { regel, gegevens } of rijen) {
    const keuze = selectie.get(regel.id);
    if (keuze === undefined || !gegevens || !("maximum" in gegevens)) continue;
    geselecteerd++;
    const aantal = geldigBestelaantal(keuze, gegevens.maximum);
    if (aantal !== null) {
      const { leverancier, afwerking } = gegevens;
      previewRegels.push({ ...regel, leverancier, afwerking, aantal });
    }
  }
  const verborgen = geselecteerd - gefilterd.filter(({ regel, gegevens }) =>
    gegevens && "maximum" in gegevens && selectie.has(regel.id),
  ).length;
  const ongeldigeSelectie = previewRegels.length !== geselecteerd;

  function wijzigSelectie(id: string, waarde?: string) {
    setSelectie((vorige) => {
      const volgende = new Map(vorige);
      if (waarde === undefined) volgende.delete(id);
      else volgende.set(id, waarde);
      return volgende;
    });
  }

  return (
    <>
      <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {filters.map(({ label, leeg, waarde }) => (
          <Filter
            key={label}
            label={label}
            leeg={leeg}
            opties={[...new Set(regels.map(waarde))].sort((a, b) => a.localeCompare(b, "nl-BE"))}
            keuze={keuzes[label] ?? ""}
            onChange={(keuze) => setKeuzes((vorige) => ({ ...vorige, [label]: keuze }))}
          />
        ))}
      </div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {gefilterd.length} {gefilterd.length === 1 ? "regel" : "regels"}
        </p>
        {!opvolgen && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-muted-foreground" aria-live="polite">
              {geselecteerd} geselecteerd{verborgen > 0 ? ` (${verborgen} buiten de filters)` : ""}
            </span>
            {geselecteerd > 0 && (
              <Button size="sm" variant="ghost" onClick={() => setSelectie(new Map())}>Wis selectie</Button>
            )}
            <LakorderBestelpreview regels={previewRegels} disabled={!geselecteerd || ongeldigeSelectie} />
            {ongeldigeSelectie && <p role="status" className="text-sm text-destructive">Pas de ongeldige aantallen aan.</p>}
          </div>
        )}
      </div>
      {gefilterd.length === 0 ? (
        <p className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
          {regels.length ? "Geen regels voor de gekozen filters." : "Geen regels in deze werklijst."}
        </p>
      ) : (
        <Table mobileLabel={opvolgen ? "Besteld, op te volgen" : "Te bestellen"}>
          <TableHeader>
            <TableRow>
              <TableHead scope="col">Artikel</TableHead>
              <TableHead scope="col" mobileHidden>Bron / referentie</TableHead>
              <TableHead scope="col" mobileHidden>Leverancier</TableHead>
              <TableHead scope="col" mobileHidden>Behandeling</TableHead>
              <TableHead scope="col" mobileHidden className="text-right">Open saldo</TableHead>
              {opvolgen ? (
                <>
                  <TableHead scope="col" mobileHidden>Bestellingsdatum</TableHead>
                  <TableHead scope="col" mobileHidden aria-sort="ascending">Beloofde levering</TableHead>
                  <TableHead scope="col" mobileHidden>Externe stap</TableHead>
                </>
              ) : <TableHead scope="col" mobileHidden aria-sort="ascending">Productiedeadline</TableHead>}
              <TableHead scope="col">Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {gefilterd.map(({ regel, gegevens }) => (
              <TableRow key={regel.id}>
                <TableCell>
                  <div className={gegevens ? "grid grid-cols-[auto_1fr] items-start gap-x-3 gap-y-1" : undefined}>
                    <div className={gegevens ? "col-start-2 row-start-1" : undefined}>
                      <span className="font-medium text-foreground">{regel.artnr}</span>
                      <span className="block text-xs text-muted-foreground">{regel.omschrijving}</span>
                    </div>
                    {gegevens && (
                      <Bestelkeuze
                        regel={regel}
                        gegevens={gegevens}
                        keuze={selectie.get(regel.id)}
                        onChange={(waarde) => wijzigSelectie(regel.id, waarde)}
                      />
                    )}
                  </div>
                </TableCell>
                <TableCell mobileHidden>
                  <BronBadge bron={regel.bron} />
                  {regel.bron !== "min-max-voorraad" && (
                    <span className="mt-1 block text-xs text-muted-foreground">{regel.bronreferentie ?? ONBEKEND}</span>
                  )}
                  {"relatieTotKlantorderregel" in regel && regel.relatieTotKlantorderregel === null && (
                    <span className="block text-xs text-muted-foreground">Relatie tot orderregel: {ONBEKEND}</span>
                  )}
                  {"inkoopreferentie" in regel && regel.inkoopreferentie && (
                    <span className="block text-xs text-muted-foreground">Inkoop: {regel.inkoopreferentie}</span>
                  )}
                </TableCell>
                <TableCell mobileHidden>{regel.leverancier ?? ONBEKEND}</TableCell>
                <TableCell mobileHidden className="whitespace-normal">
                  {regel.behandeling ?? ONBEKEND}
                  {regel.kleurTechniekAfwerking !== regel.behandeling && (
                    <span className="block text-xs text-muted-foreground">{regel.kleurTechniekAfwerking ?? ONBEKEND}</span>
                  )}
                </TableCell>
                <TableCell mobileHidden className="text-right">
                  {regel.openSaldo === null ? ONBEKEND : aantal.format(regel.openSaldo)}
                </TableCell>
                {"bestellingsdatum" in regel ? (
                  <>
                    <TableCell mobileHidden><Datum waarde={regel.bestellingsdatum} /></TableCell>
                    <TableCell mobileHidden>
                      <Datum waarde={regel.beloofdeLeverdatum} ontbreekt="Niet bevestigd" />
                    </TableCell>
                    <TableCell mobileHidden>{regel.externeStap ?? ONBEKEND}</TableCell>
                  </>
                ) : <TableCell mobileHidden><Datum waarde={regel.productiedeadline} /></TableCell>}
                <TableCell>
                  <Badge variant={regel.status === "Levering te laat" ? "destructive" : "outline"}>
                    {regel.status}
                  </Badge>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </>
  );
}

export function LakorderWerklijst({ werklijsten }: { werklijsten: Werklijsten | null }) {
  return (
    <>
      <PageHeader section="Productie" title="Lakorders opvolgen">
        <Link href="/lakproduktie" className="inline-flex items-center gap-1.5 text-primary underline-offset-4 hover:underline">
          <ArrowLeft aria-hidden="true" className="size-4" />
          Terug naar Lakproduktie
        </Link>
      </PageHeader>
      <p className="mb-4 flex items-start gap-2 rounded-lg border border-border bg-card px-4 py-3 text-sm text-muted-foreground">
        <FlaskConical aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
        <span>
          <strong className="font-semibold text-foreground">Alleen-lezen proef via LunaNew.</strong>{" "}
          Selectie is alleen voor een preview; bestellen kan niet. De lijsten bevestigen niet of een behoefte of bestelling nog openstaat.
        </span>
      </p>
      {werklijsten ? (
        <Tabs defaultValue="te-bestellen">
          <TabsList aria-label="Lakorders">
            <TabsTrigger value="te-bestellen">Te bestellen</TabsTrigger>
            <TabsTrigger value="besteld">Besteld, op te volgen</TabsTrigger>
          </TabsList>
          <TabsContent value="te-bestellen" keepMounted>
            <Werklijst regels={werklijsten.teBestellen} opvolgen={false} />
          </TabsContent>
          <TabsContent value="besteld" keepMounted>
            <Werklijst regels={werklijsten.besteld} opvolgen />
          </TabsContent>
        </Tabs>
      ) : (
        <p role="alert" className="rounded-xl border border-destructive/50 bg-card p-6 text-sm text-destructive">
          Lakorders konden niet worden geladen. Probeer de pagina opnieuw te laden.
        </p>
      )}
    </>
  );
}
