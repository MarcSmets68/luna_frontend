import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as api from "../herstel";
import { getHerstelAfkeur, updateHerstelPlanning, createHerstelAfkeur } from "../orders";

const base = "http://localhost:8080/web";
const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockReset().mockImplementation(async () => new Response("{}"));
  vi.stubEnv("API_BASE_URL", "");
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("repair API contracts", () => {
  it("uses the read endpoints and encodes all provided queries", async () => {
    await api.getHerstelConfig();
    await api.getHerstelStatussen();
    await api.getHerstelBonnen({ stempel: "ALLES BEHALVE HERSTELD", locatie: "TER PLAATSE", q: "A+B", offset: 0 });
    await api.getHerstelRapporten({ vanDatum: "2027-01-01", klnr: 22, limit: 2 });
    await api.getHerstelRapport(35);
    await api.getHerstelRapportPreview(35);
    expect(fetchMock.mock.calls.map(([url, init]) => [url, init.method])).toEqual([
      [base + "/herstel/config", "GET"], [base + "/herstel/statussen", "GET"],
      [base + "/herstel/bonnen?stempel=ALLES%20BEHALVE%20HERSTELD&locatie=TER%20PLAATSE&q=A%2BB&offset=0", "GET"],
      [base + "/herstel/rapporten?vanDatum=2027-01-01&klnr=22&limit=2", "GET"],
      [base + "/herstel/rapporten/35", "GET"], [base + "/herstel/rapporten/35/preview", "GET"],
    ]);
  });

  it("uses explicit document mutation routes and preserves arbitrary dates only where allowed", async () => {
    await api.createHerstelRapport({ naam: "Test" });
    await api.updateHerstelRapport(35, { naam: "Updated" });
    await api.vrijgevenHerstelRapport(35);
    await api.annulerenHerstelRapport(35);
    await api.sluitenHerstelRapport(35, { datumAfsluiting: "2027-01-04", afsluitOpm: "Afgerond" });
    await api.heropenenHerstelRapport(35);
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await api.deleteHerstelRapport(35);
    await updateHerstelPlanning(42, { herstelDatum: null, herstelLocatieDatum: "2027-02-12" });
    await getHerstelAfkeur(42);
    await createHerstelAfkeur(42, { aantal: 1 });
    expect(fetchMock.mock.calls.map(([url, init]) => [url.slice(base.length), init.method, init.body])).toEqual([
      ["/herstel/rapporten", "POST", '{"naam":"Test"}'],
      ["/herstel/rapporten/35", "PUT", '{"naam":"Updated"}'],
      ["/herstel/rapporten/35/vrijgeven", "POST", "{}"],
      ["/herstel/rapporten/35/annuleren", "POST", "{}"],
      ["/herstel/rapporten/35/sluiten", "POST", '{"datumAfsluiting":"2027-01-04","afsluitOpm":"Afgerond"}'],
      ["/herstel/rapporten/35/heropenen", "POST", "{}"],
      ["/herstel/rapporten/35", "DELETE", undefined],
      ["/bon/42/herstel/planning", "PUT", '{"herstelDatum":null,"herstelLocatieDatum":"2027-02-12"}'],
      ["/bon/42/herstel/afkeur", "GET", undefined],
      ["/bon/42/herstel/afkeur", "POST", '{"aantal":1}'],
    ]);
  });
});
