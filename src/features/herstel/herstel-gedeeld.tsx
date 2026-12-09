"use client";

import { useEffect, useState } from "react";
import { getHerstelConfig, type HerstelConfig } from "@/lib/api/herstel";
import { ApiError } from "@/lib/api/http";

export function herstelError(error: unknown) {
  return error instanceof Error ? error.message : "De aanvraag is mislukt.";
}

export function unknownHerstelWrite(error: unknown) {
  return !(error instanceof ApiError) || error.status >= 500;
}

export function herstelWriteError(error: unknown) {
  return unknownHerstelWrite(error)
    ? "Uitkomst onbekend. Vernieuw het dossier en controleer de wijzigingen vóór u opnieuw probeert."
    : herstelError(error);
}

export function useHerstelConfig() {
  const [config, setConfig] = useState<HerstelConfig>();
  const [configError, setConfigError] = useState("");
  useEffect(() => {
    let current = true;
    getHerstelConfig().then(
      config => { if (current) setConfig(config); },
      error => { if (current) setConfigError(herstelError(error)); },
    );
    return () => { current = false; };
  }, []);
  return { config, configError };
}

export function HerstelWriteNotice({ config, error, capability }: {
  config?: HerstelConfig;
  error: string;
  capability?: keyof HerstelConfig["capabilities"];
}) {
  if (error) return <p role="alert" className="mb-4 text-sm text-destructive">Schrijfrechten niet beschikbaar: {error}</p>;
  if (!config) return <p role="status" className="mb-4 text-sm text-muted-foreground">Schrijfrechten controleren…</p>;
  if (!config.writesEnabled || (capability && !config.capabilities[capability])) {
    return <p role="status" className="mb-4 text-sm text-muted-foreground">Alleen lezen: herstelschrijven staat uit.</p>;
  }
  return null;
}

type Resource<T> = { load: () => Promise<T>; data?: T; error?: string };
export function useHerstelResource<T>(load: () => Promise<T>) {
  const [result, setResult] = useState<Resource<T>>();
  useEffect(() => {
    let current = true;
    load().then(
      data => { if (current) setResult({ load, data }); },
      error => { if (current) setResult({ load, error: herstelError(error) }); },
    );
    return () => { current = false; };
  }, [load]);
  return result?.load === load ? result : undefined;
}

export const herstelSelectClass = "h-8 rounded-md border border-input bg-background px-2 text-sm";
