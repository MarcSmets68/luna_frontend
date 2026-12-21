"use client";

import { useEffect, useState } from "react";
import { berekenFormulier, type PrijsContext, type Prijsregel, type Prijsresultaat } from "@/lib/api/pricing";
import { Prijsoverzicht } from "./prijsoverzicht";

export function useFormPricing(context: PrijsContext, regels: Prijsregel[], enabled = true) {
  const input = JSON.stringify({ context, regels });
  const [response, setResponse] = useState<{ input: string; result?: Prijsresultaat; error?: string }>();
  useEffect(() => {
    if (!enabled) return;
    let current = true;
    const timer = setTimeout(() => {
      const { context, regels } = JSON.parse(input) as { context: PrijsContext; regels: Prijsregel[] };
      void berekenFormulier(context, regels).then(
        (result) => { if (current) setResponse({ input, result }); },
        (error: unknown) => { if (current) setResponse({ input, error: error instanceof Error ? error.message : "Prijsberekening mislukt." }); },
      );
    }, 150);
    return () => { current = false; clearTimeout(timer); };
  }, [enabled, input]);
  return enabled && response?.input === input ? response : undefined;
}

export function ExistingFormPricing({ context, regels }: { context: PrijsContext; regels: Prijsregel[] }) {
  const [visible, setVisible] = useState(false);
  const pricing = useFormPricing(context, regels, visible);
  return (
    <section className="my-4">
      <button type="button" className="text-sm underline" aria-expanded={visible} onClick={() => setVisible(!visible)}>
        Prijsberekening {visible ? "verbergen" : "tonen"}
      </button>
      {visible && (pricing?.result ? <Prijsoverzicht resultaat={pricing.result} />
        : pricing?.error ? <p role="alert">{pricing.error}</p> : <p role="status">Prijzen berekenen…</p>)}
    </section>
  );
}
