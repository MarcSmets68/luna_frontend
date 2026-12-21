import { unstable_rethrow } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { ApiErrorMessage } from "@/components/error/api-error-message";
import { ProductieplanningPage } from "@/features/productieplanning/components/productieplanning-page";
import {
  fromKantoorplanning,
  fromLak,
  fromLedMontage,
  type Afdeling,
} from "@/features/productieplanning/lib/build-planning";
import {
  getKantoorplanning,
  getLakproductieItems,
  getPlanningQueue,
} from "@/lib/api-client";

export const dynamic = "force-dynamic";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function defaultPeriod(today: Date): { datumVan: string; datumTot: string } {
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 14);
  const end = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 42);
  return { datumVan: toIsoDate(start), datumTot: toIsoDate(end) };
}

function errorMessage(reason: unknown): string {
  return reason instanceof Error ? reason.message : "Onbekende fout";
}

export default async function Planning({
  searchParams,
}: {
  searchParams?: Promise<{ datumVan?: string; datumTot?: string }>;
}) {
  const query = await searchParams;
  const today = new Date();
  const defaults = defaultPeriod(today);
  const datumVan = query?.datumVan && ISO_DATE.test(query.datumVan) ? query.datumVan : defaults.datumVan;
  const datumTot = query?.datumTot && ISO_DATE.test(query.datumTot) ? query.datumTot : defaults.datumTot;

  const [led, lak, kantoor] = await Promise.allSettled([
    getPlanningQueue(),
    getLakproductieItems(),
    getKantoorplanning({ datumVan, datumTot }),
  ]);

  if (led.status === "rejected") unstable_rethrow(led.reason);
  if (lak.status === "rejected") unstable_rethrow(lak.reason);
  if (kantoor.status === "rejected") unstable_rethrow(kantoor.reason);

  if (led.status === "rejected" && lak.status === "rejected" && kantoor.status === "rejected") {
    return <ApiErrorMessage error={kantoor.reason} pageName="de planning" />;
  }

  const errors: { afdeling: Afdeling | "kantoorplanning"; message: string }[] = [];
  if (led.status === "rejected") errors.push({ afdeling: "led-montage", message: errorMessage(led.reason) });
  if (lak.status === "rejected") errors.push({ afdeling: "lak", message: errorMessage(lak.reason) });
  if (kantoor.status === "rejected") {
    errors.push({ afdeling: "kantoorplanning", message: errorMessage(kantoor.reason) });
  }

  const entries = [
    ...(led.status === "fulfilled" ? fromLedMontage(led.value.items) : []),
    ...(lak.status === "fulfilled" ? fromLak(lak.value) : []),
    ...(kantoor.status === "fulfilled" ? fromKantoorplanning(kantoor.value) : []),
  ];

  return (
    <AppShell>
      <ProductieplanningPage
        entries={entries}
        errors={errors}
        datumVan={datumVan}
        datumTot={datumTot}
        today={today}
      />
    </AppShell>
  );
}
