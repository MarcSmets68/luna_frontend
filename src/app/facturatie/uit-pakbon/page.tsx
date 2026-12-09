import { notFound } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { PakbonFactuurPage } from "@/features/facturatie/components/pakbon-factuur-page";
import { getPakbonFactuurConfig } from "@/lib/api/pakbon-factuur";

export default async function FactuurUitPakbon({ searchParams }: {
  searchParams: Promise<{ klnr?: string; paknr?: string }>;
}) {
  if (process.env.NEXT_PUBLIC_PAKBON_FACTUUR_ENABLED !== "true") notFound();
  const [{ klnr, paknr }, config] = await Promise.all([searchParams, getPakbonFactuurConfig()]);
  return (
    <AppShell>
      <PakbonFactuurPage config={config} eersteKlant={Number(klnr) || undefined} eerstePakbon={Number(paknr) || undefined} />
    </AppShell>
  );
}
