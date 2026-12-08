"use client";

import { startTransition } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";

export default function PlaatsingenError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const router = useRouter();
  return (
    <AppShell>
      <h1 className="mb-6 text-[26px] font-bold">Plaatsingen laden mislukt</h1>
      <p role="alert" className="mb-4 text-sm text-destructive">
        De plaatsingsgegevens konden niet worden geladen. Probeer het opnieuw.
      </p>
      <Button onClick={() => startTransition(() => { router.refresh(); reset(); })}>Opnieuw proberen</Button>
    </AppShell>
  );
}
