"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { loginAction } from "../actions";
import type { BackendEnvironment } from "../backend-environment";
import { saveSession } from "../session";
import { redirectIfAuthenticated } from "../require-session";
import { LoginForm, type LoginFormValues } from "./login-form";

const DASHBOARD_PATH = "/";

/**
 * Orchestrates the /login screen: form state lives in LoginForm, this
 * component owns the submit call + session write + redirect (server state
 * vs local UI state split per
 * docs/architecture/login-auth-ontwerp.md §4.3).
 */
export function LoginPage({ productionAvailable = false }: { productionAvailable?: boolean }) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [backend, setBackend] = useState<BackendEnvironment>("test");
  const [pendingProduction, setPendingProduction] = useState<LoginFormValues | null>(null);

  // Already logged in with a valid session? Skip the login screen
  // entirely - §4.5 (reverse use of require-session.ts).
  useEffect(() => {
    redirectIfAuthenticated(router, DASHBOARD_PATH);
  }, [router]);

  async function submitLogin(values: LoginFormValues, target: BackendEnvironment) {
    setIsSubmitting(true);
    setServerError(null);
    try {
      const result = target === "production" ? await loginAction(values, target) : await loginAction(values);
      if (!result.ok) {
        setServerError(result.message);
        return;
      }
      saveSession(result.user);
      router.push(DASHBOARD_PATH);
    } catch (e) {
      setServerError(
        e instanceof Error ? e.message : "Inloggen is mislukt. Probeer het opnieuw."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleSubmit(values: LoginFormValues) {
    if (productionAvailable && backend === "production") {
      setPendingProduction(values);
    } else {
      void submitLogin(values, "test");
    }
  }

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-background px-4">
      <Card className="w-full max-w-sm">
        <CardContent>
          <div className="mb-6 text-center">
            <h1 className="text-[26px] font-bold text-foreground">Nomaled ERP &amp; CRM</h1>
            <p className="mt-1 text-sm text-muted-foreground">Log in om verder te gaan</p>
            {!productionAvailable && (
              <span className="mt-3 inline-block rounded-md bg-amber-100 px-2 py-1 text-xs font-bold text-amber-950">TEST</span>
            )}
          </div>
          <LoginForm
            backend={backend}
            onBackendChange={productionAvailable ? setBackend : undefined}
            onSubmit={handleSubmit}
            isSubmitting={isSubmitting}
            serverError={serverError}
          />
        </CardContent>
      </Card>
      <Dialog open={pendingProduction !== null} onOpenChange={(open) => { if (!open) setPendingProduction(null); }}>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle className="text-red-800">Inloggen op PRODUCTIE?</DialogTitle>
            <DialogDescription>
              Je gaat werken in de live omgeving. Wijzigingen worden opgeslagen in de productiedatabase.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setPendingProduction(null)}>Annuleren</Button>
            <Button type="button" className="bg-red-700 text-white hover:bg-red-800" onClick={() => {
              if (!pendingProduction) return;
              setPendingProduction(null);
              void submitLogin(pendingProduction, "production");
            }}>Inloggen op PRODUCTIE</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
