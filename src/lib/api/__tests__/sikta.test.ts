import { beforeEach, describe, expect, it, vi } from "vitest";
import { confirmSikta, getSiktaConfiguration, previewSikta } from "../sikta";

const request = vi.hoisted(() => vi.fn());
vi.mock("../http", async (original) => ({ ...(await original<object>()), request }));

const input = { choice: { type: "S50M" }, colors: {}, kleurTbd: false, aantal: 1 };

describe("sikta api", () => {
  beforeEach(() => request.mockReset());

  it("uses the offerte routes", () => {
    const document = { type: "offerte", offnr: 12, versie: 3 } as const;
    previewSikta(document, input);
    confirmSikta(document, input, "abc");
    getSiktaConfiguration(document, 10);
    expect(request.mock.calls).toEqual([
      ["POST", "/offerte/12/3/sikta/preview", { body: input }],
      ["POST", "/offerte/12/3/sikta", { body: { ...input, token: "abc" } }],
      ["GET", "/offerte/12/3/sikta/10"],
    ]);
  });

  it("uses the bon routes", () => {
    previewSikta({ type: "bon", bonnr: 99 }, input);
    expect(request).toHaveBeenCalledWith("POST", "/bon/99/sikta/preview", { body: input });
  });
});
