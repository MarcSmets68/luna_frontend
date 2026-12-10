"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { getArtikelEtiket, getBestelregelEtiket, type ArtikelEtiket, type BestelregelEtiket } from "@/lib/api/etiketten";
import type { doosEtiketPdf } from "../lib/etiket-pdf";

type Regel = { ordnr: number; lijnnr: number; aantal: number; dozen?: number; leverdatum?: string };

type EtiketPdfKnopProps = { artnr: string; label?: string } & (
  | { soort: "artikel" | "prijs" }
  | { soort: "ontvangst" | "verzending"; regel: Regel }
);

export function EtiketPdfKnop(props: EtiketPdfKnopProps) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dozenOpties, setDozenOpties] = useState<{
    artikel: ArtikelEtiket; regel: BestelregelEtiket; totaal: number; dozen: number; render: typeof doosEtiketPdf;
  } | null>(null);
  const [perDoos, setPerDoos] = useState("");

  function bestandsnaam() {
    return `${props.soort}-etiket-${props.artnr.replace(/[^a-zA-Z0-9_.-]/g, "-")}.pdf`;
  }

  async function download() {
    setPending(true);
    setError(null);
    try {
      const context = "regel" in props ? props.regel : null;
      const [pdf, artikel, regel] = await Promise.all([
        import("../lib/etiket-pdf"),
        getArtikelEtiket(props.artnr),
        context ? getBestelregelEtiket(context.ordnr, context.lijnnr) : null,
      ]);
      if (context && regel && (regel.bonnr || props.soort === "verzending")) {
        const dozen = Math.max(1, context.dozen ?? artikel.dozen ?? 1);
        if (dozen > 1) {
          setPerDoos("");
          setDozenOpties({ artikel, regel, totaal: context.aantal, dozen, render: pdf.doosEtiketPdf });
        } else {
          pdf.doosEtiketPdf(artikel, regel, context.aantal, dozen).save(bestandsnaam());
        }
      } else {
        const doc = props.soort === "prijs"
          ? pdf.prijsEtiketPdf(artikel)
          : pdf.artikelEtiketPdf(artikel, context?.leverdatum, props.soort === "ontvangst");
        doc.save(bestandsnaam());
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Het etiket kon niet worden gemaakt.");
    } finally {
      setPending(false);
    }
  }

  const aantal = Number(perDoos);
  const aantalGeldig = dozenOpties !== null && Number.isFinite(aantal) && aantal >= 0.001 &&
    Math.round(aantal * 1000) * dozenOpties.dozen <= Math.round(dozenOpties.totaal * 1000);

  function downloadDozen(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!dozenOpties || !aantalGeldig) return;
    try {
      const { artikel, regel, dozen, render } = dozenOpties;
      render(artikel, regel, aantal, dozen).save(bestandsnaam());
      setDozenOpties(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Het etiket kon niet worden gemaakt.");
      setDozenOpties(null);
    }
  }

  const label = props.label ?? (props.soort === "prijs" ? "Prijsetiket-PDF" : "Artikeletiket-PDF");
  return (
    <div>
      <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => void download()}>
        {pending ? "PDF maken…" : label}
      </Button>
      {error && <p role="alert" className="mt-1 whitespace-normal text-sm text-destructive">{error}</p>}
      <Dialog open={!!dozenOpties} onOpenChange={(open) => { if (!open) setDozenOpties(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Doosetiketten</DialogTitle>
            <DialogDescription>
              {dozenOpties && `${dozenOpties.dozen} dozen · totaal ${dozenOpties.totaal}. Geef het aantal per doos op.`}
            </DialogDescription>
          </DialogHeader>
          <form className="space-y-4" onSubmit={downloadDozen}>
            <label className="block space-y-1 text-sm">
              Aantal per doos
              <Input type="number" min="0.001" step="0.001" value={perDoos} required
                onChange={(event) => setPerDoos(event.target.value)} />
            </label>
            <DialogFooter><Button type="submit" disabled={!aantalGeldig}>PDF downloaden</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
