import { beforeEach, describe, expect, it, vi } from "vitest";
import { request } from "../http";
import { commitPrijslijst, getPrijslijstConfig, getPrijslijstVoorzetsels, previewPrijslijst } from "../leveranciersprijslijst";

vi.mock("../http", () => ({ request: vi.fn() }));

describe("leveranciersprijslijst API", () => {
  beforeEach(() => vi.resetAllMocks());

  it("reads configuration and encodes PASOE lookup filters without plus-as-space", async () => {
    const config = { writesEnabled: false, canCommit: true };
    const page = { items: [], nextAfter: "" };
    vi.mocked(request).mockResolvedValueOnce(config).mockResolvedValueOnce(page).mockResolvedValueOnce(page);
    await expect(getPrijslijstConfig()).resolves.toEqual(config);
    await expect(getPrijslijstVoorzetsels()).resolves.toEqual(page);
    await expect(getPrijslijstVoorzetsels({ levnr: 272, q: "A + B", after: "X%" })).resolves.toEqual(page);
    expect(request).toHaveBeenNthCalledWith(1, "GET", "/leveranciersprijslijst/config");
    expect(request).toHaveBeenNthCalledWith(2, "GET", "/leveranciersprijslijst/voorzetsels");
    expect(request).toHaveBeenNthCalledWith(3, "GET", "/leveranciersprijslijst/voorzetsels?levnr=272&q=A%20%2B%20B&after=X%25");
  });

  it("passes unmodified CSV and row selection and sends the fingerprint only on commit", async () => {
    const input = { levnr: 272, voorzetsel: "ABC.", csv: "1;café;0;;;;;;;;\r\n", regels: [1] };
    await previewPrijslijst(input);
    await commitPrijslijst({ ...input, previewToken: "hash" });
    expect(request).toHaveBeenNthCalledWith(1, "POST", "/leveranciersprijslijst/preview", { body: input });
    expect(request).toHaveBeenNthCalledWith(2, "POST", "/leveranciersprijslijst/commit", {
      body: { ...input, previewToken: "hash" },
    });
  });
});
