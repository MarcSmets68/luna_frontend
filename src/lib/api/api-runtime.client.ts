// Browser/client-layer half of the environment adapter used by http.ts (see
// ./api-runtime.server.ts). The browser never talks to the backend directly:
// calls go to the same-origin proxy route (app/api/backend/[...path]), which
// adds the token from the httpOnly cookie. There is no cookie access here -
// only the server can read it.

import { AUTH_USER_COOKIE, LOGIN_PATH } from "@/features/auth/cookie-names";
import { BACKEND_ENVIRONMENT_HEADER, type BackendEnvironment, type BackendSession } from "@/features/auth/backend-environment";

export function apiBaseUrl(backend?: BackendEnvironment): string {
  void backend;
  return "/api/backend";
}

export async function readBackendSession(): Promise<BackendSession | undefined> {
  return undefined;
}

export function backendExpectationHeaders(): Record<string, string> {
  const backend = typeof document === "undefined" ? undefined : document.body.dataset.backendEnvironment;
  return backend ? { [BACKEND_ENVIRONMENT_HEADER]: backend } : {};
}

/**
 * The proxy route answered 401: the session is gone. Drop the readable user
 * cookie (the proxy route already cleared the httpOnly one) and go to /login.
 */
export function handleUnauthorized(usedCookieToken: boolean): void {
  void usedCookieToken; // always relevant in the browser; kept for signature parity
  document.cookie = `${AUTH_USER_COOKIE}=; Max-Age=0; path=/`;
  window.location.assign(LOGIN_PATH);
}
