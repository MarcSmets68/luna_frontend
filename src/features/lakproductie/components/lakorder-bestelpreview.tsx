import { ClipboardList } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { ONBEKEND, type TeBestellenRegel } from "../lakorder-werklijst";
import { BronBadge } from "./bron-badge";

export type PreviewRegel = Pick<TeBestellenRegel, "artnr" | "omschrijving" | "bron" | "bronreferentie"> & {
  id: string;
  leverancier: string;
  afwerking: string;
  aantal: string;
};

export function LakorderBestelpreview({ regels, disabled }: { regels: PreviewRegel[]; disabled: boolean }) {
  const groepen = new Map<string, PreviewRegel[]>();
  for (const regel of regels) {
    const groep = groepen.get(regel.leverancier);
    if (groep) groep.push(regel);
    else groepen.set(regel.leverancier, [regel]);
  }

  return (
    <Dialog>
      <DialogTrigger disabled={disabled} render={<Button size="sm" />}>
        <ClipboardList aria-hidden="true" />
        Bestelpreview
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] grid-rows-[auto_minmax(0,1fr)_auto] sm:max-w-3xl" showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>Bestelpreview per leverancier</DialogTitle>
          <DialogDescription>
            Proef met testgegevens. Elke leverancier krijgt een aparte preview. Er wordt niets besteld of opgeslagen.
          </DialogDescription>
        </DialogHeader>
        <div
          role="region"
          aria-label="Bestelregels per leverancier"
          tabIndex={0}
          className="min-h-0 space-y-4 overflow-y-auto rounded-lg focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
        >
          <dl className="flex flex-wrap gap-x-6 gap-y-1 rounded-lg bg-muted/60 px-3 py-2 text-xs">
            <div className="flex gap-1.5"><dt>Reservaties:</dt><dd className="font-medium">{ONBEKEND}</dd></div>
            <div className="flex gap-1.5"><dt>Verpakkingsveelvouden:</dt><dd className="font-medium">{ONBEKEND}</dd></div>
          </dl>
          {[...groepen].map(([leverancier, leverancierRegels]) => (
            <section key={leverancier} aria-label={leverancier} className="rounded-lg border border-border bg-card">
              <h3 className="rounded-t-lg border-b border-border bg-muted/60 px-3 py-2 font-semibold">{leverancier}</h3>
              <ul className="divide-y divide-border">
                {leverancierRegels.map((regel) => (
                  <li key={regel.id} className="grid gap-2 px-3 py-2 sm:grid-cols-[1fr_1fr_1fr_auto]">
                    <div>
                      <span className="font-medium">{regel.artnr}</span>
                      <span className="block text-xs text-muted-foreground">{regel.omschrijving}</span>
                    </div>
                    <div><span className="block text-xs text-muted-foreground">Lakafwerking</span>{regel.afwerking}</div>
                    <div>
                      <BronBadge bron={regel.bron} />
                      {(regel.bronreferentie || regel.bron !== "min-max-voorraad") && (
                        <span className="mt-1 block text-xs text-muted-foreground">{regel.bronreferentie ?? ONBEKEND}</span>
                      )}
                    </div>
                    <div className="sm:text-right">
                      <span className="block text-xs text-muted-foreground">Aantal</span>
                      <span className="font-medium tabular-nums">{regel.aantal}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>Annuleren</DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
