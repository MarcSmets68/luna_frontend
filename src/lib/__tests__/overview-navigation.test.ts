import { describe, expect, it } from "vitest";
import { overviewReturnHref, withOverviewContext } from "../overview-navigation";

describe("overview navigation context", () => {
  it("preserves an existing query and accepts only explicitly allowed related details", () => {
    const href = withOverviewContext("/plaatsingen?klnr=42", "/orders/123", "/plaatsingen");
    expect(href).toBe("/plaatsingen?klnr=42&returnTo=%2Forders%2F123");
    const allowed = [/^\/plaatsingen\/[1-9]\d*$/];
    expect(overviewReturnHref("/plaatsingen/17?returnTo=%2Fplaatsingen%3Fklnr%3D42", "/klanten", allowed))
      .toBe("/plaatsingen/17?returnTo=%2Fplaatsingen%3Fklnr%3D42");
    for (const value of ["//evil.invalid/plaatsingen/17", "//[", "/plaatsingen/17/../../api/logout", "/orders/123", "/plaatsingen/not-a-number"]) {
      expect(overviewReturnHref(value, "/klanten", allowed)).toBe("/klanten");
    }
  });
  it("roundtrips filters, page numbers, spaces and special characters", () => {
    const overview = "/voorraad?page=3&artnr=100%25&omschrijving=LED+%26+wit&lageVoorraad=true";
    const detail = withOverviewContext("/voorraad/100%25", overview, "/voorraad");
    const value = new URL(detail, "https://luna.invalid").searchParams.get("returnTo");
    expect(overviewReturnHref(value, "/voorraad")).toBe(overview);
  });

  it("keeps direct/unfiltered detail URLs and fallback links simple", () => {
    expect(withOverviewContext("/orders/123", "/orders/alle?page=1", "/orders/alle")).toBe("/orders/123");
    expect(overviewReturnHref(undefined, "/orders/alle")).toBe("/orders/alle");
  });

  it.each(["https://evil.invalid/orders/alle?page=2", "//evil.invalid/orders/alle?page=2", "javascript:alert(1)", "/orders/alle-other?page=2", "/voorraad?page=2", ["/orders/alle?page=2"]])("rejects non-overview return destinations: %s", (value) => {
    expect(overviewReturnHref(value, "/orders/alle")).toBe("/orders/alle");
  });
});
