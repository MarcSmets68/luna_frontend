"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, Calendar, Pencil, Plus, Trash2, XCircle } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { formatBedrag, formatDatum } from "@/lib/format";
import {
  ApiError,
  annuleerBestelorder,
  createBestelorderLijn,
  deleteBestelorderLijn,
  getBestelorder,
  getBestelorderLijnen,
  updateBestelorder,
  updateBestelorderLijn,
  updateBestelorderLijnLeverdatum,
  type BestelorderItem,
  type BestelorderLijnItem,
} from "@/lib/api-client";
import { useUnsavedChanges } from "@/lib/unsaved-changes";
import { getOntvangstSaldo, type OntvangstResultaat, type OntvangstSaldo } from "@/lib/api/ontvangst-pick";
import { BestellingStatusBadge } from "./bestelling-status-badge";
import { EtiketPdfKnop } from "./etiket-pdf-knop";
import { OntvangstDialog } from "./ontvangst-dialog";

function OntvangstActie({ ordnr, lijnnr, disabled, onOpen }: {
  ordnr: number;
  lijnnr: number;
  disabled: boolean;
  onOpen: () => void;
}) {
  const [saldo, setSaldo] = useState<OntvangstSaldo | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getOntvangstSaldo(ordnr, lijnnr).then((result) => {
      if (!cancelled) setSaldo(result);
    }).catch(() => {
      if (!cancelled) setFailed(true);
    });
    return () => { cancelled = true; };
  }, [ordnr, lijnnr]);

  if (failed) return <span className="text-sm text-muted-foreground">Ontvangbaar saldo niet beschikbaar.</span>;
  if (!saldo) return <span className="text-sm text-muted-foreground">Saldo laden…</span>;
  if (saldo.ontvangbaar <= 0) {
    return saldo.wachtOpVerzending > 0
      ? (
        <span
          className="inline-block w-20 whitespace-normal text-xs leading-tight text-muted-foreground"
          title="Het basisartikel moet nog via Artikelverzending naar de externe leverancier worden verzonden."
        >
          Wacht op verzending
        </span>
      )
      : null;
  }
  return <Button type="button" size="sm" variant="outline" disabled={disabled} onClick={onOpen}>Ontvangen</Button>;
}

function DetailField({
  label,
  value,
  href,
}: {
  label: string;
  value: string;
  href?: string;
}) {
  return (
    <div>
      <div className="text-[11px] font-semibold tracking-[0.04em] text-muted-foreground uppercase">
        {label}
      </div>
      <div className="text-sm text-foreground">
        {href && value ? (
          <Link href={href} className="underline underline-offset-4 hover:text-primary">
            {value}
          </Link>
        ) : (
          value || "\u2014"
        )}
      </div>
    </div>
  );
}

export function BestellingDetailPage({
  bestelling: initialBestelling,
  lijnen: initialLijnen,
  backHref = "/bestellingen",
  writesEnabled = false,
  ontvangstEnabled = false,
}: {
  bestelling: BestelorderItem;
  lijnen: BestelorderLijnItem[];
  backHref?: string;
  writesEnabled?: boolean;
  ontvangstEnabled?: boolean;
}) {
  const [bestelling, setBestelling] = useState<BestelorderItem>(initialBestelling);
  const [lijnen, setLijnen] = useState<BestelorderLijnItem[]>(initialLijnen);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [lateWarning, setLateWarning] = useState<string | null>(null);
  const [ontvangstLijn, setOntvangstLijn] = useState<BestelorderLijnItem | null>(null);
  const [geboektEtiket, setGeboektEtiket] = useState<{
    artnr: string; lijnnr: number; aantal: number; leverdatum: string;
  } | null>(null);

  // Header edit state (stempel === "O" only)
  const [editingHeader, setEditingHeader] = useState(false);
  const [headerDatum, setHeaderDatum] = useState(initialBestelling.datum ?? "");
  const [headerLevDatum, setHeaderLevDatum] = useState(initialBestelling.levDatum ?? "");
  const [propagateLevDatum, setPropagateLevDatum] = useState(false);
  const [headerURef, setHeaderURef] = useState(initialBestelling.uRef);
  const [headerGeparkeerd, setHeaderGeparkeerd] = useState(initialBestelling.geparkeerd);
  const [headerOpm, setHeaderOpm] = useState(initialBestelling.opm);
  const [savingHeader, setSavingHeader] = useState(false);

  // Cancel order state
  const [cancellingOrder, setCancellingOrder] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [submittingCancel, setSubmittingCancel] = useState(false);

  // Add line state (stempel === "O" only)
  const [addingLine, setAddingLine] = useState(false);
  const [newArtnr, setNewArtnr] = useState("");
  const [newOmschr, setNewOmschr] = useState("");
  const [newAantal, setNewAantal] = useState("1");
  const [newVprijs, setNewVprijs] = useState("0");
  const [newKorting, setNewKorting] = useState("0");
  const [newLevDatum, setNewLevDatum] = useState(initialBestelling.levDatum ?? "");
  const [newBonnr, setNewBonnr] = useState("");
  const [newBlijnnr, setNewBlijnnr] = useState("");
  const [newVolgnr, setNewVolgnr] = useState("");
  const [newOpm, setNewOpm] = useState("");
  const [savingNewLine, setSavingNewLine] = useState(false);

  // Inline edit line state (stempel === "O" only)
  const [editingLijnnr, setEditingLijnnr] = useState<number | null>(null);
  const [editAantal, setEditAantal] = useState("");
  const [editVprijs, setEditVprijs] = useState("");
  const [editKorting, setEditKorting] = useState("");
  const [editLevDatum, setEditLevDatum] = useState("");
  const [editOpm, setEditOpm] = useState("");
  const [savingLine, setSavingLine] = useState(false);

  // WijzOrd delivery-date edit state (any non-D line on O/V/B)
  const [wijzOrdLijnnr, setWijzOrdLijnnr] = useState<number | null>(null);
  const [wijzOrdDate, setWijzOrdDate] = useState("");
  const [wijzOrdOpm, setWijzOrdOpm] = useState("");
  const [savingWijzOrd, setSavingWijzOrd] = useState(false);

  const isOpen = bestelling.stempel === "O";
  const isClosed = bestelling.stempel === "D";

  const hasUnsaved =
    editingHeader ||
    addingLine ||
    editingLijnnr !== null ||
    wijzOrdLijnnr !== null ||
    cancellingOrder;

  useUnsavedChanges(hasUnsaved);

  async function refreshFromBackend() {
    const [freshOrder, freshLines] = await Promise.all([
      getBestelorder(bestelling.ordnr),
      getBestelorderLijnen(bestelling.ordnr),
    ]);
    if (freshOrder) setBestelling(freshOrder);
    setLijnen(freshLines);
  }

  function startEditHeader() {
    setError(null);
    setNotice(null);
    setHeaderDatum(bestelling.datum ?? "");
    setHeaderLevDatum(bestelling.levDatum ?? "");
    setPropagateLevDatum(false);
    setHeaderURef(bestelling.uRef);
    setHeaderGeparkeerd(bestelling.geparkeerd);
    setHeaderOpm(bestelling.opm);
    setEditingHeader(true);
  }

  async function handleSaveHeader(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setSavingHeader(true);
    try {
      const updated = await updateBestelorder(bestelling.ordnr, {
        datum: headerDatum || undefined,
        levDatum: headerLevDatum || null,
        propagateLevDatum,
        uRef: headerURef,
        geparkeerd: headerGeparkeerd,
        opm: headerOpm,
      });
      setBestelling(updated);
      if (propagateLevDatum) {
        const freshLines = await getBestelorderLijnen(bestelling.ordnr);
        setLijnen(freshLines);
      }
      setEditingHeader(false);
      setNotice("Bestelordergegevens opgeslagen.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Opslaan van bestelling mislukt.");
    } finally {
      setSavingHeader(false);
    }
  }

  async function handleCancelOrder(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setSubmittingCancel(true);
    try {
      const cancelled = await annuleerBestelorder(bestelling.ordnr, {
        reden: cancelReason.trim() || undefined,
      });
      setBestelling(cancelled);
      const freshLines = await getBestelorderLijnen(bestelling.ordnr);
      setLijnen(freshLines);
      setCancellingOrder(false);
      setCancelReason("");
      setEditingHeader(false);
      setAddingLine(false);
      setEditingLijnnr(null);
      setWijzOrdLijnnr(null);
      setNotice("Bestelling is geannuleerd (status D).");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Annuleren van bestelling mislukt.");
    } finally {
      setSubmittingCancel(false);
    }
  }

  function resetAddLineForm() {
    setNewArtnr("");
    setNewOmschr("");
    setNewAantal("1");
    setNewVprijs("0");
    setNewKorting("0");
    setNewLevDatum(bestelling.levDatum ?? "");
    setNewBonnr("");
    setNewBlijnnr("");
    setNewVolgnr("");
    setNewOpm("");
  }

  async function handleAddLine(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);

    const artnr = newArtnr.trim();
    const aantal = Number(newAantal);
    const vprijs = Number(newVprijs || "0");
    const korting = Number(newKorting || "0");

    if (!artnr) {
      setError("Artikelnummer is verplicht.");
      return;
    }
    if (!Number.isFinite(aantal) || aantal <= 0) {
      setError("Aantal moet groter zijn dan 0.");
      return;
    }

    setSavingNewLine(true);
    try {
      const created = await createBestelorderLijn(bestelling.ordnr, {
        artnr,
        omschrijving: newOmschr.trim() || undefined,
        aantal,
        vprijs,
        korting,
        levDatum: newLevDatum || null,
        bonnr: newBonnr.trim() ? Number(newBonnr) : undefined,
        blijnnr: newBlijnnr.trim() ? Number(newBlijnnr) : undefined,
        volgnr: newVolgnr.trim() ? Number(newVolgnr) : undefined,
        opm: newOpm.trim() || undefined,
      });
      setLijnen((prev) => [...prev, created]);
      setAddingLine(false);
      resetAddLineForm();
      try {
        await refreshFromBackend();
        setNotice(`Orderlijn ${created.lijnnr} toegevoegd.`);
      } catch {
        setNotice(
          `Orderlijn ${created.lijnnr} toegevoegd, maar het herladen van de totalen mislukte. Vernieuw de pagina indien nodig.`,
        );
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Orderlijn toevoegen mislukt.");
    } finally {
      setSavingNewLine(false);
    }
  }

  function confirmDiscardActiveLineEdit(): boolean {
    if (editingLijnnr === null && wijzOrdLijnnr === null) return true;
    return window.confirm(
      "Niet-opgeslagen wijzigingen op de huidige lijn gaan verloren. Doorgaan?",
    );
  }

  function startEditLine(lijn: BestelorderLijnItem) {
    if (editingLijnnr === lijn.lijnnr) return;
    if (!confirmDiscardActiveLineEdit()) return;
    setError(null);
    setNotice(null);
    setWijzOrdLijnnr(null);
    setEditingLijnnr(lijn.lijnnr);
    setEditAantal(String(lijn.aantal));
    setEditVprijs(String(lijn.vprijs));
    setEditKorting(String(lijn.korting));
    setEditLevDatum(lijn.levDatum ?? "");
    setEditOpm(lijn.opm);
  }

  async function handleSaveLine(lijnnr: number) {
    setError(null);
    setNotice(null);
    const aantal = Number(editAantal);
    if (!Number.isFinite(aantal) || aantal <= 0) {
      setError("Aantal moet groter zijn dan 0.");
      return;
    }
    setSavingLine(true);
    try {
      const updated = await updateBestelorderLijn(bestelling.ordnr, lijnnr, {
        aantal,
        vprijs: Number(editVprijs || "0"),
        korting: Number(editKorting || "0"),
        levDatum: editLevDatum || null,
        opm: editOpm,
      });
      setLijnen((prev) => prev.map((l) => (l.lijnnr === lijnnr ? updated : l)));
      await refreshFromBackend();
      setEditingLijnnr(null);
      setNotice(`Orderlijn ${lijnnr} bijgewerkt.`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Orderlijn bijwerken mislukt.");
    } finally {
      setSavingLine(false);
    }
  }

  async function handleDeleteLine(lijnnr: number) {
    setError(null);
    setNotice(null);
    if (!window.confirm(`Orderlijn ${lijnnr} verwijderen?`)) {
      return;
    }
    try {
      await deleteBestelorderLijn(bestelling.ordnr, lijnnr);
      setLijnen((prev) => prev.filter((l) => l.lijnnr !== lijnnr));
      await refreshFromBackend();
      setNotice(`Orderlijn ${lijnnr} verwijderd.`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Orderlijn verwijderen mislukt.");
    }
  }

  function startWijzOrd(lijn: BestelorderLijnItem) {
    if (wijzOrdLijnnr === lijn.lijnnr) return;
    if (!confirmDiscardActiveLineEdit()) return;
    setError(null);
    setNotice(null);
    setLateWarning(null);
    setEditingLijnnr(null);
    setWijzOrdLijnnr(lijn.lijnnr);
    setWijzOrdDate(lijn.levDatum ?? "");
    setWijzOrdOpm(lijn.opm);
  }

  async function handleSaveWijzOrd(lijnnr: number) {
    setError(null);
    setNotice(null);
    setLateWarning(null);
    setSavingWijzOrd(true);
    try {
      const result = await updateBestelorderLijnLeverdatum(bestelling.ordnr, lijnnr, {
        levDatum: wijzOrdDate || null,
        opm: wijzOrdOpm,
      });
      setLijnen((prev) => prev.map((l) => (l.lijnnr === lijnnr ? result : l)));
      setWijzOrdLijnnr(null);
      setNotice(`Leverdatum van lijn ${lijnnr} bijgewerkt (WijzOrd).`);
      if (result.lateForCustomerOrder) {
        setLateWarning(
          `Let op: de nieuwe leverdatum op lijn ${lijnnr} valt na de projectdatum van de gekoppelde klantorder.`,
        );
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Leverdatum bijwerken mislukt.");
    } finally {
      setSavingWijzOrd(false);
    }
  }

  function ontvangstGeboekt({ lijnnr, artnr }: BestelorderLijnItem, result: OntvangstResultaat) {
    setBestelling((current) => ({ ...current, stempel: result.orderStempel }));
    setLijnen((current) => current.map((lijn) => lijn.lijnnr !== lijnnr ? lijn : {
      ...lijn, teLeveren: result.teLeveren, levDatum: result.levDatum, stempel: result.lijnStempel,
    }));
    setOntvangstLijn(null);
    setGeboektEtiket(result.printEtiket ? { artnr, lijnnr, aantal: result.aantal, leverdatum: new Date().toISOString() } : null);
    setError(null);
    setNotice(`Ontvangst geboekt: ${result.aantal}. Rest: ${result.teLeveren}. Gereserveerd: ${result.gereserveerd}. Naar voorraad: ${result.voorraad}.`);
  }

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
        Bestellingen
      </div>

      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-3">
        <div className="flex items-center gap-3">
          <h1 className="text-[26px] font-bold text-foreground">
            Bestelling {bestelling.ordnr}
          </h1>
          <BestellingStatusBadge stempel={bestelling.stempel} />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[13px] text-[#5e5e5e]">{formatDatum(bestelling.datum)}</span>
          {bestelling.levnr > 0 && (
            <Link
              href={`/bestellingen/verzending?${new URLSearchParams({ levnr: String(bestelling.levnr), returnTo: `/bestellingen/${bestelling.ordnr}` })}`}
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Artikelverzending
            </Link>
          )}
          {writesEnabled && isOpen && !editingHeader && (
            <Button type="button" variant="outline" size="sm" onClick={startEditHeader}>
              <Pencil className="h-4 w-4" />
              Bewerken
            </Button>
          )}
          {writesEnabled && !isClosed && !cancellingOrder && (
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={() => {
                setError(null);
                setNotice(null);
                setCancellingOrder(true);
              }}
            >
              <XCircle className="h-4 w-4" />
              Annuleer bestelling
            </Button>
          )}
        </div>
      </div>

      {!ontvangstEnabled && <p className="mb-4 text-sm text-muted-foreground">Ontvangst is tijdelijk uitgeschakeld.</p>}
      {writesEnabled && isOpen && (
        <p className="mb-4 text-xs text-muted-foreground">
          Definitieve orderbevestiging (O &rarr; V) blijft uitgeschakeld totdat dubbele-bestellingbeveiliging
          goedgekeurd is.
        </p>
      )}

      {error && (
        <div
          role="alert"
          className="mb-4 rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="mb-4 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-900 dark:text-emerald-200"
        >
          {notice}
        </div>
      )}
      {geboektEtiket && (
        <div className="mb-4">
          <EtiketPdfKnop soort="ontvangst" artnr={geboektEtiket.artnr} label="Ontvangstetiket-PDF"
            regel={{ ...geboektEtiket, ordnr: bestelling.ordnr }} />
        </div>
      )}

      {lateWarning && (
        <div
          role="alert"
          className="mb-4 rounded-md border border-amber-500/50 bg-amber-500/10 px-4 py-3 text-sm text-amber-900 dark:text-amber-200"
        >
          {lateWarning}
        </div>
      )}

      {cancellingOrder && (
        <Card className="mb-6 border-destructive/40">
          <CardContent className="pt-6">
            <form onSubmit={handleCancelOrder} className="space-y-3">
              <h2 className="text-sm font-semibold text-destructive">
                Bestelling {bestelling.ordnr} annuleren
              </h2>
              <p className="text-sm text-muted-foreground">
                Dit zet de bestelling en alle open lijnen op status D, zet te-leveren op 0 en boekt
                gekoppelde besteld-tellers terug.
              </p>
              <div>
                <label htmlFor="cancel-reason" className="mb-1 block text-xs font-semibold uppercase text-muted-foreground">
                  Reden (optioneel)
                </label>
                <Input
                  id="cancel-reason"
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="Optionele annulatiereden"
                />
              </div>
              <div className="flex items-center gap-2">
                <Button type="submit" variant="destructive" size="sm" disabled={submittingCancel}>
                  {submittingCancel ? "Annuleren..." : "Bevestig annulatie"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setCancellingOrder(false)}
                >
                  Terug
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card className="mb-6">
        <CardContent>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <DetailField label="Ordnr" value={String(bestelling.ordnr)} />
            <DetailField label="Datum" value={formatDatum(bestelling.datum)} />
            <DetailField label="Stempel" value={bestelling.stempel} />
          </div>
        </CardContent>
      </Card>

      <Card className="mb-6">
        <CardContent>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <DetailField
              label="Leverancier"
              value={String(bestelling.levnr)}
              href={bestelling.levnr > 0 ? `/leveranciers/${bestelling.levnr}` : undefined}
            />
            <DetailField
              label="Naam"
              value={bestelling.naam}
              href={bestelling.levnr > 0 ? `/leveranciers/${bestelling.levnr}` : undefined}
            />
            <DetailField label="Stad" value={bestelling.stad} />
          </div>
        </CardContent>
      </Card>

      {editingHeader ? (
        <Card className="mb-6">
          <CardContent className="pt-6">
            <form onSubmit={handleSaveHeader} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label htmlFor="edit-datum" className="mb-1 block text-xs font-semibold uppercase text-muted-foreground">
                    Datum
                  </label>
                  <Input
                    id="edit-datum"
                    type="date"
                    value={headerDatum}
                    onChange={(e) => setHeaderDatum(e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor="edit-levDatum" className="mb-1 block text-xs font-semibold uppercase text-muted-foreground">
                    Leverdatum
                  </label>
                  <Input
                    id="edit-levDatum"
                    type="date"
                    value={headerLevDatum}
                    onChange={(e) => setHeaderLevDatum(e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor="edit-uRef" className="mb-1 block text-xs font-semibold uppercase text-muted-foreground">
                    Uw referentie
                  </label>
                  <Input
                    id="edit-uRef"
                    value={headerURef}
                    onChange={(e) => setHeaderURef(e.target.value)}
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-6">
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={propagateLevDatum}
                    onChange={(e) => setPropagateLevDatum(e.target.checked)}
                    className="h-4 w-4 rounded border-input"
                  />
                  Leverdatum doorvoeren naar open lijnen met dezelfde datum
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={headerGeparkeerd}
                    onChange={(e) => setHeaderGeparkeerd(e.target.checked)}
                    className="h-4 w-4 rounded border-input"
                  />
                  Geparkeerd
                </label>
              </div>

              <div>
                <label htmlFor="edit-opm" className="mb-1 block text-xs font-semibold uppercase text-muted-foreground">
                  Opmerking
                </label>
                <Textarea
                  id="edit-opm"
                  value={headerOpm}
                  onChange={(e) => setHeaderOpm(e.target.value)}
                  rows={2}
                />
              </div>

              <div className="flex items-center gap-2">
                <Button type="submit" size="sm" disabled={savingHeader}>
                  {savingHeader ? "Opslaan..." : "Opslaan"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setEditingHeader(false)}
                >
                  Annuleren
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : (
        <>
          <Card className="mb-6">
            <CardContent>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <DetailField label="Munt" value={bestelling.munt} />
                <DetailField label="Bedrag" value={formatBedrag(bestelling.bedrag)} />
                <DetailField label="Leverdatum" value={formatDatum(bestelling.levDatum)} />
                <DetailField label="Geparkeerd" value={bestelling.geparkeerd ? "Ja" : "Nee"} />
                <DetailField label="Uw referentie" value={bestelling.uRef} />
              </div>
            </CardContent>
          </Card>

          <Card className="mb-6">
            <CardContent>
              <DetailField label="Opmerking" value={bestelling.opm} />
            </CardContent>
          </Card>
        </>
      )}

      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-[16px] font-semibold text-foreground">Orderlijnen</h2>
        {writesEnabled && isOpen && !addingLine && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setError(null);
              setNotice(null);
              resetAddLineForm();
              setAddingLine(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Lijn toevoegen
          </Button>
        )}
      </div>

      {addingLine && (
        <Card className="mb-4">
          <CardContent className="pt-6">
            <form onSubmit={handleAddLine} className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label htmlFor="add-artnr" className="mb-1 block text-xs font-semibold uppercase text-muted-foreground">
                    Artnr *
                  </label>
                  <Input
                    id="add-artnr"
                    required
                    value={newArtnr}
                    onChange={(e) => setNewArtnr(e.target.value)}
                    placeholder="ART-1"
                  />
                </div>
                <div>
                  <label htmlFor="add-omschr" className="mb-1 block text-xs font-semibold uppercase text-muted-foreground">
                    Omschrijving
                  </label>
                  <Input
                    id="add-omschr"
                    value={newOmschr}
                    onChange={(e) => setNewOmschr(e.target.value)}
                    placeholder="Optioneel (standaard artikel)"
                  />
                </div>
                <div>
                  <label htmlFor="add-aantal" className="mb-1 block text-xs font-semibold uppercase text-muted-foreground">
                    Aantal *
                  </label>
                  <Input
                    id="add-aantal"
                    type="number"
                    step="any"
                    min="0.001"
                    required
                    value={newAantal}
                    onChange={(e) => setNewAantal(e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor="add-vprijs" className="mb-1 block text-xs font-semibold uppercase text-muted-foreground">
                    Inkoopprijs
                  </label>
                  <Input
                    id="add-vprijs"
                    type="number"
                    step="any"
                    min="0"
                    value={newVprijs}
                    onChange={(e) => setNewVprijs(e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor="add-korting" className="mb-1 block text-xs font-semibold uppercase text-muted-foreground">
                    Korting %
                  </label>
                  <Input
                    id="add-korting"
                    type="number"
                    step="any"
                    min="0"
                    max="100"
                    value={newKorting}
                    onChange={(e) => setNewKorting(e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor="add-levDatum" className="mb-1 block text-xs font-semibold uppercase text-muted-foreground">
                    Leverdatum
                  </label>
                  <Input
                    id="add-levDatum"
                    type="date"
                    value={newLevDatum}
                    onChange={(e) => setNewLevDatum(e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor="add-bonnr" className="mb-1 block text-xs font-semibold uppercase text-muted-foreground">
                    Klantorder (bonnr)
                  </label>
                  <Input
                    id="add-bonnr"
                    type="number"
                    min="0"
                    value={newBonnr}
                    onChange={(e) => setNewBonnr(e.target.value)}
                    placeholder="Optioneel"
                  />
                </div>
                <div>
                  <label htmlFor="add-blijnnr" className="mb-1 block text-xs font-semibold uppercase text-muted-foreground">
                    Bonlijn / Volgnr
                  </label>
                  <div className="flex gap-2">
                    <Input
                      id="add-blijnnr"
                      type="number"
                      min="0"
                      value={newBlijnnr}
                      onChange={(e) => setNewBlijnnr(e.target.value)}
                      placeholder="blijnnr"
                    />
                    <Input
                      aria-label="Productie volgnr"
                      type="number"
                      min="0"
                      value={newVolgnr}
                      onChange={(e) => setNewVolgnr(e.target.value)}
                      placeholder="volgnr"
                    />
                  </div>
                </div>
              </div>
              <div>
                <label htmlFor="add-opm" className="mb-1 block text-xs font-semibold uppercase text-muted-foreground">
                  Opmerking
                </label>
                <Input
                  id="add-opm"
                  value={newOpm}
                  onChange={(e) => setNewOpm(e.target.value)}
                />
              </div>
              <div className="flex items-center gap-2">
                <Button type="submit" size="sm" disabled={savingNewLine}>
                  {savingNewLine ? "Toevoegen..." : "Lijn opslaan"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    resetAddLineForm();
                    setAddingLine(false);
                  }}
                >
                  Annuleren
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {lijnen.length === 0 ? (
        <p className="text-sm text-muted-foreground">Geen orderlijnen gevonden.</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Lijnnr</TableHead>
              <TableHead>Artnr</TableHead>
              <TableHead>Omschrijving</TableHead>
              <TableHead>Aantal</TableHead>
              <TableHead>Te leveren</TableHead>
              <TableHead>Inkoopprijs</TableHead>
              <TableHead>Korting</TableHead>
              <TableHead>Kost</TableHead>
              <TableHead>Leverdatum</TableHead>
              <TableHead>Klantorder</TableHead>
              {ontvangstEnabled && <TableHead>Ontvangst</TableHead>}
              {writesEnabled && <TableHead>Acties</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {lijnen.map((lijn) => {
              const isEditingThis = editingLijnnr === lijn.lijnnr;
              const isWijzOrdThis = wijzOrdLijnnr === lijn.lijnnr;
              const lineClosed = lijn.stempel === "D";

              return (
                <TableRow key={lijn.lijnnr}>
                  <TableCell className="font-semibold">{lijn.lijnnr}</TableCell>
                  <TableCell>
                    {lijn.artnr ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/voorraad/${encodeURIComponent(lijn.artnr)}`}
                          className="underline underline-offset-4 hover:text-primary"
                        >
                          {lijn.artnr}
                        </Link>
                        {lijn.aantal > 0 && (lijn.bonnr > 0 ? (
                          <EtiketPdfKnop soort="ontvangst" artnr={lijn.artnr} label="Etiket besteld aantal"
                            regel={{ ordnr: bestelling.ordnr, lijnnr: lijn.lijnnr, aantal: lijn.aantal }} />
                        ) : (
                          <EtiketPdfKnop soort="artikel" artnr={lijn.artnr} />
                        ))}
                      </div>
                    ) : (
                      "\u2014"
                    )}
                  </TableCell>
                  <TableCell className="whitespace-normal">{lijn.omschrijving}</TableCell>
                  <TableCell>
                    {isEditingThis ? (
                      <Input
                        aria-label={`Aantal lijn ${lijn.lijnnr}`}
                        type="number"
                        step="any"
                        min="0.001"
                        className="w-20"
                        value={editAantal}
                        onChange={(e) => setEditAantal(e.target.value)}
                      />
                    ) : (
                      lijn.aantal
                    )}
                  </TableCell>
                  <TableCell>{lijn.teLeveren}</TableCell>
                  <TableCell>
                    {isEditingThis ? (
                      <Input
                        aria-label={`Inkoopprijs lijn ${lijn.lijnnr}`}
                        type="number"
                        step="any"
                        min="0"
                        className="w-24"
                        value={editVprijs}
                        onChange={(e) => setEditVprijs(e.target.value)}
                      />
                    ) : (
                      formatBedrag(lijn.vprijs)
                    )}
                  </TableCell>
                  <TableCell>
                    {isEditingThis ? (
                      <Input
                        aria-label={`Korting lijn ${lijn.lijnnr}`}
                        type="number"
                        step="any"
                        min="0"
                        max="100"
                        className="w-20"
                        value={editKorting}
                        onChange={(e) => setEditKorting(e.target.value)}
                      />
                    ) : (
                      lijn.korting
                    )}
                  </TableCell>
                  <TableCell>{formatBedrag(lijn.bedrag)}</TableCell>
                  <TableCell>
                    {isWijzOrdThis ? (
                      <div className="flex flex-col gap-1">
                        <Input
                          aria-label={`Nieuwe leverdatum lijn ${lijn.lijnnr}`}
                          type="date"
                          className="w-36"
                          value={wijzOrdDate}
                          onChange={(e) => setWijzOrdDate(e.target.value)}
                        />
                        <Input
                          aria-label={`Opmerking leverdatum lijn ${lijn.lijnnr}`}
                          className="w-36"
                          placeholder="Opmerking"
                          value={wijzOrdOpm}
                          onChange={(e) => setWijzOrdOpm(e.target.value)}
                        />
                      </div>
                    ) : isEditingThis ? (
                      <Input
                        aria-label={`Leverdatum lijn ${lijn.lijnnr}`}
                        type="date"
                        className="w-36"
                        value={editLevDatum}
                        onChange={(e) => setEditLevDatum(e.target.value)}
                      />
                    ) : (
                      <div className="flex items-center gap-1.5">
                        <span>{formatDatum(lijn.levDatum)}</span>
                        {lijn.gewijzigd && (
                          <Badge variant="outline" className="text-[10px]">
                            Gewijzigd
                          </Badge>
                        )}
                      </div>
                    )}
                  </TableCell>
                  <TableCell>
                    {lijn.bonnr > 0 ? (
                      <Link
                        href={`/orders/${lijn.bonnr}`}
                        className="underline underline-offset-4 hover:text-primary"
                      >
                        {lijn.bonnr}
                        {lijn.blijnnr > 0 ? `/${lijn.blijnnr}` : ""}
                      </Link>
                    ) : (
                      "\u2014"
                    )}
                  </TableCell>
                  {ontvangstEnabled && (
                    <TableCell>
                      {!isOpen && !isClosed && !bestelling.geparkeerd && !lineClosed && lijn.artnr && lijn.teLeveren > 0 && (
                        <OntvangstActie key={lijn.teLeveren} ordnr={bestelling.ordnr} lijnnr={lijn.lijnnr}
                          disabled={isEditingThis || isWijzOrdThis} onOpen={() => setOntvangstLijn(lijn)} />
                      )}
                    </TableCell>
                  )}
                  {writesEnabled && (
                    <TableCell>
                      {isEditingThis ? (
                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            size="sm"
                            disabled={savingLine}
                            onClick={() => handleSaveLine(lijn.lijnnr)}
                          >
                            Opslaan
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setEditingLijnnr(null)}
                          >
                            Annuleer
                          </Button>
                        </div>
                      ) : isWijzOrdThis ? (
                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            size="sm"
                            disabled={savingWijzOrd}
                            onClick={() => handleSaveWijzOrd(lijn.lijnnr)}
                          >
                            Datum opslaan
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setWijzOrdLijnnr(null)}
                          >
                            Annuleer
                          </Button>
                        </div>
                      ) : lineClosed ? (
                        <span className="text-xs text-muted-foreground">Afgehandeld</span>
                      ) : (
                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            aria-label={`Leverdatum wijzigen lijn ${lijn.lijnnr}`}
                            title="Leverdatum wijzigen (WijzOrd)"
                            onClick={() => startWijzOrd(lijn)}
                          >
                            <Calendar className="h-4 w-4" />
                          </Button>
                          {isOpen && (
                            <>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                aria-label={`Bewerk lijn ${lijn.lijnnr}`}
                                title="Lijn bewerken"
                                onClick={() => startEditLine(lijn)}
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                aria-label={`Verwijder lijn ${lijn.lijnnr}`}
                                title="Lijn verwijderen"
                                onClick={() => handleDeleteLine(lijn.lijnnr)}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </>
                          )}
                        </div>
                      )}
                    </TableCell>
                  )}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}

      {ontvangstLijn && (
        <OntvangstDialog
          ordnr={bestelling.ordnr} lijnnr={ontvangstLijn.lijnnr} artnr={ontvangstLijn.artnr}
          onClose={() => setOntvangstLijn(null)}
          onBooked={(result) => ontvangstGeboekt(ontvangstLijn, result)}
        />
      )}
      {lijnen.length > 0 && (
        <p className="mt-3 text-xs text-muted-foreground">
          Inkoopprijs/kost is wat aan de leverancier wordt betaald voor deze lijn - dit staat vaak
          nog op 0 omdat dit veld niet altijd wordt ingevuld bij het aanmaken van de bestelling.
        </p>
      )}
    </div>
  );
}
