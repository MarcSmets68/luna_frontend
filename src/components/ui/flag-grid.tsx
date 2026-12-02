import * as React from "react"

import { Checkbox } from "@/components/ui/checkbox"
import { SectionLabel } from "@/components/ui/section-label"
import { cn } from "@/lib/utils"

type FlagGridItem = {
  key: string
  label: string
  checked: boolean
  onToggle: () => void
  disabled?: boolean
}

function FlagGrid({ title, items, density = "default" }: { title?: string; items: FlagGridItem[]; density?: "default" | "compact" }) {
  return (
    <div>
      {title && <SectionLabel className={density === "compact" ? "md:mb-1 md:pb-1" : undefined}>{title}</SectionLabel>}
      <div className={cn("grid grid-cols-1 gap-2 sm:grid-cols-2 pt-2", density === "compact" && "md:flex md:flex-wrap md:gap-x-6 md:gap-y-1 md:pt-0")}>
        {items.map((item) => (
          <label key={item.key} className={cn("flex h-8 items-center gap-2", density === "compact" && "md:h-7")}>
            <Checkbox
              checked={item.checked}
              onCheckedChange={item.onToggle}
              disabled={item.disabled}
            />
            <span className={cn("text-sm text-foreground", density === "compact" && "md:text-[13px]")}>{item.label}</span>
          </label>
        ))}
      </div>
    </div>
  )
}

export { FlagGrid }
export type { FlagGridItem }
