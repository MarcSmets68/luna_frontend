"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { buttonVariants } from "@/components/ui/button";
import { ApiError } from "@/lib/api/http";
import { getInventarisConfig, type InventarisConfig } from "@/lib/api/inventaris";

export function useInventarisConfig() {
  const [config, setConfig] = useState<InventarisConfig>();
  const [configError, setConfigError] = useState("");
  useEffect(() => {
    let current = true;
    getInventarisConfig().then(
      (value) => { if (current) setConfig(value); },
      (error) => { if (current) setConfigError(errorText(error)); },
    );
    return () => { current = false; };
  }, []);
  return { config, configError };
}

export function errorText(error: unknown) {
  return error instanceof Error ? error.message : "De aanvraag is mislukt.";
}

export function isUnknownWriteOutcome(error: unknown) {
  return !(error instanceof ApiError) || error.status >= 500;
}

export function writeError(error: unknown) {
  if (isUnknownWriteOutcome(error)) {
    return "Uitkomst onbekend. Controleer de actuele gegevens voordat u opnieuw boekt.";
  }
  return errorText(error);
}

export function stockNumber(value: number | null) {
  return value === null ? "—" : value.toLocaleString("nl-BE", { maximumFractionDigits: 4 });
}

export function artikelHref(artnr: string) {
  return `/voorraad/${encodeURIComponent(artnr)}`;
}

export function InventarisLinks({ current }: { current: "inventaris" | "correctie" }) {
  return (
    <nav aria-label="Voorraadacties" className="mb-5 flex flex-wrap gap-2 print:hidden">
      <Link href="/voorraad" className={buttonVariants({ variant: "outline" })}>Voorraadlijst</Link>
      {current === "correctie"
        ? <Link href="/voorraad/inventaris" className={buttonVariants({ variant: "outline" })}>Inventaris</Link>
        : <Link href="/voorraad/correctie" className={buttonVariants({ variant: "outline" })}>Voorraadcorrectie</Link>}
    </nav>
  );
}

export function WriteNotice({ config, error }: { config?: InventarisConfig; error: string }) {
  if (error) return <p role="alert" className="mb-4 text-destructive">Schrijfrechten niet beschikbaar: {error}</p>;
  if (!config) return <p role="status" className="mb-4 text-muted-foreground">Schrijfrechten controleren…</p>;
  if (!config.writesEnabled) return <p role="status" className="mb-4 text-muted-foreground">Alleen lezen: voorraad- en inventarisschrijven staat uit.</p>;
  return null;
}
