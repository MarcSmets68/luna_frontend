// @vitest-environment node
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DELETE, GET, POST, PUT } from "../route";

const BACKEND = "http://backend/web";

function request(path: string, init: { method?: string; body?: string; headers?: Record<string, string> } = {}) {
  return new NextRequest(`http://localhost:3000/api/backend${path}`, {
    method: init.method ?? "GET",
    body: init.body,
    headers: { host: "localhost:3000", ...init.headers },
  });
}

const upstreamJson = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

describe("/api/backend proxy route", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.stubEnv("API_BASE_URL", BACKEND);
    fetchMock = vi.fn().mockImplementation(async () => upstreamJson({ ok: true }));
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  const sent = () => fetchMock.mock.calls[0] as [string, RequestInit & { headers: Record<string, string> }];

  it("forwards GET with the path, query string and the cookie token as X-Auth-Token", async () => {
    const res = await GET(request("/klant?page=1&naam=a%20b", { headers: { cookie: "luna.auth.token=abc" } }));
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ ok: true });
    const [url, init] = sent();
    expect(url).toBe(`${BACKEND}/klant?page=1&naam=a%20b`);
    expect(init.method).toBe("GET");
    expect(init.headers["X-Auth-Token"]).toBe("abc");
    expect(init.cache).toBe("no-store");
  });

  it("keeps percent-encoded path segments intact", async () => {
    await GET(request("/artikel/a%20b%25", { headers: { cookie: "luna.auth.token=abc" } }));
    expect(sent()[0]).toBe(`${BACKEND}/artikel/a%20b%25`);
  });

  it("forwards P3 action reads and discount previews with special keys in the query", async () => {
    const headers = { cookie: "luna.auth.token=abc", origin: "http://localhost:3000" };
    await expect(GET(request("/actie?alleenActief=true", { headers }))).resolves.toHaveProperty("status", 200);
    expect(sent()[0]).toBe(`${BACKEND}/actie?alleenActief=true`);
    const path = "/korting/basis/toepassen?kode=A%2FB";
    const body = '{"klnr":1,"confirm":false}';
    await expect(POST(request(path, { method: "POST", body, headers }))).resolves.toHaveProperty("status", 200);
    expect(fetchMock).toHaveBeenLastCalledWith(`${BACKEND}${path}`, expect.objectContaining({ body, method: "POST" }));
  });

  it("forwards authenticated P4 lists and same-origin composite writes with intact query keys", async () => {
    const headers = { cookie: "luna.auth.token=abc", origin: "http://localhost:3000" };
    await expect(GET(request("/kleur-lak/afwerkingen", { headers }))).resolves.toHaveProperty("status", 200);
    expect(sent()[0]).toBe(`${BACKEND}/kleur-lak/afwerkingen`);
    const path = "/kleur-lak/qc-controlepunten?profielgroep=A%2FB%25&swComplex=false&lijnnr=100";
    const body = '{"swInfo":true}';
    await expect(PUT(request(path, { method: "PUT", body, headers }))).resolves.toHaveProperty("status", 200);
    expect(fetchMock).toHaveBeenLastCalledWith(`${BACKEND}${path}`, expect.objectContaining({ body, method: "PUT" }));
    await expect(PUT(request(path, { method: "PUT", body, headers: { ...headers, origin: "https://elsewhere.example" } })))
      .resolves.toHaveProperty("status", 403);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("forwards only the authenticated same-origin form pricing POST", async () => {
    const path = "/pricing/formulier";
    const body = '{"document":"bon","regels":[]}';
    const headers = { cookie: "luna.auth.token=v1:test:abc", origin: "http://localhost:3000" };
    await expect(POST(request(path, { method: "POST", headers, body }))).resolves.toHaveProperty("status", 200);
    expect(sent()[0]).toBe(`${BACKEND}${path}`);
    expect(sent()[1]).toMatchObject({ method: "POST", body, headers: { "X-Auth-Token": "abc" } });
    await expect(POST(request(path, { method: "POST", body }))).resolves.toHaveProperty("status", 401);
    await expect(POST(request(path, { method: "POST", headers: { ...headers, origin: "https://elsewhere.example" }, body })))
      .resolves.toHaveProperty("status", 403);
    await expect(DELETE(request(path, { method: "DELETE", headers }))).resolves.toHaveProperty("status", 405);
    await expect(POST(request("/pricing/bereken", { method: "POST", headers, body }))).resolves.toHaveProperty("status", 404);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("forwards only authenticated GET and same-origin PUT for the exact P7 system parameters route", async () => {
    const path = "/systeem/parameters";
    const headers = { cookie: "luna.auth.token=v1:test:abc", origin: "http://localhost:3000", "content-type": "application/json" };
    const response = await GET(request(path, { headers }));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(sent()[0]).toBe(`${BACKEND}${path}`);
    const body = '{"swLijnen":false}';
    await expect(PUT(request(path, { method: "PUT", headers, body }))).resolves.toHaveProperty("status", 200);
    expect(fetchMock).toHaveBeenLastCalledWith(`${BACKEND}${path}`, expect.objectContaining({
      method: "PUT", body, headers: { "X-Auth-Token": "abc", "content-type": "application/json" },
    }));
    await expect(GET(request(path))).resolves.toHaveProperty("status", 401);
    await expect(PUT(request(path, { method: "PUT", body, headers: { ...headers, origin: "https://elsewhere.example" } })))
      .resolves.toHaveProperty("status", 403);
    await expect(DELETE(request(path, { method: "DELETE", headers }))).resolves.toHaveProperty("status", 405);
    await expect(GET(request("/systeem/gebruikers", { headers }))).resolves.toHaveProperty("status", 404);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("routes a production session to production with its original token", async () => {
    vi.stubEnv("API_BASE_URL_PRODUCTION", "http://production-fixture/web");
    await expect(GET(request("/klant", { headers: { cookie: "luna.auth.token=v1:production:abc", "X-Luna-Environment": "production" } })))
      .resolves.toHaveProperty("status", 200);
    expect(sent()[0]).toBe("http://production-fixture/web/klant");
    expect(sent()[1].headers["X-Auth-Token"]).toBe("abc");
  });

  it("does not forward legacy requests without an environment header to production", async () => {
    vi.stubEnv("API_BASE_URL_PRODUCTION", "http://production-fixture/web");
    const response = await POST(request("/klant", {
      method: "POST",
      body: "{}",
      headers: { cookie: "luna.auth.token=v1:production:abc" },
    }));
    expect(response.status).toBe(409);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects a write from a stale TEST tab after switching to production", async () => {
    vi.stubEnv("API_BASE_URL_PRODUCTION", "http://production-fixture/web");
    const response = await POST(request("/klant", {
      method: "POST",
      body: "{}",
      headers: { cookie: "luna.auth.token=v1:production:abc", "X-Luna-Environment": "test" },
    }));
    expect(response.status).toBe(409);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each(["v1:production:abc", "v1:unknown:abc"])("expires an unavailable or unknown session without forwarding it (%s)", async (token) => {
    vi.stubEnv("API_BASE_URL_PRODUCTION", "");
    const response = await GET(request("/klant", { headers: { cookie: `luna.auth.token=${token}` } }));
    expect(response.status).toBe(401);
    expect(response.cookies.get("luna.auth.token")?.value).toBe("");
    expect(response.cookies.get("luna.auth.user")?.value).toBe("");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("keeps document printing read-only and prevents caching the output", async () => {
    const path = "/documenten/offerte/123/pdf?versie=2";
    const headers = { cookie: "luna.auth.token=abc" };
    const result = await GET(request(path, { headers }));
    expect(result.headers.get("cache-control")).toBe("private, no-store");
    expect(sent()[0]).toBe(`${BACKEND}${path}`);
    await expect(POST(request(path, { method: "POST", headers }))).resolves.toHaveProperty("status", 405);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("forwards lakexport as a private CSV attachment and blocks writes", async () => {
    const path = "/lakproduktie/export";
    const headers = { cookie: "luna.auth.token=abc", accept: "text/csv" };
    const csv = Uint8Array.from('"Bonnr";"PréProductie"\r\n', (c) => c.charCodeAt(0));
    fetchMock.mockResolvedValueOnce(new Response(csv, { headers: {
      "content-type": "text/csv; charset=iso-8859-15",
      "content-disposition": "attachment; filename=LakProductie.csv",
    } }));
    const response = await GET(request(path, { headers }));
    expect(response.headers.get("content-type")).toBe("text/csv; charset=iso-8859-15");
    expect(response.headers.get("content-disposition")).toBe("attachment; filename=LakProductie.csv");
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(csv);
    expect(sent()[0]).toBe(`${BACKEND}${path}`);
    expect(sent()[1].headers).toEqual({ accept: "text/csv", "X-Auth-Token": "abc" });
    await expect(POST(request(path, { method: "POST", headers }))).resolves.toHaveProperty("status", 405);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("forwards only the exact same-origin finalisation POST for an order confirmation", async () => {
    const path = "/documenten/orderbevestiging/123/definitief";
    const headers = { cookie: "luna.auth.token=abc", origin: "http://localhost:3000" };
    fetchMock.mockResolvedValueOnce(upstreamJson({ error: { message: "Niet meer open" } }, 409));
    const response = await POST(request(path, { method: "POST", headers }));
    expect(response.status).toBe(409);
    expect(sent()[0]).toBe(`${BACKEND}${path}`);
    expect(sent()[1].headers["X-Auth-Token"]).toBe("abc");
    await expect(POST(request(path, { method: "POST", headers: { ...headers, origin: "https://external.example" } })))
      .resolves.toHaveProperty("status", 403);
    await expect(PUT(request(path, { method: "PUT", headers }))).resolves.toHaveProperty("status", 405);
    await expect(POST(request("/documenten/offerte/123/definitief", { method: "POST", headers })))
      .resolves.toHaveProperty("status", 405);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it.each(["verzendnota", "factuur"])("forwards only the exact finalisation POST for %s", async (soort) => {
    const path = `/documenten/${soort}/123/definitief`;
    const headers = { cookie: "luna.auth.token=abc", origin: "http://localhost:3000" };
    fetchMock.mockResolvedValueOnce(upstreamJson({ stempel: "V" }));
    await expect(POST(request(path, { method: "POST", headers }))).resolves.toHaveProperty("status", 200);
    expect(sent()[0]).toBe(`${BACKEND}${path}`);
    await expect(POST(request(path, { method: "POST", headers: { ...headers, origin: "https://external.example" } })))
      .resolves.toHaveProperty("status", 403);
    await expect(PUT(request(path, { method: "PUT", headers }))).resolves.toHaveProperty("status", 405);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("allows authenticated repair reads and forwards an empty repair DELETE response", async () => {
    const headers = { cookie: "luna.auth.token=abc" };
    const preview = await GET(request("/herstel/rapporten/35/preview", { headers }));
    expect(preview.status).toBe(200);
    expect(sent()[0]).toBe(`${BACKEND}/herstel/rapporten/35/preview`);
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    const deleted = await DELETE(request("/herstel/rapporten/35", { method: "DELETE", headers }));
    expect(deleted.status).toBe(204);
    await expect(deleted.text()).resolves.toBe("");
  });

  it("forwards only the exact same-origin reminder registration POST with its confirmation", async () => {
    const path = "/documenten/aanmaning/11790/registreren";
    const headers = { cookie: "luna.auth.token=abc", origin: "http://localhost:3000", "content-type": "application/json" };
    const body = '{"facnr":91001,"niveau":1,"selectie":"snapshot","dispatchBevestigd":true}';
    await expect(POST(request(path, { method: "POST", headers, body }))).resolves.toHaveProperty("status", 200);
    expect(sent()[0]).toBe(`${BACKEND}${path}`);
    expect(sent()[1].body).toBe(body);
    await expect(POST(request(path, { method: "POST", headers: { ...headers, origin: "https://external.example" }, body })))
      .resolves.toHaveProperty("status", 403);
    await expect(POST(request("/documenten/aanmaning/11790/pdf", { method: "POST", headers })))
      .resolves.toHaveProperty("status", 405);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("forwards the explicit afkeur POST but never allows writes to the rappel", async () => {
    const path = "/documenten/afkeurrapport/123/boeken";
    const headers = { cookie: "luna.auth.token=abc", origin: "http://localhost:3000" };
    fetchMock.mockResolvedValueOnce(upstreamJson({ error: { message: "Niet meer open" } }, 409));
    await expect(POST(request(path, { method: "POST", headers }))).resolves.toHaveProperty("status", 409);
    expect(sent()[0]).toBe(`${BACKEND}${path}`);
    await expect(POST(request(path, { method: "POST", headers: { ...headers, origin: "https://external.example" } })))
      .resolves.toHaveProperty("status", 403);
    await expect(POST(request("/documenten/afkeurrapport/rappel", { method: "POST", headers })))
      .resolves.toHaveProperty("status", 405);
    await expect(PUT(request(path, { method: "PUT", headers }))).resolves.toHaveProperty("status", 405);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("forwards master data to its own route with the exact encoded SKU in the query", async () => {
    const body = '{"revision":"abc","velden":{"merk":"NomaLED"}}';
    const res = await PUT(request("/artikelbeheer?artnr=100%25.A%20B", {
      method: "PUT", body, headers: { cookie: "luna.auth.token=abc", "content-type": "application/json" },
    }));
    expect(res.status).toBe(200);
    expect(sent()[0]).toBe(`${BACKEND}/artikelbeheer?artnr=100%25.A%20B`);
    expect(sent()[1].body).toBe(body);
  });

  it.each(["100%.A B", "100%.A+B"])("keeps SKU %s intact after Next.js reserializes the query", async (artnr) => {
    const encoded = encodeURIComponent(artnr);
    const query = new URLSearchParams(`artnr=${encoded}`).toString();
    fetchMock.mockImplementation(async (url: string) => {
      const upstreamSku = decodeURIComponent(new URL(url).search.slice("?artnr=".length));
      return upstreamSku === artnr ? upstreamJson({ artnr }) : upstreamJson({}, 404);
    });

    const res = await PUT(request(`/artikelbeheer?${query}`, {
      method: "PUT",
      body: '{"revision":"abc","velden":{}}',
      headers: { cookie: "luna.auth.token=abc", "content-type": "application/json" },
    }));

    expect(res.status).toBe(200);
    expect(sent()[0]).toBe(`${BACKEND}/artikelbeheer?artnr=${encoded}`);
  });

  it("forwards inventaris with an encoded scan and session token", async () => {
    const res = await GET(request("/inventaris/artikel?scan=100%25%2B", { headers: { cookie: "luna.auth.token=abc" } }));
    expect(res.status).toBe(200);
    expect(sent()[0]).toBe(`${BACKEND}/inventaris/artikel?scan=100%25%2B`);
    expect(sent()[1].headers["X-Auth-Token"]).toBe("abc");
  });

  it("forwards supplier price-list preview JSON and the session token", async () => {
    const body = JSON.stringify({ levnr: 272, voorzetsel: "ABC.", csv: "10;café;0;;;;;;;;\r\n" });
    const res = await POST(request("/leveranciersprijslijst/preview", {
      method: "POST",
      body,
      headers: { cookie: "luna.auth.token=abc", "content-type": "application/json" },
    }));
    expect(res.status).toBe(200);
    const [url, init] = sent();
    expect(url).toBe(`${BACKEND}/leveranciersprijslijst/preview`);
    expect(init.body).toBe(body);
    expect(init.headers["X-Auth-Token"]).toBe("abc");
  });

  it.each([
    ["POST", POST],
    ["PUT", PUT],
    ["DELETE", DELETE],
  ] as const)("forwards %s with its body and content type", async (method, handler) => {
    await handler(
      request("/bon/1", {
        method,
        body: '{"a":1}',
        headers: { cookie: "luna.auth.token=abc", "content-type": "application/json" },
      }),
    );
    const [, init] = sent();
    expect(init.method).toBe(method);
    expect(init.body).toBe('{"a":1}');
    expect(init.headers["content-type"]).toBe("application/json");
    expect(init.headers["X-Auth-Token"]).toBe("abc");
  });

  it("does not forward the browser's cookies or a client-supplied X-Auth-Token", async () => {
    await GET(
      request("/klant", {
        headers: { cookie: "luna.auth.token=abc; other=secret", "x-auth-token": "forged" },
      }),
    );
    const headers = sent()[1].headers;
    expect(headers["X-Auth-Token"]).toBe("abc");
    expect(headers).not.toHaveProperty("cookie");
    expect(headers).not.toHaveProperty("x-auth-token");
  });

  it.each(["/klant", "/dev-users", "/gebruiker", "/npp/planning", "/npp/reservaties?mode=direct", "/leveranciersprijslijst/config"])(
    "answers 401 to %s without a session cookie and never calls the backend",
    async (path) => {
      const res = await GET(request(path));
      expect(res.status).toBe(401);
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it("forwards /dev-users outside production", async () => {
    const res = await GET(request("/dev-users", { headers: { cookie: "luna.auth.token=abc" } }));
    expect(res.status).toBe(200);
    expect(sent()[0]).toBe(`${BACKEND}/dev-users`);
  });

  it("forwards an authenticated GET of the gebruikerslijst in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    fetchMock.mockResolvedValue(upstreamJson({ items: [] }));
    const res = await GET(request("/gebruiker", { headers: { cookie: "luna.auth.token=abc" } }));
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ items: [] });
    expect(sent()[0]).toBe(`${BACKEND}/gebruiker`);
    expect(sent()[1]).toMatchObject({ method: "GET", headers: { "X-Auth-Token": "abc" } });
  });

  it.each([["POST", POST], ["PUT", PUT], ["DELETE", DELETE]] as const)(
    "blocks %s to the read-only gebruikerslijst",
    async (method, handler) => {
      const res = await handler(request("/gebruiker", { method, headers: { cookie: "luna.auth.token=abc" } }));
      expect(res.status).toBe(405);
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it.each(["/dev-users", "/dev-users/x"])("does not proxy %s in production, even with a session", async (path) => {
    vi.stubEnv("NODE_ENV", "production");
    const res = await GET(request(path, { headers: { cookie: "luna.auth.token=abc" } }));
    expect(res.status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("passes backend error statuses and bodies through", async () => {
    fetchMock.mockResolvedValue(upstreamJson({ error: { message: "Niet gevonden" } }, 404));
    const res = await GET(request("/klant/9", { headers: { cookie: "luna.auth.token=abc" } }));
    expect(res.status).toBe(404);
    await expect(res.json()).resolves.toEqual({ error: { message: "Niet gevonden" } });
    expect(res.headers.getSetCookie()).toEqual([]);
  });

  it("clears both session cookies when the backend answers 401 to a cookie token", async () => {
    fetchMock.mockResolvedValue(upstreamJson({ error: { message: "Ongeldige of verlopen sessie" } }, 401));
    const res = await GET(request("/klant", { headers: { cookie: "luna.auth.token=stale" } }));
    expect(res.status).toBe(401);
    const cookies = res.headers.getSetCookie().join("\n");
    expect(cookies).toContain("luna.auth.token=;");
    expect(cookies).toContain("luna.auth.user=;");
  });

  it.each([
    "/..%2fadmin",
    "/a%2f..%2fb",
    "/a%2F%2E%2E%2Fb",
    "/%zz",
    "/..;/oemanager",
    "/..;/oemanager/applications",
    "/a/..;/b",
    "/klant/..;/..;/manager",
    "/klant;jsessionid=x",
    "/klant/1%3b",
    "/klant/a%2fb",
    "/klant/a%5cb",
    "/klant/a%00b",
    "//login",
    "//klant",
    "/klant//1",
    "/klant/",
    "/unknown",
    "/Klant",
    "/rest/x",
  ])(
    "rejects unsafe path %s",
    async (path) => {
      const res = await GET(request(path, { headers: { cookie: "luna.auth.token=abc" } }));
      expect(res.status).toBe(404);
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it.each(["/login", "/logout", "/login/", "/login;x", "/LOGIN", "/logout;x"])(
    "does not proxy %s (dedicated server actions)",
    async (path) => {
      const res = await POST(request(path, { method: "POST", body: "{}", headers: { cookie: "luna.auth.token=abc" } }));
      expect(res.status).toBe(404);
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it("rejects state-changing requests from another origin", async () => {
    const res = await POST(
      request("/bon", {
        method: "POST",
        body: "{}",
        headers: { origin: "https://evil.example", cookie: "luna.auth.token=abc" },
      }),
    );
    expect(res.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("accepts state-changing requests from the same origin", async () => {
    const res = await POST(
      request("/bon", {
        method: "POST",
        body: "{}",
        headers: { origin: "http://localhost:3000", cookie: "luna.auth.token=abc" },
      }),
    );
    expect(res.status).toBe(200);
  });
});
