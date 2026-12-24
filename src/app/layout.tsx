import type { Metadata } from "next";
import { Geist } from "next/font/google";
import "./globals.css";
import { UnsavedChangesProvider } from "@/lib/unsaved-changes";
import { SidebarAvailabilityProvider } from "@/components/layout/sidebar";
import { BackendEnvironmentProvider } from "@/features/auth/components/backend-environment-provider";
import { getBackendSession } from "@/features/auth/server/session-cookies";
import { lakorderProefBeschikbaar } from "@/features/lakproductie/lakorder-proef";

// A variable UI face keeps dense ERP data legible at every weight.
const geist = Geist({
  variable: "--font-geist",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Nomaled | ERP & CRM",
  description: "Nomaled ERP & CRM — intern dashboard",
};

// Force all pages to be dynamic to prevent build-time API calls to localhost
export const dynamic = 'force-dynamic';

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const backend = (await getBackendSession())?.backend ?? "test";
  return (
    <html lang="nl" className={`${geist.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col" data-backend-environment={backend}>
        <BackendEnvironmentProvider backend={backend}>
          <SidebarAvailabilityProvider lakorderOpvolgingEnabled={lakorderProefBeschikbaar()}>
            <UnsavedChangesProvider>{children}</UnsavedChangesProvider>
          </SidebarAvailabilityProvider>
        </BackendEnvironmentProvider>
      </body>
    </html>
  );
}
