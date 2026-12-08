import Link from "next/link";
import { AppShell } from "@/components/layout/app-shell";
import { ArtikelVerzendingPage } from "@/features/bestellingen/components/artikel-verzending-page";
import { getArtikelVerzendingen, isOntvangstPickEnabled } from "@/lib/api/ontvangst-pick";
import { overviewReturnHref } from "@/lib/overview-navigation";

export default async function Verzendingen({
  searchParams,
}: {
  searchParams: Promise<{ levnr?: string; returnTo?: string }>;
}) {
  const { levnr: param, returnTo } = await searchParams;
  const levnr = Number(param);
  const valid = Number.isSafeInteger(levnr) && levnr > 0;
  const backHref = overviewReturnHref(returnTo, "/bestellingen", [/^\/bestellingen\/[1-9]\d*$/]);
  const [result, writesEnabled] = await Promise.all([
    valid ? getArtikelVerzendingen(levnr).then(
      (items) => ({ items, error: null }),
      (err: unknown) => ({ items: [], error: err instanceof Error ? err.message : "De verzendingen konden niet worden geladen." }),
    ) : { items: [], error: null },
    valid ? isOntvangstPickEnabled() : false,
  ]);

  return (
    <AppShell>
      <Link href={backHref} className="mb-4 inline-block text-sm underline underline-offset-4">Terug naar bestellingen</Link>
      <ArtikelVerzendingPage
        key={valid ? levnr : 0} levnr={valid ? levnr : null} items={result.items} error={result.error}
        writesEnabled={writesEnabled} returnTo={backHref}
      />
    </AppShell>
  );
}
