import { notFound, unstable_rethrow } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { LakorderWerklijst } from "@/features/lakproductie/components/lakorder-werklijst";
import { lakorderProefBeschikbaar } from "@/features/lakproductie/lakorder-proef";
import { brusselseDag, maakLakordersWerklijsten, mapLakorderOpvolging } from "@/features/lakproductie/lakorder-werklijst";
import { getLakorderOpvolging } from "@/lib/api-client";

export default async function LakorderOpvolgingPage() {
  if (!lakorderProefBeschikbaar()) notFound();

  let werklijsten: ReturnType<typeof maakLakordersWerklijsten> | null = null;
  try {
    const bron = mapLakorderOpvolging(await getLakorderOpvolging());
    werklijsten = maakLakordersWerklijsten(bron, brusselseDag(new Date()));
  } catch (error) {
    unstable_rethrow(error);
  }

  return (
    <AppShell>
      <LakorderWerklijst werklijsten={werklijsten} />
    </AppShell>
  );
}
