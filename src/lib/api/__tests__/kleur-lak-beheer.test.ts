import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { afwerkingen, laktechnieken, qcControlepunten, technieklever } from "../kleur-lak-beheer";

const base = "http://localhost:8080/web/kleur-lak";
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

const calls = () => fetchMock.mock.calls.map(([url, init]) =>
  [url.slice(base.length), init.method, init.body && JSON.parse(init.body)],
);

describe("P4 composite API contracts", () => {
  it("reads all four collections and keeps composite keys in singly encoded detail queries", async () => {
    await afwerkingen.list();
    await laktechnieken.list();
    await technieklever.list();
    await qcControlepunten.list();
    await afwerkingen.get({ kleursoort: "A/B", kode: "A+ %" });
    await laktechnieken.get({ kode: "A&B", kleurafwerking: "L=K" });
    await technieklever.get({ laktechniek: "K", kleursoort: "RAL", ledType: "Geen", levnr: 42 });
    await qcControlepunten.get({ profielgroep: "A+B C", swComplex: false, lijnnr: 100 });
    expect(calls()).toEqual([
      ["/afwerkingen", "GET", undefined],
      ["/laktechnieken", "GET", undefined],
      ["/technieklever", "GET", undefined],
      ["/qc-controlepunten", "GET", undefined],
      ["/afwerkingen?kleursoort=A%2FB&kode=A%2B%20%25", "GET", undefined],
      ["/laktechnieken?kode=A%26B&kleurafwerking=L%3DK", "GET", undefined],
      ["/technieklever?laktechniek=K&kleursoort=RAL&ledType=Geen&levnr=42", "GET", undefined],
      ["/qc-controlepunten?profielgroep=A%2BB%20C&swComplex=false&lijnnr=100", "GET", undefined],
    ]);
  });

  it("preserves signed prices and uses server-assigned QC line numbers", async () => {
    const supplier = { laktechniek: "K", kleursoort: "RAL", ledType: "Geen", levnr: 42, instelkost: -3.25, vprijs: -2.5 } as const;
    const qc = { profielgroep: "TEST", swComplex: false, lijnnr: 50, omschr: "Test", swInfo: false };
    await technieklever.create(supplier);
    await technieklever.update(supplier, { instelkost: -4 });
    await qcControlepunten.create({ profielgroep: qc.profielgroep, swComplex: qc.swComplex, insertBeforeLijnnr: 100 });
    await qcControlepunten.update(qc, { swInfo: true });
    await qcControlepunten.remove(qc);
    expect(calls()).toEqual([
      ["/technieklever", "POST", supplier],
      ["/technieklever?laktechniek=K&kleursoort=RAL&ledType=Geen&levnr=42", "PUT", { instelkost: -4 }],
      ["/qc-controlepunten", "POST", { profielgroep: "TEST", swComplex: false, insertBeforeLijnnr: 100 }],
      ["/qc-controlepunten?profielgroep=TEST&swComplex=false&lijnnr=50", "PUT", { swInfo: true }],
      ["/qc-controlepunten?profielgroep=TEST&swComplex=false&lijnnr=50", "DELETE", undefined],
    ]);
  });
});
