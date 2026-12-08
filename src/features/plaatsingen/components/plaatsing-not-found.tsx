import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function PlaatsingNotFound({ planr, backHref = "/plaatsingen" }: { planr: string | number; backHref?: string }) {
  return (
    <div>
      <Link href={backHref} className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "mb-3 -ml-2.5")}>
        <ArrowLeft /> Terug naar overzicht
      </Link>
      <div className="mb-1.5 text-[11px] font-semibold tracking-[0.08em] text-muted-foreground uppercase">
        Plaatsingen
      </div>
      <div className="mb-6 flex items-baseline justify-between">
        <h1 className="text-[26px] font-bold text-foreground">Plaatsing niet gevonden</h1>
      </div>
      <p className="text-sm text-muted-foreground">
        Plaatsing {planr} bestaat niet of is verwijderd.
      </p>
    </div>
  );
}
