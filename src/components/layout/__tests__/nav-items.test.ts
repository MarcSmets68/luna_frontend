import { describe, expect, it } from "vitest";
import { navItems } from "../nav-items";

describe("nav-items", () => {
  it("lists the report pages under Rapportage", () => {
    const reports = navItems.find((i) => i.key === "reports");
    expect(reports?.children?.map((c) => c.href)).toEqual([
      "/rapportage/klantorders",
      "/rapportage/vervaldagbalans",
      "/rapportage/verkoop-fur",
      "/rapportage/omzetanalyse-dealers",
      "/rapportage/documenten",
      "/rapportage/omzet-marge",
      "/rapportage/reservaties",
      "/rapportage/inventarisverschillen",
      "/rapportage/recupel-aangifte",
    ]);
    const omzet = reports?.children?.find((c) => c.key === "reports-omzetanalyse-dealers");
    expect(omzet).toMatchObject({ label: "Omzetanalyse dealers", available: true });
  });

  it("enables Planning", () => {
    expect(navItems.find((i) => i.key === "scheduling")).toMatchObject({
      href: "/planning",
      available: true,
    });
  });
});
