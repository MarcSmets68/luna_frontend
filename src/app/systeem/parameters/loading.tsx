import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/ui/page-header";

export default function LoadingSysteemParameters() {
  return (
    <AppShell>
      <PageHeader section="Systeem" title="Systeemparameters" />
      <p role="status" className="text-sm text-muted-foreground">Systeemparameters laden…</p>
    </AppShell>
  );
}
