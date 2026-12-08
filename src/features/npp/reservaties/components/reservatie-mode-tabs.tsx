"use client";

import { cn } from "@/lib/utils";
import type { NppReservatieMode } from "../types";

const MODES: { id: NppReservatieMode; label: string }[] = [
  { id: "direct", label: "Direct" },
  { id: "productie", label: "Productie" },
];

export function ReservatieModeTabs({
  mode,
  onChange,
  showSikta = false,
}: {
  mode: NppReservatieMode;
  onChange: (mode: NppReservatieMode) => void;
  showSikta?: boolean;
}) {
  return (
    <div
      role="tablist"
      aria-label="Reservatiemodus"
      className="flex w-fit rounded-lg border border-border bg-card p-1"
    >
      {(showSikta ? [...MODES, { id: "sikta", label: "Sikta / FUR" } as const] : MODES).map((m) => (
        <button
          key={m.id}
          type="button"
          role="tab"
          aria-selected={mode === m.id}
          onClick={() => onChange(m.id)}
          className={cn(
            "min-h-11 rounded-md px-4 text-sm font-medium transition-colors",
            mode === m.id
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:bg-muted hover:text-foreground",
          )}
        >
          {m.label}
        </button>
      ))}
    </div>
  );
}
