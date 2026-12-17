import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getPlaatsing, getPlaatsingen } from "../plaatsingen";
import { MOCK_PLAATSINGEN } from "@/features/plaatsingen/data/mock-plaatsingen";

vi.mock("#api-runtime", () => ({
  apiBaseUrl: () => "http://localhost:8080/web",
  readBackendSession: async () => ({ backend: "test", token: "fixture-token" }),
  backendExpectationHeaders: () => ({}),
  handleUnauthorized: () => { throw new Error("session-expired"); },
}));

const fetchMock = vi.fn();
beforeEach(() => { fetchMock.mockReset(); vi.stubGlobal("fetch", fetchMock); });
afterEach(() => vi.unstubAllGlobals());

describe("plaatsingen read-only contract", () => {
  it("forwards all supported filters/pagination with authentication and no cache or writes", async () => {
    const result = { items: MOCK_PLAATSINGEN, page: 3, pageSize: 25, hasMore: true };
    fetchMock.mockResolvedValue(Response.json(result));
    expect(await getPlaatsingen({ page: 3, klnr: 10423, planr: "24", naam: "A & B" })).toEqual(result);
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith("http://localhost:8080/web/plaatsing?page=3&pageSize=25&planr=24&naam=A%20%26%20B&klnr=10423", {
      method: "GET", headers: { Accept: "application/json", "X-Auth-Token": "fixture-token" }, cache: "no-store",
    });
  });

  it("retains textual project codes, unknown dates/price and absent order relations", async () => {
    const record = { ...MOCK_PLAATSINGEN[0], project: "PV-A/07", datum: null, bonnr: null, prijs: null, plaatsingswijze: "--------" };
    fetchMock.mockResolvedValue(Response.json(record));
    expect(await getPlaatsing(record.planr)).toEqual(record);
    expect(fetchMock.mock.calls[0][0]).toBe(`http://localhost:8080/web/plaatsing/${record.planr}`);
  });

  it("returns null only for a detail 404", async () => {
    fetchMock.mockResolvedValue(Response.json({ error: { message: "missing" } }, { status: 404 }));
    expect(await getPlaatsing(999)).toBeNull();
    await expect(getPlaatsingen()).rejects.toMatchObject({ status: 404 });
  });

  it("propagates server/network errors without substituting fixtures", async () => {
    fetchMock.mockResolvedValue(Response.json({ error: { message: "Backend unavailable" } }, { status: 503 }));
    await expect(getPlaatsing(1)).rejects.toMatchObject({ status: 503 });
    await expect(getPlaatsingen()).rejects.toMatchObject({ status: 503 });
    fetchMock.mockRejectedValue(new TypeError("offline"));
    await expect(getPlaatsingen()).rejects.toThrow("offline");
  });

  it("uses central expired-session handling on 401", async () => {
    fetchMock.mockResolvedValue(Response.json({}, { status: 401 }));
    await expect(getPlaatsingen()).rejects.toThrow("session-expired");
  });
});
