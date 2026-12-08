import type { ReactNode } from "react";
import { Topbar } from "@/components/layout/topbar";

export default function UitvoeringLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-screen w-full flex-col overflow-hidden bg-background text-foreground">
      <Topbar />
      <main className="flex flex-1 overflow-auto">{children}</main>
    </div>
  );
}
