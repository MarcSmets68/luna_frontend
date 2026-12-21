"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatBedrag, formatDatum } from "@/lib/format";
import type { FactuurItem } from "@/lib/api-client";
import { BoekhoudexportKnop } from "./boekhoudexport-knop";

function betaaldLabel(item: FactuurItem): string {
  return item.swBetaald ? "Betaald" : "Openstaand";
}

export function FacturenPage({
  items,
  page,
  hasMore,
}: {
  items: FactuurItem[];
  page: number;
  hasMore: boolean;
}) {
  const router = useRouter();

  function goToFactuur(facnr: number) {
    router.push(`/facturatie/${facnr}`);
  }

  return (
    <div>
      <div className="mb-1.5 text-[11px] font-semibold tracking-[0.08em] text-muted-foreground uppercase">
        Facturatie
      </div>
      <div className="mb-6 flex items-baseline justify-between">
        <h1 className="text-[26px] font-bold text-foreground">Alle facturen</h1>
        <div className="flex flex-wrap items-baseline justify-end gap-3">
          <BoekhoudexportKnop />
          {process.env.NEXT_PUBLIC_PAKBON_FACTUUR_ENABLED === "true" && (
            <Link href="/facturatie/uit-pakbon" className={buttonVariants({ size: "sm" })}>Factuur uit pakbon</Link>
          )}
          <div className="text-[13px] text-[#5e5e5e]">Pagina {page}</div>
        </div>
      </div>

      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">Geen facturen gevonden.</p>
      ) : (
        <>
          <Table mobileLabel="Facturen">
            <TableHeader>
              <TableRow>
                <TableHead>Factuurnr</TableHead>
                <TableHead mobileHidden>Datum</TableHead>
                <TableHead>Klant</TableHead>
                <TableHead mobileHidden>Stad</TableHead>
                <TableHead>Bedrag</TableHead>
                <TableHead mobileHidden>Vervaldatum</TableHead>
                <TableHead>Betaald</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item) => (
                <TableRow
                  key={item.facnr}
                  tabIndex={0}
                  role="link"
                  aria-label={`Open factuur ${item.facnr}`}
                  className="cursor-pointer focus:bg-muted/50 focus:outline-none"
                  onClick={() => goToFactuur(item.facnr)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      goToFactuur(item.facnr);
                    }
                  }}
                >
                  <TableCell className="font-semibold">{item.facnr}</TableCell>
                  <TableCell mobileHidden>{formatDatum(item.datum)}</TableCell>
                  <TableCell className="whitespace-normal">{item.naam}</TableCell>
                  <TableCell mobileHidden>{item.stad}</TableCell>
                  <TableCell>
                    {formatBedrag(item.totaal)} {item.munt}
                  </TableCell>
                  <TableCell mobileHidden>{formatDatum(item.vervaldat)}</TableCell>
                  <TableCell>{betaaldLabel(item)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          <div className="mt-4 flex items-center justify-end gap-2">
            {page > 1 ? (
              <Link
                href={`/facturatie/alle?page=${page - 1}`}
                className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
              >
                <ChevronLeft />
                Vorige
              </Link>
            ) : (
              <span
                aria-disabled
                className={cn(buttonVariants({ variant: "outline", size: "sm" }), "pointer-events-none opacity-50")}
              >
                <ChevronLeft />
                Vorige
              </span>
            )}
            {hasMore ? (
              <Link
                href={`/facturatie/alle?page=${page + 1}`}
                className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
              >
                Volgende
                <ChevronRight />
              </Link>
            ) : (
              <span
                aria-disabled
                className={cn(buttonVariants({ variant: "outline", size: "sm" }), "pointer-events-none opacity-50")}
              >
                Volgende
                <ChevronRight />
              </span>
            )}
          </div>
        </>
      )}
    </div>
  );
}
