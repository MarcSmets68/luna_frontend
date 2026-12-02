import * as React from "react"

import { SectionLabel } from "@/components/ui/section-label"
import { cn } from "@/lib/utils"

function FieldGroup({
  title,
  children,
  density = "default",
}: {
  title: string
  children: React.ReactNode
  density?: "default" | "compact"
}) {
  return (
    <div>
      <SectionLabel className={density === "compact" ? "md:mb-2 md:pb-1" : undefined}>{title}</SectionLabel>
      <div className={cn("flex flex-col gap-2", density === "compact" && "md:gap-1")}>{children}</div>
    </div>
  )
}

export { FieldGroup }