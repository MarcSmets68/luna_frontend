"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Plus, Trash2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import {
  ApiError,
  createBestelorder,
  type CreateBestelorderLijnInput,
} from "@/lib/api-client";
import { useGuardedRouter, useUnsavedChanges } from "@/lib/unsaved-changes";
import { withOverviewContext } from "@/lib/overview-navigation";

type DraftLine = {
  id: number;
  artnr: string;
  omschrijving: string;
  aantal: string;
  vprijs: string;
  korting: string;
  levDatum: string;
  bonnr: string;
  blijnnr: string;
  volgnr: string;
  opm: string;
};

function createEmptyLine(id: number): DraftLine {
  return {
    id,
    artnr: "",
    omschrijving: "",
    aantal: "1",
    vprijs: "0",
    korting: "0",
    levDatum: "",
    bonnr: "",
    blijnnr: "",
    volgnr: "",
    opm: "",
  };
}

export function BestellingCreatePage({
  returnHref = "/bestellingen",
}: {
  returnHref?: string;
}) {
  const router = useGuardedRouter();
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);
  const [levnr, setLevnr] = useState("");
  const [datum, setDatum] = useState(() => new Date().toISOString().slice(0, 10));
  const [levDatum, setLevDatum] = useState("");
  const [uRef, setURef] = useState("");
  const [geparkeerd, setGeparkeerd] = useState(false);
  const [opm, setOpm] = useState("");
  const [lines, setLines] = useState<DraftLine[]>([]);
  const [nextLineId, setNextLineId] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isDirty =
    levnr.trim() !== "" ||
    levDatum !== "" ||
    uRef.trim() !== "" ||
    geparkeerd ||
    opm.trim() !== "" ||
    lines.length > 0;

  const clearDirty = useUnsavedChanges(isDirty && !submitting);

  function addLine() {
    setLines((prev) => [...prev, createEmptyLine(nextLineId)]);
    setNextLineId((id) => id + 1);
  }

  function updateLine(id: number, patch: Partial<DraftLine>) {
    setLines((prev) => prev.map((line) => (line.id === id ? { ...line, ...patch } : line)));
  }

  function removeLine(id: number) {
    setLines((prev) => prev.filter((line) => line.id !== id));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const parsedLevnr = Number(levnr);
    if (!Number.isInteger(parsedLevnr) || parsedLevnr <= 0) {
      setError("Vul een geldig leveranciersnummer in.");
      return;
    }

    const payloadLines: CreateBestelorderLijnInput[] = [];
    for (const line of lines) {
      const artnr = line.artnr.trim();
      const aantal = Number(line.aantal);
      const vprijs = Number(line.vprijs || "0");
      const korting = Number(line.korting || "0");
      if (!artnr) {
        setError("Elke orderlijn vereist een artikelnummer.");
        return;
      }
      if (!Number.isFinite(aantal) || aantal <= 0) {
        setError(`Aantal voor artikel ${artnr} moet groter zijn dan 0.`);
        return;
      }
      if (!Number.isFinite(vprijs) || vprijs < 0) {
        setError(`Inkoopprijs voor artikel ${artnr} mag niet negatief zijn.`);
        return;
      }
      if (!Number.isFinite(korting) || korting < 0 || korting > 100) {
        setError(`Korting voor artikel ${artnr} moet tussen 0 en 100 liggen.`);
        return;
      }
      const item: CreateBestelorderLijnInput = {
        artnr,
        aantal,
        vprijs,
        korting,
      };
      if (line.omschrijving.trim()) item.omschrijving = line.omschrijving.trim();
      if (line.levDatum) item.levDatum = line.levDatum;
      if (line.bonnr.trim()) item.bonnr = Number(line.bonnr);
      if (line.blijnnr.trim()) item.blijnnr = Number(line.blijnnr);
      if (line.volgnr.trim()) item.volgnr = Number(line.volgnr);
      if (line.opm.trim()) item.opm = line.opm.trim();
      payloadLines.push(item);
    }

    setSubmitting(true);
    try {
      const created = await createBestelorder({
        levnr: parsedLevnr,
        datum: datum || undefined,
        levDatum: levDatum || null,
        uRef: uRef.trim(),
        geparkeerd,
        opm: opm.trim(),
        lines: payloadLines.length > 0 ? payloadLines : undefined,
      });
      clearDirty();
      if (mountedRef.current) {
        router.push(
          withOverviewContext(`/bestellingen/${created.ordnr}`, returnHref, "/bestellingen"),
        );
      }
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Aanmaken van de bestelling is mislukt.",
      );
      setSubmitting(false);
    }
  }

  return (
    <div>
      <Link
        href={returnHref}
        className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "mb-3 -ml-2.5")}
      >
        <ArrowLeft />
        Terug naar overzicht
      </Link>

      <div className="mb-1.5 text-[11px] font-semibold tracking-[0.08em] text-muted-foreground uppercase">
        Bestellingen
      </div>
      <h1 className="mb-2 text-[26px] font-bold text-foreground">Nieuwe bestelling</h1>
      <p className="mb-6 text-sm text-muted-foreground">
        Maakt een nieuwe open leveranciersbestelling (status O) aan zonder automatische afronding of
        orderbevestiging.
      </p>

      {error && (
        <div
          role="alert"
          className="mb-4 rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card>
          <CardContent className="grid grid-cols-1 gap-4 pt-6 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label htmlFor="create-levnr" className="mb-1 block text-xs font-semibold uppercase text-muted-foreground">
                Leveranciersnr *
              </label>
              <Input
                id="create-levnr"
                type="number"
                min={1}
                required
                value={levnr}
                onChange={(e) => setLevnr(e.target.value)}
                placeholder="bv. 655"
              />
            </div>

            <div>
              <label htmlFor="create-datum" className="mb-1 block text-xs font-semibold uppercase text-muted-foreground">
                Datum
              </label>
              <Input
                id="create-datum"
                type="date"
                value={datum}
                onChange={(e) => setDatum(e.target.value)}
              />
            </div>

            <div>
              <label htmlFor="create-levDatum" className="mb-1 block text-xs font-semibold uppercase text-muted-foreground">
                Leverdatum
              </label>
              <Input
                id="create-levDatum"
                type="date"
                value={levDatum}
                onChange={(e) => setLevDatum(e.target.value)}
              />
            </div>

            <div>
              <label htmlFor="create-uRef" className="mb-1 block text-xs font-semibold uppercase text-muted-foreground">
                Uw referentie
              </label>
              <Input
                id="create-uRef"
                value={uRef}
                onChange={(e) => setURef(e.target.value)}
                placeholder="Optionele referentie"
              />
            </div>

            <div className="flex items-center gap-2 pt-5">
              <input
                id="create-geparkeerd"
                type="checkbox"
                checked={geparkeerd}
                onChange={(e) => setGeparkeerd(e.target.checked)}
                className="h-4 w-4 rounded border-input"
              />
              <label htmlFor="create-geparkeerd" className="text-sm text-foreground">
                Geparkeerd (prijsaanvraag / nog niet verwerken)
              </label>
            </div>

            <div className="sm:col-span-2 lg:col-span-3">
              <label htmlFor="create-opm" className="mb-1 block text-xs font-semibold uppercase text-muted-foreground">
                Opmerking
              </label>
              <Textarea
                id="create-opm"
                value={opm}
                onChange={(e) => setOpm(e.target.value)}
                rows={2}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-[16px] font-semibold text-foreground">Orderlijnen (optioneel)</h2>
              <Button type="button" variant="outline" size="sm" onClick={addLine}>
                <Plus className="h-4 w-4" />
                Lijn toevoegen
              </Button>
            </div>

            {lines.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Nog geen lijnen toegevoegd. Je kan lijnen ook later op het detailscherm toevoegen.
              </p>
            ) : (
              <div className="space-y-4">
                {lines.map((line, idx) => (
                  <div
                    key={line.id}
                    className="grid grid-cols-1 gap-3 rounded-md border p-3 sm:grid-cols-2 lg:grid-cols-6"
                  >
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold uppercase text-muted-foreground">
                        Artnr *
                      </label>
                      <Input
                        aria-label={`Lijn ${idx + 1} artikelnummer`}
                        value={line.artnr}
                        onChange={(e) => updateLine(line.id, { artnr: e.target.value })}
                        placeholder="ART-1"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold uppercase text-muted-foreground">
                        Aantal *
                      </label>
                      <Input
                        aria-label={`Lijn ${idx + 1} aantal`}
                        type="number"
                        step="any"
                        min="0.001"
                        value={line.aantal}
                        onChange={(e) => updateLine(line.id, { aantal: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold uppercase text-muted-foreground">
                        Inkoopprijs
                      </label>
                      <Input
                        aria-label={`Lijn ${idx + 1} inkoopprijs`}
                        type="number"
                        step="any"
                        min="0"
                        value={line.vprijs}
                        onChange={(e) => updateLine(line.id, { vprijs: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold uppercase text-muted-foreground">
                        Korting %
                      </label>
                      <Input
                        aria-label={`Lijn ${idx + 1} korting`}
                        type="number"
                        step="any"
                        min="0"
                        max="100"
                        value={line.korting}
                        onChange={(e) => updateLine(line.id, { korting: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold uppercase text-muted-foreground">
                        Leverdatum
                      </label>
                      <Input
                        aria-label={`Lijn ${idx + 1} leverdatum`}
                        type="date"
                        value={line.levDatum}
                        onChange={(e) => updateLine(line.id, { levDatum: e.target.value })}
                      />
                    </div>
                    <div className="flex items-end justify-end">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-label={`Verwijder lijn ${idx + 1}`}
                        onClick={() => removeLine(line.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <div className="flex items-center gap-3">
          <Button type="submit" disabled={submitting}>
            {submitting ? "Opslaan..." : "Bestelling aanmaken"}
          </Button>
          {submitting ? (
            <Button type="button" variant="outline" disabled>
              Annuleren
            </Button>
          ) : (
            <Link href={returnHref} className={cn(buttonVariants({ variant: "outline" }))}>
              Annuleren
            </Link>
          )}
        </div>
      </form>
    </div>
  );
}
