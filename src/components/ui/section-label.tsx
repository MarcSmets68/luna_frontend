import * as React from "react"
import { cn } from "@/lib/utils"

function SectionLabel({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("mb-3 border-b border-border pb-2.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground", className)}>
      {children}
    </div>
  )
}

export { SectionLabel }