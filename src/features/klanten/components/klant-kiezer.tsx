import Link from "next/link";
import { ChevronRight, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import type { KlantItem } from "@/lib/api-client";

/** First step of a create flow started outside a klantfiche: pick the klant,
    then continue to `${createPath}?klnr=...`. Plain GET form, no client JS. */
export function KlantKiezer({
  section,
  title,
  createPath,
  naam,
  items,
  hasMore,
}: {
  section: string;
  title: string;
  createPath: string;
  naam: string;
  items: KlantItem[];
  hasMore: boolean;
}) {
  return (
    <div>
      <PageHeader section={section} title={title} />

      <form
        method="get"
        action={createPath}
        role="search"
        className="mb-5 flex flex-wrap items-end gap-3 rounded-xl border border-border bg-card p-4 shadow-(--shadow-surface)"
      >
        <div className="flex min-w-0 flex-col gap-1">
          <label htmlFor="klant-kiezer-naam" className="text-[12px] text-muted-foreground">
            Kies eerst een klant
          </label>
          <div className="relative w-[280px] max-w-full">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="klant-kiezer-naam"
              name="naam"
              className="pl-8"
              placeholder="Zoek op naam (bv. Smets Marc)..."
              defaultValue={naam}
              autoFocus
            />
          </div>
        </div>
        <Button type="submit" size="sm">
          Zoeken
        </Button>
      </form>

      {naam === "" ? null : items.length === 0 ? (
        <p className="text-sm text-muted-foreground">Geen klanten gevonden voor &quot;{naam}&quot;.</p>
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
          {items.map((klant) => (
            <li key={klant.klnr}>
              <Link
                href={`${createPath}?klnr=${klant.klnr}`}
                className="flex items-center gap-4 px-4 py-3 text-sm hover:bg-muted/50 focus:bg-muted/50 focus:outline-none"
              >
                <span className="w-16 shrink-0 font-semibold text-primary-600">{klant.klnr}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-foreground">{klant.naam}</span>
                  <span className="block truncate text-muted-foreground">
                    {[klant.naam1, klant.stad].filter(Boolean).join(" · ")}
                  </span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
              </Link>
            </li>
          ))}
        </ul>
      )}

      {naam !== "" && hasMore ? (
        <p className="mt-3 text-sm text-muted-foreground">
          Meer dan {items.length} klanten gevonden. Verfijn je zoekopdracht om de juiste klant te vinden.
        </p>
      ) : null}
    </div>
  );
}
