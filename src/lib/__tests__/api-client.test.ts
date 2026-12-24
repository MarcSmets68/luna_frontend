import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ApiError,
  afhalenPakbon,
  annuleerBon,
  createBon,
  answerKwaliteitscontroleItem,
  bonHerstelNaarDiagnose,
  createBonLedLijn,
  createOfferte,
  createOfflijn,
  deleteOfflijn,
  getArtikelBeschikbaarheid,
  getArtikelScan,
  getArtikelen,
  getBonnen,
  getBoxOverzicht,
  getKwaliteitscontroleQueue,
  getKwaliteitscontroleSession,
  getLakproductieItems,
  getNppReservatieDetail,
  getNppReservatieQueue,
  getPakbonnen,
  getPlanningQueue,
  logout,
  postStockBeweging,
  rejectKwaliteitscontrole,
  reorderOfflijn,
  reserveerBonLijn,
  searchDashboardAi,
  startKwaliteitscontroleSession,
  updateOfferte,
  updateOfflijn,
} from "../api-client";

// Server-side calls read the token from the httpOnly cookie; these tests set
// it through the mocked cookie store instead of passing a token argument.
const auth = vi.hoisted(() => ({ token: undefined as string | undefined }));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: () => (auth.token ? { name: "luna.auth.token", value: auth.token } : undefined),
  }),
}));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
  unstable_rethrow: () => {},
}));

beforeEach(() => {
  auth.token = undefined;
});

// apiGet must parse the same {"error":{"message":...}} envelope as
// apiPost/apiPut/apiDelete instead of throwing a generic status message -
// GET calls were the one verb missing this until this fix.
describe("apiGet error handling", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("surfaces the backend's error.message on a non-ok GET response", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 400,
      json: async () => ({ error: { message: "Ontbrekende parameter 'scan'" } }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(getLakproductieItems()).rejects.toThrow("Ontbrekende parameter 'scan'");
  });

  it("falls back to a generic status message when there is no error envelope", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
      json: async () => {
        throw new Error("not json");
      },
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(getLakproductieItems()).rejects.toThrow(/failed with status 500/);
  });
});

// logout() must send the session token via the "X-Auth-Token" header, NOT
// "Authorization: Bearer <token>" - PASOE/Tomcat intercepts the standard
// Authorization header before it reaches the WebHandler layer (see
// docs/architecture/login-auth-ontwerp.md Sec 1.4 deviation note).
describe("logout", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("sends the token via the X-Auth-Token header, not Authorization", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ message: "Uitgelogd" }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await logout("tok-1");

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const headers = init.headers as Record<string, string>;
    expect(headers["X-Auth-Token"]).toBe("tok-1");
    expect(headers.Authorization).toBeUndefined();
  });
});

describe("searchDashboardAi", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("posts the prompt to /ai-search and returns the parsed response", async () => {
    const response = {
      queryText: "open offertes CONE LIGHTING",
      resultType: "results",
      entity: "offerte",
      intent: {
        entity: "offerte",
        filters: [{ field: "naam", operator: "contains", value: "CONE LIGHTING" }],
        aggregation: null,
        confidence: 0.9,
      },
      items: [{ offnr: 2167769, naam: "CONE LIGHTING BV" }],
      page: 1,
      pageSize: 25,
      hasMore: false,
      summary: "1 offerte gevonden.",
      clarificationQuestion: null,
    };
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => response,
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await searchDashboardAi("open offertes CONE LIGHTING");

    expect(result).toEqual(response);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/ai-search");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body as string)).toEqual({ prompt: "open offertes CONE LIGHTING" });
  });

  it("surfaces the backend's error.message instead of throwing a generic status error", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 502,
      json: async () => ({ error: { message: "AI-zoekdienst is tijdelijk niet beschikbaar" } }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(searchDashboardAi("iets")).rejects.toThrow(
      "AI-zoekdienst is tijdelijk niet beschikbaar"
    );
  });
});

describe("reserveerBonLijn", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("posts the delta and returns the full updated bonlijn", async () => {
    const updatedLijn = { bonnr: 100, lijnnr: 1, gereserv: 5, effectiefGereserv: 5, swEffectief: true };
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => updatedLijn });
    vi.stubGlobal("fetch", fetchMock);

    const result = await reserveerBonLijn(100, 1, 3);

    expect(result).toEqual(updatedLijn);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/bon/100/lijn/1/reservering");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body as string)).toEqual({ delta: 3 });
  });

  it("surfaces the backend's exact error message on a 400", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 400,
      json: async () => ({ error: { message: "Delta buiten toegelaten bereik." } }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(reserveerBonLijn(100, 1, 999)).rejects.toThrow(
      "Delta buiten toegelaten bereik."
    );
  });
});

describe("createBonLedLijn", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("surfaces the backend's 400 when siktaKleurKodes[1] is missing", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 400,
      json: async () => ({ error: { message: "siktaKleurKodes[1] is verplicht." } }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      createBonLedLijn(100, {
        groepnr: 1,
        ledLijn: 1,
        docLijnnr: 1,
        soort: "LED",
        kode: "K1",
        artnr: "ART-1",
        aantal: 1,
        lengte: 1000,
        lMaat: 0,
        rMaat: 0,
        switch1: "",
        switch2: "",
        reflector: "",
        prijs: 0,
        montagePrijs: 0,
        circuit: "",
        comp: "",
        sturing: "",
        opm: "",
        siktaKleurKodes: ["", "", "", "", ""],
      })
    ).rejects.toThrow("siktaKleurKodes[1] is verplicht.");
  });
});

describe("bonHerstelNaarDiagnose", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("posts without a body and returns the updated herstel record", async () => {
    const updated = { bonnr: 100, stempel: "DIAGNOSE" };
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => updated });
    vi.stubGlobal("fetch", fetchMock);

    const result = await bonHerstelNaarDiagnose(100);

    expect(result).toEqual(updated);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/bon/100/herstel/diagnose");
    expect(init.method).toBe("POST");
  });

  it("surfaces a 409 when bon.type is not HERSTELLING", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 409,
      json: async () => ({ error: { message: "Bon is geen HERSTELLING." } }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(bonHerstelNaarDiagnose(100)).rejects.toThrow("Bon is geen HERSTELLING.");
  });
});

describe("afhalenPakbon", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("posts the afgehaaldId and returns the full updated pakbon", async () => {
    const updated = { paknr: 500, afgehaald: true, afgehaaldId: "ID-1" };
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => updated });
    vi.stubGlobal("fetch", fetchMock);

    const result = await afhalenPakbon(500, "ID-1");

    expect(result).toEqual(updated);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/pakbon/500/afhalen");
    expect(JSON.parse(init.body as string)).toEqual({ afgehaaldId: "ID-1" });
  });
});

describe("getPakbonnen", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("builds the query string from every supported filter", async () => {
    const response = { items: [], page: 1, pageSize: 25, hasMore: false };
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => response });
    vi.stubGlobal("fetch", fetchMock);

    await getPakbonnen({ klnr: 14644, stempel: "OPEN", paknr: "5", naam: "CONE", projectnr: 1 });

    const [url] = fetchMock.mock.calls[0] as [string];
    expect(url).toContain("/pakbon?");
    expect(url).toContain("klnr=14644");
    expect(url).toContain("stempel=OPEN");
    expect(url).toContain("paknr=5");
    expect(url).toContain("naam=CONE");
    expect(url).toContain("projectnr=1");
  });

  it.each([
    ["Lichttechniek Waasland Bvba", "Lichttechniek%20Waasland%20Bvba"],
    ["Licht + Techniek", "Licht%20%2B%20Techniek"],
  ])("percent-encodes spaces and literal pluses in the customer filter (%s)", async (naam, encodedNaam) => {
    const backend = "http://pasoe.test/web";
    vi.stubEnv("API_BASE_URL", backend);
    try {
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ items: [], page: 1, pageSize: 25, hasMore: false }),
      });
      vi.stubGlobal("fetch", fetchMock);

      await getPakbonnen({ naam });

      expect(fetchMock).toHaveBeenCalledWith(
        `${backend}/pakbon?naam=${encodedNaam}&page=1&pageSize=25`,
        expect.objectContaining({ method: "GET" }),
      );
    } finally {
      vi.unstubAllEnvs();
    }
  });
});

describe("getBonnen", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("percent-encodes spaces in the direct Orders customer filter", async () => {
    const backend = "http://pasoe.test/web";
    vi.stubEnv("API_BASE_URL", backend);
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ items: [], page: 1, pageSize: 25, hasMore: false }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await getBonnen({ naam: "Lichttechniek Waasland Bvba" });

    expect(fetchMock).toHaveBeenCalledWith(
      `${backend}/bon?naam=Lichttechniek%20Waasland%20Bvba&page=1&pageSize=25`,
      expect.objectContaining({ method: "GET" }),
    );
  });
});

describe("offerte create/update", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("createOfferte posts to /offerte without an offnr/versie key", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 201,
      json: async () => ({ offnr: 123, versie: 1, klnr: 14644 }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await createOfferte({ klnr: 14644, naam: "Test" });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/offerte");
    expect(init.method).toBe("POST");
    const body = JSON.parse(init.body as string);
    expect(body).not.toHaveProperty("offnr");
    expect(body).not.toHaveProperty("versie");
    expect(body.klnr).toBe(14644);
  });

  it("updateOfferte puts to /offerte/{offnr}/{versie}", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ offnr: 123, versie: 1 }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await updateOfferte(123, 1, { naam: "Nieuwe naam" });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/offerte/123/1");
    expect(init.method).toBe("PUT");
  });
});

describe("getBoxOverzicht", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("GETs /npp/boxoverzicht with the scan value URL-encoded", async () => {
    const result = {
      bonnr: 12345,
      groepnr: 1,
      klant: "CONE LIGHTING BV",
      opmerking: "niets",
      empty: false,
      articles: [{ artnr: "ART-1", omschrijving: "Profiel", aantal: 3, barcode: "590123" }],
    };
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => result });
    vi.stubGlobal("fetch", fetchMock);

    const data = await getBoxOverzicht("B12345-1");

    expect(data).toEqual(result);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/npp/boxoverzicht?scan=");
    expect(url).toContain(encodeURIComponent("B12345-1"));
    expect(init.method).toBe("GET");
  });

  it("surfaces the backend's message for an unknown boxlabel", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 400,
      json: async () => ({ error: { message: "Onbekend boxlabel" } }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(getBoxOverzicht("garbage")).rejects.toThrow("Onbekend boxlabel");
  });
});

describe("getPlanningQueue", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("GETs /npp/planning without auth headers and returns the body", async () => {
    const result = { items: [] };
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => result });
    vi.stubGlobal("fetch", fetchMock);

    const data = await getPlanningQueue();

    expect(data).toEqual(result);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/npp/planning");
    expect(init.method).toBe("GET");
    expect(init.headers).not.toHaveProperty("X-Auth-Token");
  });

  it("surfaces the error envelope message", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
      json: async () => ({ error: { message: "Boem" } }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(getPlanningQueue()).rejects.toThrow("Boem");
  });
});

describe("getNppReservatieQueue / getNppReservatieDetail", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function stubOk(body: unknown) {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => body });
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  }

  it("GETs the queue with the given mode", async () => {
    const fetchMock = stubOk({ mode: "productie", dringendDagen: 3, items: [] });
    await getNppReservatieQueue("productie");
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/npp/reservaties?mode=productie");
    expect(init.method).toBe("GET");
  });

  it("GETs the queue with mode=direct", async () => {
    const fetchMock = stubOk({ mode: "direct", dringendDagen: 3, items: [] });
    await getNppReservatieQueue("direct");
    expect((fetchMock.mock.calls[0] as [string])[0]).toContain("/npp/reservaties?mode=direct");
  });

  it("appends groepnr to the detail URL when non-zero", async () => {
    const fetchMock = stubOk({ bonnr: 5, groepnr: 2, nBedrag: 0, items: [] });
    await getNppReservatieDetail(5, 2);
    expect((fetchMock.mock.calls[0] as [string])[0]).toMatch(/\/npp\/reservaties\/5\?groepnr=2$/);
  });

  it("omits groepnr when undefined or 0", async () => {
    const fetchMock = stubOk({ bonnr: 5, groepnr: 0, nBedrag: 0, items: [] });
    await getNppReservatieDetail(5);
    await getNppReservatieDetail(5, 0);
    for (const call of fetchMock.mock.calls as [string][]) {
      expect(call[0]).toMatch(/\/npp\/reservaties\/5$/);
    }
  });

  it("surfaces the backend's message on a 404 detail", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 404,
        json: async () => ({ error: { message: "Bon niet gevonden" } }),
      })
    );
    await expect(getNppReservatieDetail(999)).rejects.toThrow("Bon niet gevonden");
  });
});

describe("getArtikelScan", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("GETs /npp/artikelscan with the scan value URL-encoded", async () => {
    const result = {
      status: "resolved",
      scan: "590123",
      article: {
        artnr: "ART-1",
        nummer: 1,
        xref: "XREF-1",
        omschrijving: "Profiel",
        barcode: "590123",
        pickingkode: "P1",
        pickingkleur: "Rood",
      },
      empty: false,
    };
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => result });
    vi.stubGlobal("fetch", fetchMock);

    const data = await getArtikelScan("590123");

    expect(data).toEqual(result);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/npp/artikelscan?scan=");
    expect(url).toContain(encodeURIComponent("590123"));
    expect(url).not.toContain("expectedArtnr");
    expect(init.method).toBe("GET");
  });

  it("includes expectedArtnr in the query string when passed", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ status: "resolved", scan: "1-2", article: null, empty: false }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await getArtikelScan("1-2", "ART-1");

    const [url] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain(`expectedArtnr=${encodeURIComponent("ART-1")}`);
  });

  it("surfaces the backend's message on a malformed scan", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 400,
      json: async () => ({ error: { message: "Ontbrekende parameter 'scan'" } }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(getArtikelScan("")).rejects.toThrow("Ontbrekende parameter 'scan'");
  });
});

// postStockBeweging() must send the session token via the "X-Auth-Token"
// header, NOT "Authorization: Bearer <token>" - same PASOE/Tomcat
// deviation as logout() (docs/architecture/login-auth-ontwerp.md Sec 1.4).
describe("postStockBeweging", () => {
  beforeEach(() => {
    auth.token = "tok-1";
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("POSTs to /npp/stockbeweging with the payload and the cookie token as X-Auth-Token header", async () => {
    const result = {
      artikel: { artnr: "ART-1", voorraad: 42, magazijn: "M1" },
      artlog: {
        artnr: "ART-1",
        lijnnr: 1,
        datum: "2026-01-01",
        uur: "10:00",
        beweging: "correctie_plus",
        aantal: 5,
        stock: 42,
        opm: "Correctie na telling",
        id: "1",
      },
    };
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => result });
    vi.stubGlobal("fetch", fetchMock);

    const data = await postStockBeweging(
      { artnr: "ART-1", movementType: "correctie_plus", aantal: 5, opm: "Correctie na telling" }
    );

    expect(data).toEqual(result);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/npp/stockbeweging");
    expect(init.method).toBe("POST");
    const headers = init.headers as Record<string, string>;
    expect(headers["X-Auth-Token"]).toBe("tok-1");
    expect(headers.Authorization).toBeUndefined();
    expect(JSON.parse(init.body as string)).toEqual({
      artnr: "ART-1",
      movementType: "correctie_plus",
      aantal: 5,
      opm: "Correctie na telling",
    });
  });

  it("surfaces the backend's 409 message on insufficient stock", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 409,
      json: async () => ({
        error: { message: "Onvoldoende voorraad voor deze boeking (huidige voorraad: 3)" },
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      postStockBeweging(
        { artnr: "ART-1", movementType: "correctie_min", aantal: 10, opm: "Correctie na telling" }
      )
    ).rejects.toThrow("Onvoldoende voorraad voor deze boeking (huidige voorraad: 3)");
  });

  it("surfaces the backend's 404 message for an unknown artikel", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 404,
      json: async () => ({ error: { message: "Artikel ART-X not found" } }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      postStockBeweging(
        { artnr: "ART-X", movementType: "ontvangst", aantal: 1, opm: "Ontvangst levering" }
      )
    ).rejects.toThrow("Artikel ART-X not found");
  });

  it("redirects to the session-expired route on a backend 401 (expired session)", async () => {
    auth.token = "tok-expired";
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({ error: { message: "Ongeldige of verlopen sessie" } }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      postStockBeweging({ artnr: "ART-1", movementType: "transfer_intern", nieuwMagazijn: "M2" })
    ).rejects.toThrow("NEXT_REDIRECT:/api/auth/session-expired");
  });
});

// NPP "Kwaliteitscontrole" tile - all calls require the X-Auth-Token
// header (same PASOE/Tomcat deviation as logout()/postStockBeweging()).
describe("getKwaliteitscontroleQueue", () => {
  beforeEach(() => {
    auth.token = "tok-1";
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("GETs the queue with the X-Auth-Token header", async () => {
    const items = [
      {
        bonnr: 1001,
        groepnr: 1,
        lijnnr: 10,
        klant: "Jansen",
        profielgroep: "PG1",
        montageDatum: "2026-02-01",
        hasInProgressSession: false,
        inProgressByOther: false,
      },
    ];
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ items }) });
    vi.stubGlobal("fetch", fetchMock);

    const data = await getKwaliteitscontroleQueue();

    expect(data).toEqual({ items });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/npp/kwaliteitscontrole/queue");
    expect(init.method).toBe("GET");
    const headers = init.headers as Record<string, string>;
    expect(headers["X-Auth-Token"]).toBe("tok-1");
    expect(headers.Authorization).toBeUndefined();
  });

  it("redirects to the session-expired route on a backend 401 (expired session)", async () => {
    auth.token = "tok-expired";
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({ error: { message: "Ongeldige of verlopen sessie" } }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(getKwaliteitscontroleQueue()).rejects.toThrow(
      "NEXT_REDIRECT:/api/auth/session-expired"
    );
  });
});

describe("startKwaliteitscontroleSession", () => {
  beforeEach(() => {
    auth.token = "tok-1";
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("POSTs an empty body to .../session with the X-Auth-Token header", async () => {
    const session = {
      bonnr: 1001,
      groepnr: 1,
      volgnr: 1,
      datum: "2026-02-01",
      resumed: false,
      items: [{ lijnnr: 10, omschr: "Kleur controle", swInfo: false, controle: "Te controleren", info: "" }],
    };
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => session });
    vi.stubGlobal("fetch", fetchMock);

    const data = await startKwaliteitscontroleSession(1001, 1);

    expect(data).toEqual(session);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/npp/kwaliteitscontrole/1001/1/session");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body as string)).toEqual({});
    const headers = init.headers as Record<string, string>;
    expect(headers["X-Auth-Token"]).toBe("tok-1");
  });

  it("surfaces the backend's 403 self-QC guard message", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 403,
      json: async () => ({ error: { message: "Je kan je eigen werk niet controleren" } }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(startKwaliteitscontroleSession(1001, 1)).rejects.toThrow(
      "Je kan je eigen werk niet controleren"
    );
  });

  it("surfaces the backend's 409 in-progress-by-other message", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 409,
      json: async () => ({ error: { message: "Al in bewerking door PIET" } }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(startKwaliteitscontroleSession(1001, 1)).rejects.toThrow(
      "Al in bewerking door PIET"
    );
  });

  it("surfaces the backend's 404 not-eligible message", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 404,
      json: async () => ({ error: { message: "Bon/groep niet gevonden of niet gereed voor QC" } }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(startKwaliteitscontroleSession(1001, 1)).rejects.toThrow(
      "Bon/groep niet gevonden of niet gereed voor QC"
    );
  });
});

describe("getKwaliteitscontroleSession", () => {
  beforeEach(() => {
    auth.token = "tok-1";
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("GETs the open session with the X-Auth-Token header", async () => {
    const session = {
      bonnr: 1001,
      groepnr: 1,
      volgnr: 1,
      datum: "2026-02-01",
      items: [{ lijnnr: 10, omschr: "Kleur controle", swInfo: false, controle: "Te controleren", info: "" }],
    };
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => session });
    vi.stubGlobal("fetch", fetchMock);

    const data = await getKwaliteitscontroleSession(1001, 1);

    expect(data).toEqual(session);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/npp/kwaliteitscontrole/1001/1/session");
    expect(init.method).toBe("GET");
    const headers = init.headers as Record<string, string>;
    expect(headers["X-Auth-Token"]).toBe("tok-1");
  });

  it("surfaces the backend's 404 message when there is no open session", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 404,
      json: async () => ({ error: { message: "Geen open sessie" } }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(getKwaliteitscontroleSession(1001, 1)).rejects.toThrow(
      "Geen open sessie"
    );
  });
});

describe("answerKwaliteitscontroleItem", () => {
  beforeEach(() => {
    auth.token = "tok-1";
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("PUTs the answer with the X-Auth-Token header", async () => {
    const result = {
      item: { lijnnr: 10, omschr: "Kleur controle", swInfo: false, controle: "OK", info: "" },
      sessionComplete: false,
    };
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => result });
    vi.stubGlobal("fetch", fetchMock);

    const data = await answerKwaliteitscontroleItem(1001, 1, 1, 10, { controle: "OK" });

    expect(data).toEqual(result);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/npp/kwaliteitscontrole/1001/1/1/items/10");
    expect(init.method).toBe("PUT");
    expect(JSON.parse(init.body as string)).toEqual({ controle: "OK" });
    const headers = init.headers as Record<string, string>;
    expect(headers["X-Auth-Token"]).toBe("tok-1");
  });

  it("surfaces the backend's 400 message when info is missing for a swInfo item", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 400,
      json: async () => ({ error: { message: "Info is verplicht voor deze controle" } }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      answerKwaliteitscontroleItem(1001, 1, 1, 10, { controle: "OK" })
    ).rejects.toThrow("Info is verplicht voor deze controle");
  });

  it("surfaces the backend's 409 stale-session message", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 409,
      json: async () => ({ error: { message: "Sessie is niet meer geldig" } }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      answerKwaliteitscontroleItem(1001, 1, 1, 10, { controle: "Fout", info: "Kras" })
    ).rejects.toThrow("Sessie is niet meer geldig");
  });
});

describe("rejectKwaliteitscontrole", () => {
  beforeEach(() => {
    auth.token = "tok-1";
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("POSTs the opmerking with the X-Auth-Token header", async () => {
    const result = { outcome: "rejected", bonnr: 1001, groepnr: 1, volgnr: 1 };
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => result });
    vi.stubGlobal("fetch", fetchMock);

    const data = await rejectKwaliteitscontrole(
      1001,
      1,
      1,
      { opmerking: "Verkeerde kleur" }
    );

    expect(data).toEqual(result);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/npp/kwaliteitscontrole/1001/1/1/afkeur");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body as string)).toEqual({ opmerking: "Verkeerde kleur" });
    const headers = init.headers as Record<string, string>;
    expect(headers["X-Auth-Token"]).toBe("tok-1");
  });

  it("surfaces the backend's 400 message for a blank opmerking", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 400,
      json: async () => ({ error: { message: "Opmerking is verplicht" } }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      rejectKwaliteitscontrole(1001, 1, 1, { opmerking: "" })
    ).rejects.toThrow("Opmerking is verplicht");
  });

  it("surfaces the backend's 409 stale-session message", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 409,
      json: async () => ({ error: { message: "Sessie is niet meer geldig" } }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      rejectKwaliteitscontrole(1001, 1, 1, { opmerking: "Fout" })
    ).rejects.toThrow("Sessie is niet meer geldig");
  });
});

describe("offlijn CRUD", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("createOfflijn posts to the nested lijn endpoint without a lijnnr key", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 201,
      json: async () => ({ offnr: 123, versie: 1, lijnnr: 10 }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await createOfflijn(123, 1, { artnr: "ABC" });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/offerte/123/1/lijn");
    expect(init.method).toBe("POST");
    const body = JSON.parse(init.body as string);
    expect(body).not.toHaveProperty("lijnnr");
  });

  it("updateOfflijn puts to the nested lijn endpoint", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ offnr: 123, versie: 1, lijnnr: 10 }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await updateOfflijn(123, 1, 10, { aantal: 5 });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/offerte/123/1/lijn/10");
    expect(init.method).toBe("PUT");
  });

  it("deleteOfflijn deletes the nested lijn endpoint", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ status: "deleted", offnr: 123, versie: 1, lijnnr: 10 }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await deleteOfflijn(123, 1, 10);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/offerte/123/1/lijn/10");
    expect(init.method).toBe("DELETE");
    expect(result.status).toBe("deleted");
  });

  it("reorderOfflijn posts a direction and unwraps the full items list", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ items: [{ offnr: 123, versie: 1, lijnnr: 10 }] }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await reorderOfflijn(123, 1, 20, "up");

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/offerte/123/1/lijn/20/reorder");
    expect(JSON.parse(init.body as string)).toEqual({ direction: "up" });
    expect(result).toEqual([{ offnr: 123, versie: 1, lijnnr: 10 }]);
  });
});

describe("getArtikelen artnr/omschrijving filters", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("gets buildability via query mode for article numbers containing reserved URL characters", async () => {
    const response = { artnr: "100%.A B+", isSamengesteld: false, bouwbareEenheden: null, componenten: [] };
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => response });
    vi.stubGlobal("fetch", fetchMock);

    await expect(getArtikelBeschikbaarheid(response.artnr)).resolves.toEqual(response);
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toMatch(/\/artikel\?mode=beschikbaarheid&artnr=100%25\.A%20B%2B$/);
    expect(init.method).toBe("GET");
  });

  it("encodes spaces and % as %20/%25 (never '+') and skips blank filters", async () => {
    const response = { items: [], page: 1, pageSize: 10, hasMore: false };
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => response });
    vi.stubGlobal("fetch", fetchMock);

    await getArtikelen(1, 10, { geblokkeerd: false, artnr: " 100%.A B ", omschrijving: "   " });

    const [url] = fetchMock.mock.calls[0] as [string];
    expect(url).toContain("geblokkeerd=false");
    expect(url).toContain("&artnr=100%25.A%20B");
    expect(url).not.toContain("+");
    expect(url).not.toContain("omschrijving");
  });

  it("appends a trimmed omschrijving filter", async () => {
    const response = { items: [], page: 1, pageSize: 10, hasMore: false };
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => response });
    vi.stubGlobal("fetch", fetchMock);

    await getArtikelen(1, 10, { omschrijving: " led strip " });

    const [url] = fetchMock.mock.calls[0] as [string];
    expect(url).toContain("&omschrijving=led%20strip");
  });
});

describe("annuleerBon / ApiError", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("POSTs to /bon/{bonnr}/annuleer with an empty body and returns the JSON", async () => {
    const bon = { bonnr: 1234567, stempel: "O" };
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => bon });
    vi.stubGlobal("fetch", fetchMock);

    await expect(annuleerBon(1234567)).resolves.toEqual(bon);

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toMatch(/\/bon\/1234567\/annuleer$/);
    expect(init.method).toBe("POST");
    expect(init.body).toBe("{}");
  });

  it("throws an ApiError with status 409 and the backend message", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 409,
        json: async () => ({ error: { message: "Stempel moet V of B zijn" } }),
      })
    );
    const err = await annuleerBon(1).catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toBeInstanceOf(Error);
    expect(err.status).toBe(409);
    expect(err.backendMessage).toBe("Stempel moet V of B zijn");
    expect(err.message).toBe("Stempel moet V of B zijn");
  });

  it("throws an ApiError with status 404", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 404,
        json: async () => ({ error: { message: "Bon niet gevonden" } }),
      })
    );
    const err = await annuleerBon(1).catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(404);
  });

  it("falls back to a generic message when the error body is not JSON", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 500,
        json: async () => {
          throw new Error("not json");
        },
      })
    );
    const err = await annuleerBon(1).catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(500);
    expect(err.backendMessage).toBeUndefined();
    expect(err.message).toMatch(/failed with status 500/);
  });

  it("keeps other apiPost callers backward compatible (instanceof Error, same message)", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 400,
        json: async () => ({ error: { message: "Ongeldige bon" } }),
      })
    );
    const err = await createBon({ klnr: 1 }).catch((e) => e);
    expect(err).toBeInstanceOf(Error);
    expect(err.message).toBe("Ongeldige bon");
  });
});

describe("API_BASE_URL resolution", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("falls back to localhost outside production", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("API_BASE_URL", "");
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ items: [] }), { status: 200 }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await getLakproductieItems();

    expect(String(fetchMock.mock.calls[0][0])).toBe(
      "http://localhost:8080/web/lakproduktie",
    );
  });

  it("throws a clear error in production when the variable is missing", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("API_BASE_URL", "");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(getLakproductieItems()).rejects.toThrow(/API_BASE_URL/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("uses the configured URL in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("API_BASE_URL", "https://api.example.test/web");
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ items: [] }), { status: 200 }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await getLakproductieItems();

    expect(String(fetchMock.mock.calls[0][0])).toBe(
      "https://api.example.test/web/lakproduktie",
    );
  });
});

describe("path segments", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("sends the same URLs for numeric path parameters", async () => {
    const fetchMock = vi.fn().mockImplementation(async () => new Response(JSON.stringify({}), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    await updateOfflijn(12, 3, 4, {});
    await deleteOfflijn(12, 3, 4);
    const urls = fetchMock.mock.calls.map((c) => String(c[0]));
    expect(urls).toEqual([
      "http://localhost:8080/web/offerte/12/3/lijn/4",
      "http://localhost:8080/web/offerte/12/3/lijn/4",
    ]);
  });
});
