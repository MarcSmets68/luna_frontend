"use server";

import { redirect } from "next/navigation";
import { login, logout } from "@/lib/api/auth";
import type { LoginRequest } from "@/lib/api/auth";
import { ApiError } from "@/lib/api/http";
import { isProductionBackendAvailable } from "@/lib/api/backend-config.server";
import { isBackendEnvironment, type BackendEnvironment } from "./backend-environment";
import { LOGIN_PATH } from "./cookie-names";
import {
  clearSessionCookies,
  getBackendSession,
  setSessionCookies,
  type AuthUser,
} from "./server/session-cookies";

export type LoginActionResult =
  | { ok: true; user: AuthUser }
  | { ok: false; message: string; status?: number };

const LOGIN_FAILED = "Inloggen is mislukt. Probeer het opnieuw.";

/**
 * Logs in against the backend and stores the token in an httpOnly cookie.
 * Returns an envelope instead of throwing: errors thrown from server actions
 * lose their message in production builds, and the backend's own messages
 * (400/401/403/429) must reach the login form verbatim.
 */
export async function loginAction(payload: LoginRequest, backend: BackendEnvironment = "test"): Promise<LoginActionResult> {
  if (!isBackendEnvironment(backend) || (backend === "production" && !isProductionBackendAvailable())) {
    return { ok: false, message: "De gekozen omgeving is niet beschikbaar." };
  }
  try {
    const result = await login(payload, backend);
    return { ok: true, user: await setSessionCookies(result, backend) };
  } catch (e) {
    return {
      ok: false,
      message: e instanceof Error ? e.message : LOGIN_FAILED,
      status: e instanceof ApiError ? e.status : undefined,
    };
  }
}

/**
 * Ends the session server-side and always clears the cookies, regardless of
 * whether the backend call succeeds (same as the previous client flow).
 */
export async function logoutAction(): Promise<void> {
  try {
    const session = await getBackendSession();
    if (session) await logout(session.token, session.backend);
  } catch {
    // Cookies are cleared regardless of the backend call's outcome.
  } finally {
    await clearSessionCookies();
  }
  redirect(LOGIN_PATH);
}
