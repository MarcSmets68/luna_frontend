import { NextResponse, type NextRequest } from "next/server";
import { AUTH_TOKEN_COOKIE, AUTH_USER_COOKIE } from "@/features/auth/cookie-names";
import { BACKEND_ENVIRONMENT_HEADER } from "@/features/auth/backend-environment";
import { parseBackendSession } from "@/features/auth/server/backend-session";
import { apiBaseUrl } from "@/lib/api/backend-config.server";
import { normalizePasoeQuery } from "@/lib/api/pasoe-query";

// Same-origin proxy for calls made from the browser. The browser cannot read
// the httpOnly token cookie, so it sends its requests here and this handler
// forwards them to the PASOE backend with the token as `X-Auth-Token`.
// Login and logout have dedicated server actions and are not proxied.
//
// Only signed-in users are forwarded (no endpoint is public through this
// proxy), and only to the Luna resources below. Every segment must be a plain
// name: Tomcat strips `;` parameters and resolves `..` itself, so `..;`, `\`,
// `//` or encoded slashes could otherwise reach other apps on the backend.

const PREFIX = "/api/backend";
const RESOURCES = new Set([
  "actie",
  "ai-search",
  "artikel",
  "artikelbeheer",
  "bestelorder",
  "bon",
  "codes",
  "dashboard",
  "dev-users",
  "documenten",
  "factuur",
  "gebruiker",
  "herstel",
  "inventaris",
  "klant",
  "kleur-lak",
  "korting",
  "lakproduktie",
  "leverancier",
  "leveranciersprijslijst",
  "npp",
  "offerte",
  "pakbon",
  "plaatsing",
  "project",
  "rapportage",
]);
// Same rule as the /dev-users page in src/proxy.ts.
const DEV_ONLY_RESOURCES = new Set(["dev-users"]);
const FORWARDED_REQUEST_HEADERS = ["accept", "content-type"];

// Checked decoded, so `%2f`, `%5c` and `%3b` are rejected as well.
function isSafeSegment(raw: string): boolean {
  let decoded: string;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    return false;
  }
  return decoded !== "" && decoded !== "." && decoded !== ".." && !/[/\\;\u0000-\u001f\u007f]/.test(decoded);
}

function isAllowedPath(path: string): boolean {
  if (path === "/pricing/formulier" || path === "/systeem/parameters") return true;
  if (!path.startsWith("/")) return false;
  const segments = path.slice(1).split("/");
  if (!segments.every(isSafeSegment) || !RESOURCES.has(segments[0])) return false;
  return !(process.env.NODE_ENV === "production" && DEV_ONLY_RESOURCES.has(segments[0]));
}

// Defense in depth next to the SameSite=Lax cookie: a state-changing request
// that names an Origin must come from this very host.
function isSameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

const json = (status: number, message: string) =>
  NextResponse.json({ error: { message, code: status } }, { status });

function expireSession(response: NextResponse): NextResponse {
  response.cookies.delete(AUTH_TOKEN_COOKIE);
  response.cookies.delete(AUTH_USER_COOKIE);
  return response;
}

async function forward(request: NextRequest): Promise<NextResponse> {
  const path = request.nextUrl.pathname.slice(PREFIX.length);
  if (!isAllowedPath(path)) return json(404, "Niet gevonden");
  if (path === "/pricing/formulier" && request.method !== "POST") {
    return json(405, "Deze methode is niet toegestaan voor dit prijspad.");
  }

  const session = parseBackendSession(request.cookies.get(AUTH_TOKEN_COOKIE)?.value);
  if (session === null) return expireSession(json(401, "Ongeldige of verlopen sessie"));
  if (!session) return json(401, "Niet aangemeld");

  const expectedBackend = request.headers.get(BACKEND_ENVIRONMENT_HEADER) ?? "test";
  if (expectedBackend !== session.backend) {
    return json(409, "De omgeving is gewijzigd. Vernieuw deze pagina voordat je verdergaat.");
  }

  const isRead = request.method === "GET" || request.method === "HEAD";
  const isSysteemParameters = path === "/systeem/parameters";
  if (isSysteemParameters && !isRead && request.method !== "PUT") {
    return json(405, "Deze methode is niet toegestaan voor systeemparameters.");
  }
  if (!isRead && (path === "/gebruiker" || path.startsWith("/gebruiker/"))) {
    return json(405, "De gebruikerslijst is alleen-lezen.");
  }
  const isLakexport = path === "/lakproduktie/export";
  if (!isRead && isLakexport) return json(405, "Gebruik GET voor de lakexport.");
  const isDocumentAction = request.method === "POST" &&
    (/^\/documenten\/(orderbevestiging|verzendnota|factuur)\/[1-9]\d{0,9}\/definitief$/.test(path) ||
      /^\/documenten\/afkeurrapport\/[1-9]\d{0,9}\/boeken$/.test(path) ||
      /^\/documenten\/aanmaning\/[1-9]\d{0,9}\/registreren$/.test(path));
  if (!isRead && (path === "/documenten" || path.startsWith("/documenten/")) &&
      !isDocumentAction) {
    return json(405, "Deze methode is niet toegestaan voor dit documentpad.");
  }
  if (!isRead && !isSameOrigin(request)) return json(403, "Ongeldige oorsprong");

  const headers: Record<string, string> = {};
  for (const name of FORWARDED_REQUEST_HEADERS) {
    const value = request.headers.get(name);
    if (value) headers[name] = value;
  }
  headers["X-Auth-Token"] = session.token;

  // Next.js can reserialize spaces as "+" before this handler.
  const search = normalizePasoeQuery(request.nextUrl.search);
  const upstream = await fetch(`${apiBaseUrl(session.backend)}${path}${search}`, {
    method: request.method,
    headers,
    body: isRead ? undefined : await request.text(),
    cache: "no-store",
  });
  const attachment = isLakexport ? upstream.headers.get("content-disposition") : null;

  const response = new NextResponse(upstream.body, {
    status: upstream.status,
    headers: {
      "content-type": upstream.headers.get("content-type") ?? "application/json",
      ...(attachment ? { "content-disposition": attachment } : {}),
      ...(path.startsWith("/documenten/") || path === "/factuur/boekhoudexport" || isLakexport || isSysteemParameters
        ? { "cache-control": "private, no-store" } : {}),
    },
  });
  return upstream.status === 401 ? expireSession(response) : response;
}

export {
  forward as GET,
  forward as POST,
  forward as PUT,
  forward as DELETE,
};
