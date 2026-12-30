"use client";

import { useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ApiError } from "@/lib/api-client";
import {
  applyBasisKorting, copyKortingen, createActie, createBasisKorting, deleteActie, deleteBasisKorting,
  updateActie, updateBasisKorting,
  type Actie, type BasisKorting, type KopieResultaat, type ToepassenResultaat,
} from "@/lib/api/kortingen-beheer";

const fieldClass = "grid gap-1.5 font-medium";

export function beheerFout(error: unknown, fallback: string) {
  return error instanceof ApiError && error.backendMessage ? error.backendMessage : fallback;
}

function useDialogMutation() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const inFlight = useRef(false);

  async function run(action: () => Promise<void>) {
    if (inFlight.current) return;
    inFlight.current = true;
    setPending(true);
    setError("");
    try {
      await action();
    } catch (error) {
      setError(beheerFout(error, "De bewerking is mislukt. Probeer opnieuw."));
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  }

  return { pending, error, setError, run };
}

type DialogProps = { onClose: () => void; onDone: (message: string) => void };

function BeheerDialog({ title, description, pending, error, onClose, onSubmit, children, buttons }: {
  title: string;
  description: string;
  pending: boolean;
  error: string;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  children?: ReactNode;
  buttons: ReactNode;
}) {
  return (
    <Dialog open onOpenChange={(open) => { if (!open && !pending) onClose(); }}>
      <DialogContent showCloseButton={false} className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        <DialogHeader><DialogTitle>{title}</DialogTitle><DialogDescription>{description}</DialogDescription></DialogHeader>
        <form className="space-y-4" onSubmit={onSubmit}>
          {children}
          {error && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-destructive">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={pending} onClick={onClose}>Annuleren</Button>
            {buttons}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function BasisDialog({ item, onClose, onDone }: DialogProps & { item?: BasisKorting }) {
  const [kode, setKode] = useState(item?.kode ?? "");
  const [korting, setKorting] = useState(String(item?.korting ?? 0));
  const [lijnen, setLijnen] = useState(item?.lijnen ?? []);
  const mutation = useDialogMutation();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!kode.trim() || !korting.trim() || !Number.isFinite(Number(korting)) || Number(korting) < 0 || Number(korting) > 100) {
      mutation.setError("Geef een code en een korting tussen 0 en 100 op.");
      return;
    }
    void mutation.run(async () => {
      const body = { korting: Number(korting), lijnen: lijnen.map((lijn) => lijn.trim()).filter(Boolean) };
      if (item) await updateBasisKorting(item.kode, body);
      else await createBasisKorting({ kode: kode.trim(), ...body });
      onDone("Basiskorting opgeslagen.");
    });
  }

  return (
    <BeheerDialog title={item ? "Basiskorting wijzigen" : "Basiskorting toevoegen"}
      description="Stel het kortingspercentage en de voorzetsels van deze basiskorting in."
      {...mutation} onClose={onClose} onSubmit={submit}
      buttons={<Button type="submit" disabled={mutation.pending}>Opslaan</Button>}>
      <fieldset className="grid gap-4" disabled={mutation.pending}>
        <label className={fieldClass}>Code<Input value={kode} onChange={(event) => setKode(event.target.value)}
          maxLength={10} readOnly={!!item} required /></label>
        <label className={fieldClass}>Korting (%)<Input type="number" min={0} max={100} step="any" required
          value={korting} onChange={(event) => setKorting(event.target.value)} /></label>
        <fieldset className="space-y-2">
          <legend className="font-medium">Voorzetsels</legend>
          {lijnen.map((lijn, index) => (
            <div key={index} className="flex items-end gap-2">
              <label className={`${fieldClass} flex-1`}>Voorzetsel {index + 1}
                <Input maxLength={50} value={lijn}
                  onChange={(event) => setLijnen(lijnen.map((value, i) => i === index ? event.target.value : value))} />
              </label>
              <Button type="button" variant="outline" aria-label={`Verwijder voorzetsel ${index + 1}`}
                onClick={() => setLijnen(lijnen.filter((_, i) => i !== index))}>Verwijder</Button>
            </div>
          ))}
          <Button type="button" variant="outline" onClick={() => setLijnen([...lijnen, ""])}>Voorzetsel toevoegen</Button>
        </fieldset>
      </fieldset>
    </BeheerDialog>
  );
}

export function ActieDialog({ item, onClose, onDone }: DialogProps & { item?: Actie }) {
  const [artnr, setArtnr] = useState(item?.artnr ?? "");
  const [vprijs, setVprijs] = useState(item ? String(item.vprijs) : "");
  const [vdatum, setVdatum] = useState(item?.vdatum ?? "");
  const [tdatum, setTdatum] = useState(item?.tdatum ?? "");
  const mutation = useDialogMutation();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!artnr.trim() || !vprijs.trim() || !Number.isFinite(Number(vprijs)) || Number(vprijs) < 0 || !vdatum || !tdatum || vdatum > tdatum) {
      mutation.setError("Geef een artikel, een niet-negatieve prijs en een geldig datumbereik op.");
      return;
    }
    void mutation.run(async () => {
      const body = { vprijs: Number(vprijs), vdatum, tdatum };
      if (item) await updateActie(item.artnr, body);
      else await createActie({ artnr: artnr.trim(), ...body });
      onDone("Actieprijs opgeslagen.");
    });
  }

  return (
    <BeheerDialog title={item ? "Actieprijs wijzigen" : "Actieprijs toevoegen"}
      description="Kies de actieprijs en de eerste en laatste dag waarop die geldig is."
      {...mutation} onClose={onClose} onSubmit={submit}
      buttons={<Button type="submit" disabled={mutation.pending}>Opslaan</Button>}>
      <fieldset className="grid gap-4" disabled={mutation.pending}>
        <label className={fieldClass}>Artikelnummer<Input maxLength={50} value={artnr} readOnly={!!item} required
          onChange={(event) => setArtnr(event.target.value)} /></label>
        <label className={fieldClass}>Actieprijs (€)<Input type="number" value={vprijs} min={0} step="any" required
          onChange={(event) => setVprijs(event.target.value)} /></label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={fieldClass}>Van<Input type="date" value={vdatum} required onChange={(event) => setVdatum(event.target.value)} /></label>
          <label className={fieldClass}>Tot en met<Input type="date" value={tdatum} required onChange={(event) => setTdatum(event.target.value)} /></label>
        </div>
      </fieldset>
    </BeheerDialog>
  );
}

export function VerwijderKortingDialog({ type, code, onClose, onDone }: DialogProps & {
  type: "basis" | "actie"; code: string;
}) {
  const mutation = useDialogMutation();
  const isBasis = type === "basis";
  return (
    <BeheerDialog title={isBasis ? "Basiskorting verwijderen" : "Actieprijs verwijderen"}
      description={isBasis ? `Verwijder ${code} en zijn voorzetsels? Eerder toegepaste klantkortingen blijven behouden.`
        : `Verwijder de actieprijs voor ${code}?`}
      {...mutation} onClose={onClose} onSubmit={(event) => {
        event.preventDefault();
        void mutation.run(async () => {
          if (isBasis) await deleteBasisKorting(code);
          else await deleteActie(code);
          onDone(isBasis ? "Basiskorting verwijderd." : "Actieprijs verwijderd.");
        });
      }} buttons={<Button type="submit" variant="destructive" disabled={mutation.pending}>Verwijderen</Button>} />
  );
}

type Preview =
  | { type: "basis"; result: Extract<ToepassenResultaat, { confirmed: false }> }
  | { type: "kopie"; result: Extract<KopieResultaat, { confirmed: false }> };

export function KlantKortingDialog({ item, onClose, onDone }: DialogProps & { item?: BasisKorting }) {
  const [van, setVan] = useState("");
  const [naar, setNaar] = useState("");
  const [preview, setPreview] = useState<Preview>();
  const mutation = useDialogMutation();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!preview) send();
  }

  function send() {
    void mutation.run(async () => {
      if (preview?.type === "basis") {
        const result = await applyBasisKorting(preview.result.kode, { klnr: preview.result.klnr, confirm: true });
        if (!result.confirmed) throw new Error();
        onDone(`${result.createdCount} kortingen toegevoegd, ${result.skippedCount} overgeslagen.`);
      } else if (preview?.type === "kopie") {
        const result = await copyKortingen({ vanKlnr: preview.result.vanKlnr, naarKlnr: preview.result.naarKlnr, confirm: true });
        if (!result.confirmed) throw new Error();
        onDone(`${result.copiedCount} kortingen gekopieerd, ${result.deletedCount} doelkortingen verwijderd.`);
      } else if (item) {
        const result = await applyBasisKorting(item.kode, { klnr: Number(naar), confirm: false });
        if (result.confirmed) throw new Error();
        setPreview({ type: "basis", result });
      } else {
        if (Number(van) === Number(naar)) {
          mutation.setError("Bron- en doelklant moeten verschillen.");
          return;
        }
        const result = await copyKortingen({ vanKlnr: Number(van), naarKlnr: Number(naar), confirm: false });
        if (result.confirmed) throw new Error();
        setPreview({ type: "kopie", result });
      }
    });
  }

  return (
    <BeheerDialog title={item ? "Toepassen op klant" : "Kopiëren naar klant"}
      description={item ? `Bekijk eerst welke kortingen ${item.kode} aan deze klant zal toevoegen.`
        : "Bekijk eerst welke kortingen van de bronklant naar de doelklant worden gekopieerd."}
      {...mutation} onClose={onClose} onSubmit={submit} buttons={preview ? (
        <>
          <Button type="button" variant="outline" disabled={mutation.pending}
            onClick={() => { setPreview(undefined); mutation.setError(""); }}>Aanpassen</Button>
          <Button type="button" variant={item ? "default" : "destructive"} disabled={mutation.pending}
            onClick={send}>{item ? "Toepassen bevestigen" : "Kopiëren bevestigen"}</Button>
        </>
      ) : <Button type="submit" disabled={mutation.pending}>Voorbeeld bekijken</Button>}>
      {!preview && (
        <fieldset className="grid gap-4" disabled={mutation.pending}>
          {!item && <label className={fieldClass}>Bronklantnummer<Input type="number" min={1} step={1} max={2147483647}
            required value={van} onChange={(event) => setVan(event.target.value)} /></label>}
          <label className={fieldClass}>{item ? "Klantnummer" : "Doelklantnummer"}
            <Input type="number" min={1} step={1} max={2147483647} required value={naar}
              onChange={(event) => setNaar(event.target.value)} />
          </label>
        </fieldset>
      )}
      {preview?.type === "basis" && (
        <div className="space-y-2 rounded-lg border bg-muted/40 p-3">
          <p className="font-medium">{preview.result.klantNaam} ({preview.result.klnr})</p>
          <p>Toe te voegen: {preview.result.toCreate} · Over te slaan: {preview.result.toSkip}</p>
        </div>
      )}
      {preview?.type === "kopie" && (
        <div className="space-y-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3">
          <p>Bron: {preview.result.vanNaam} ({preview.result.vanKlnr}) · {preview.result.bronAantal} kortingen</p>
          <p>Doel: {preview.result.naarNaam} ({preview.result.naarKlnr}) · {preview.result.doelAantal} bestaande kortingen</p>
          <p className="font-semibold text-destructive">Alle bestaande kortingen van de doelklant worden vervangen.</p>
        </div>
      )}
    </BeheerDialog>
  );
}
