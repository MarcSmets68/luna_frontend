import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Shared heading rhythm for list, dashboard and report entry screens. */
export function PageHeader({
  section,
  title,
  children,
  density = "default",
}: {
  section: string;
  title: string;
  children?: ReactNode;
  density?: "default" | "compact";
}) {
  return (
    <div className={cn("mb-7", density === "compact" && "md:mb-4")}>
      <div className={cn("mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-primary-600", density === "compact" && "md:mb-1")}>
        {section}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className={cn("text-[28px] font-semibold text-foreground sm:text-[30px]", density === "compact" && "md:text-2xl md:leading-8")}>{title}</h1>
        {children && <div className="flex flex-wrap items-center gap-3 text-[13px] text-muted-foreground">{children}</div>}
      </div>
    </div>
  );
}
