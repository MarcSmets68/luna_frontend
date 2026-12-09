import { notFound } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { HerstelRapportDetailPage } from "@/features/herstel/herstel-rapport-detail-page";

export default async function HerstelRapportRoute({ params }: {
  params: Promise<{ rapnr: string }>;
}) {
  const { rapnr } = await params;
  const nummer = Number(rapnr);
  if (!/^[1-9]\d*$/.test(rapnr) || !Number.isInteger(nummer) || nummer > 2147483647) notFound();
  return <AppShell><HerstelRapportDetailPage key={nummer} rapnr={nummer} /></AppShell>;
}
