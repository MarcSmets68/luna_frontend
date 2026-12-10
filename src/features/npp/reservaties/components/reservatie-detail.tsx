"use client";

import { useReservatieDetail } from "../hooks/use-reservatie-detail";
import { ReservatieDetailRow } from "./reservatie-detail-row";
import { ReservatieScan } from "./reservatie-scan";
import { reservatieWritesEnabled } from "../lib/writes";
import { ProductieEtikettenBalk } from "@/features/npp/etiketten/components/productie-etiketten-balk";

const EUR = new Intl.NumberFormat("nl-BE", {
  style: "currency",
  currency: "EUR",
});

export function ReservatieDetail({
  bonnr,
  groepnr,
  sikta = false,
}: {
  bonnr: number;
  groepnr?: number;
  sikta?: boolean;
}) {
  const { data, loading, error, refresh } = useReservatieDetail(bonnr, groepnr || undefined);
  const items = groepnr === 0 ? data?.items.filter((item) => item.groepnr === 0) : data?.items;
  const canScan = reservatieWritesEnabled() && data?.writesEnabled === true;

  return (
    <div className="flex w-full flex-col gap-6 p-6 sm:p-8">
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      {loading && (
        <p className="text-sm text-muted-foreground">
          Reservatie wordt geladen...
        </p>
      )}

      {data && (
        <>
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h1 className="font-heading text-xl font-semibold text-foreground">
              Bon {data.bonnr}
              {data.groepnr > 0 && <> &middot; LVB {data.groepnr}</>}
              {groepnr === 0 && <> &middot; Groep 0</>}
              {sikta && <> &middot; Sikta / FUR</>}
            </h1>
            <span className="text-base font-medium text-foreground">
              {EUR.format(data.nBedrag)}
            </span>
          </div>

          <ProductieEtikettenBalk
            bonnr={data.bonnr}
            groepnr={groepnr ?? data.groepnr}
            soorten={sikta ? ["spot-box", "sikta", "spot-ce"] : ["box", "tekening", "preproductie", "zaagbon", "montagebon"]}
          />

          {!items?.length ? (
            <p className="text-sm text-muted-foreground">
              Geen lijnen gevonden.
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              {items.map((item) => (
                <div key={`${data.bonnr}-${item.groepnr}-${item.lijnnr}`}>
                  <ReservatieDetailRow item={item} />
                  {canScan && item.effectiefStatus !== null &&
                    (!sikta || item.variant?.startsWith("sikta") || item.variant === "samengesteld") && (
                      <ReservatieScan bonnr={bonnr} item={item} onConfirmed={refresh} />
                    )}
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
