import type {
  VervaldagbalansBucket,
  VervaldagbalansBucketTotalen,
  VervaldagbalansItem,
  VervaldagbalansModus,
  VervaldagbalansResponse,
  VervaldagbalansTotalen,
} from "@/lib/api-client";

export const VERVALDAGBALANS_MODUS_OPTIONS: {
  value: VervaldagbalansModus;
  label: string;
  description: string;
}[] = [
  {
    value: "openstaand-vervallen",
    label: "Openstaand / Vervallen",
    description: "Alle openstaande en vervallen facturen en creditnota's",
  },
  {
    value: "vervallen",
    label: "Vervallen",
    description: "Enkel posten waarvan de vervaldatum voor vandaag ligt",
  },
  {
    value: "vervallen-op-datum",
    label: "Vervallen op datum van",
    description: "Alle openstaande posten met vervaldatum tot en met de gekozen datum",
  },
  {
    value: "30-60",
    label: "Vervallen 30 - 60d",
    description: "Vervallen tussen 31 en 60 dagen (V12 > 30 en <= 60)",
  },
  {
    value: "60-90",
    label: "Vervallen 60 - 90d",
    description: "Vervallen tussen 61 en 90 dagen (V12 > 60 en <= 90)",
  },
  {
    value: "90-plus",
    label: "Vervallen > 90d",
    description: "Meer dan 90 dagen vervallen (V12 > 90)",
  },
];

export const BUCKET_LABELS: Record<VervaldagbalansBucket, string> = {
  tot30: "-30d",
  d30_60: "30-60d",
  d60_90: "60-90d",
  d90Plus: ">90d",
  onbekend: "Onbekend",
};

export type TypeFilter = "all" | "FAC" | "CRE";
export type BucketFilter = "all" | "vervallen" | "openstaand" | VervaldagbalansBucket;

export type ClientFilterState = {
  search: string;
  typeFilter: TypeFilter;
  bucketFilter: BucketFilter;
};

export function isValidModus(value: string | undefined): value is VervaldagbalansModus {
  return VERVALDAGBALANS_MODUS_OPTIONS.some((option) => option.value === value);
}

export function modusLabel(modus: VervaldagbalansModus): string {
  return VERVALDAGBALANS_MODUS_OPTIONS.find((option) => option.value === modus)?.label ?? modus;
}

export function isVervaldagbalansExact(data: VervaldagbalansResponse): boolean {
  return data.exactTotaal && data.waarschuwingen.length === 0;
}

export function filterVervaldagbalansItems(
  items: VervaldagbalansItem[],
  filter: ClientFilterState
): VervaldagbalansItem[] {
  const q = filter.search.trim().toLowerCase();

  return items.filter((item) => {
    if (filter.typeFilter !== "all" && item.type !== filter.typeFilter) {
      return false;
    }

    if (filter.bucketFilter === "vervallen" && !item.vervallen) {
      return false;
    }
    if (filter.bucketFilter === "openstaand" && item.vervallen) {
      return false;
    }
    if (
      filter.bucketFilter !== "all" &&
      filter.bucketFilter !== "vervallen" &&
      filter.bucketFilter !== "openstaand" &&
      item.bucket !== filter.bucketFilter
    ) {
      return false;
    }

    if (q.length > 0) {
      const haystack = [
        String(item.klnr),
        item.klantNaam,
        String(item.facnr),
        item.stempel ?? "",
        item.munt,
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(q)) {
        return false;
      }
    }

    return true;
  });
}

function emptyBucketTotalen(): VervaldagbalansBucketTotalen {
  return { totaal: 0, tot30: 0, d30_60: 0, d60_90: 0, d90Plus: 0 };
}

function roundCents(value: number): number {
  return Math.round(value * 100) / 100;
}

export function computeVervaldagbalansTotals(items: VervaldagbalansItem[]): {
  totalen: VervaldagbalansTotalen;
  aantalKlanten: number;
  valutas: string[];
} {
  const vervallen = emptyBucketTotalen();
  const openstaand = emptyBucketTotalen();
  const klanten = new Set<number>();
  const valutas = new Set<string>();

  for (const item of items) {
    klanten.add(item.klnr);
    if (item.munt) valutas.add(item.munt);

    const target = item.vervallen ? vervallen : openstaand;
    target.totaal = roundCents(target.totaal + item.saldo);

    if (item.bucket === "tot30") {
      target.tot30 = roundCents(target.tot30 + item.saldo);
    } else if (item.bucket === "d30_60") {
      target.d30_60 = roundCents(target.d30_60 + item.saldo);
    } else if (item.bucket === "d60_90") {
      target.d60_90 = roundCents(target.d60_90 + item.saldo);
    } else if (item.bucket === "d90Plus") {
      target.d90Plus = roundCents(target.d90Plus + item.saldo);
    }
  }

  const totaal: VervaldagbalansBucketTotalen = {
    totaal: roundCents(vervallen.totaal + openstaand.totaal),
    tot30: roundCents(vervallen.tot30 + openstaand.tot30),
    d30_60: roundCents(vervallen.d30_60 + openstaand.d30_60),
    d60_90: roundCents(vervallen.d60_90 + openstaand.d60_90),
    d90Plus: roundCents(vervallen.d90Plus + openstaand.d90Plus),
  };

  return {
    totalen: { vervallen, openstaand, totaal },
    aantalKlanten: klanten.size,
    valutas: Array.from(valutas).sort(),
  };
}

export function formatIsoDateNl(value: string | null): string {
  if (!value) return "—";
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return value;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

export function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
