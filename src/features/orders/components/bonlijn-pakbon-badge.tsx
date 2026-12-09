"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { getBonLijnPakbonnen, getPakbon, getPaklijnen, type BonLijnPakbonRef } from "@/lib/api-client";
import { heeftLeverbarePaklijn, heeftOpenPick } from "@/features/pakbonnen/lib/pick-eligibility";

export async function isPakbonPickable(paknr: number) {
  try {
    const pakbon = await getPakbon(paknr);
    return !!pakbon && heeftOpenPick(pakbon) && heeftLeverbarePaklijn(await getPaklijnen(paknr));
  } catch {
    return false;
  }
}

export function createPickableLookup() {
  const checked = new Map<number, Promise<boolean>>();
  return (paknr: number) => {
    const existing = checked.get(paknr);
    if (existing) return existing;
    const pending = isPakbonPickable(paknr);
    checked.set(paknr, pending);
    return pending;
  };
}

/**
 * Small reference block per bonlijn-rij, showing in which pakbon(nen) the
 * line is (partially) included. Lazily loaded on mount.
 */
export function BonlijnPakbonBadge({ bonnr, lijnnr, pickEnabled = false, checkPickable = isPakbonPickable }: {
  bonnr: number;
  lijnnr: number;
  pickEnabled?: boolean;
  checkPickable?: (paknr: number) => Promise<boolean>;
}) {
  const [refs, setRefs] = useState<BonLijnPakbonRef[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [pickable, setPickable] = useState<number[]>([]);

  useEffect(() => {
    let cancelled = false;
    getBonLijnPakbonnen(bonnr, lijnnr)
      .then(async (data) => {
        const eligible = pickEnabled ? await Promise.all(data.map(async (ref) =>
          !ref.afgehaald && await checkPickable(ref.paknr) ? ref.paknr : null)) : [];
        if (!cancelled) {
          setRefs(data);
          setFailed(false);
          setPickable(eligible.filter((paknr) => paknr !== null));
        }
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [bonnr, lijnnr, pickEnabled, checkPickable]);

  if (failed) {
    return (
      <Badge
        variant="outline"
        title="Pakbonnen konden niet geladen worden"
        aria-label="Pakbonnen konden niet geladen worden"
      >
        ?
      </Badge>
    );
  }
  if (!refs || refs.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-1">
      {refs.map((ref) => {
        const href = `/pakbonnen/${ref.paknr}`;
        const canPick = pickEnabled && pickable.includes(ref.paknr);
        const pickQuery = new URLSearchParams({ pick: "1", returnTo: `/orders/${bonnr}` });
        return (
          <Link key={ref.paknr} href={canPick ? `${href}?${pickQuery}` : href}>
            <Badge variant={ref.afgehaald ? "secondary" : "outline"}>
              Pakbon {ref.paknr}{canPick ? " · Pick" : ""}
            </Badge>
          </Link>
        );
      })}
    </div>
  );
}
