import { afterEach, expect, it, vi } from "vitest";
import { getDocumentPdf, getDocumentPreview, getDocumentWerklijst } from "../documenten";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("uses bodyless GET for worklist paging, preview, PDF and reprint", async () => {
  vi.stubEnv("API_BASE_URL", "");
  const fetchMock = vi.fn(async () => new Response("{}"));
  vi.stubGlobal("fetch", fetchMock);
  const sleutel = { soort: "offerte", nummer: 91, versie: 3 } as const;
  const options = { merk: "nomaled", taal: "fr", prijs: "zonder", prijsBasis: "" };
  await getDocumentWerklijst("offerte", sleutel);
  await getDocumentPreview(sleutel, options);
  await getDocumentPdf(sleutel, options, false);
  await getDocumentPdf(sleutel, options, true);
  expect(fetchMock.mock.calls).toEqual([
    [expect.stringMatching(/\/documenten\/werklijst\?soort=offerte&naNummer=91&naVersie=3$/), expect.objectContaining({ method: "GET", cache: "no-store" })],
    ...["preview", "pdf", "herdruk"].map((action) => [
      expect.stringContaining(`/documenten/offerte/91/${action}?versie=3&merk=nomaled&taal=fr&prijs=zonder`),
      expect.objectContaining({ method: "GET", cache: "no-store" }),
    ]),
  ]);
});
