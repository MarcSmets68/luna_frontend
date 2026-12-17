import { redirect, unstable_rethrow } from "next/navigation";
import { getBackendSession } from "@/features/auth/server/session-cookies";
import { SESSION_EXPIRED_PATH } from "@/features/auth/cookie-names";

// Server-side half of the environment adapter used by http.ts, reached
// through the "#api-runtime" subpath import (package.json) so `next/headers`
// never reaches the browser bundle. The client layer gets
// ./api-runtime.client.ts instead.

export { apiBaseUrl } from "./backend-config.server";

export function backendExpectationHeaders(): Record<string, string> {
  return {};
}

export async function readBackendSession() {
  let session;
  try {
    session = await getBackendSession();
  } catch (error) {
    // Re-throw Next.js internals (e.g. dynamic-usage signals); anything else
    // means we are outside a request scope, where there is no cookie.
    unstable_rethrow(error);
    return undefined;
  }
  if (session === null) redirect(SESSION_EXPIRED_PATH);
  return session;
}

/**
 * Central 401 handling: the backend rejected the cookie token. Cookies can
 * only be cleared in a route handler, so redirect there (it then sends the
 * user to /login). Does nothing when no cookie token was sent (e.g. /login
 * or an explicitly passed token).
 */
export function handleUnauthorized(usedCookieToken: boolean): void {
  if (usedCookieToken) redirect(SESSION_EXPIRED_PATH);
}
