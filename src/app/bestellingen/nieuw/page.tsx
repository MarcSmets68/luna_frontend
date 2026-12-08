import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { buttonVariants } from "@/components/ui/button";
import { BestellingCreatePage } from "@/features/bestellingen/components/bestelling-create-page";
import { isBestelorderWritesEnabled } from "@/lib/bestelorder-writes";
import { overviewReturnHref } from "@/lib/overview-navigation";
import { cn } from "@/lib/utils";

export default async function NieuweBestelling({
  searchParams,
}: {
  searchParams: Promise<{ returnTo?: string }>;
}) {
  const { returnTo } = await searchParams;
  const returnHref = overviewReturnHref(returnTo, "/bestellingen");
  const writesEnabled = await isBestelorderWritesEnabled();

  if (!writesEnabled) {
    return (
      <AppShell>
        <div>
          <Link
            href={returnHref}
            className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "mb-3 -ml-2.5")}
          >
            <ArrowLeft />
            Terug naar overzicht
          </Link>
          <h1 className="mb-2 text-[26px] font-bold text-foreground">Nieuwe bestelling</h1>
          <p className="text-sm text-muted-foreground">
            Schrijfacties voor bestelorders staan standaard uit (read-only modus). Schakel
            inkoopbeheer-schrijven pas in nadat de open contractbeslissingen goedgekeurd zijn.
          </p>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <BestellingCreatePage returnHref={returnHref} />
    </AppShell>
  );
}
