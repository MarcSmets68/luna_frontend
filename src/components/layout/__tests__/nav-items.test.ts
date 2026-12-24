import { describe, expect, it } from "vitest";
import { navItems } from "../nav-items";

describe("nav-items", () => {
  it.each([
    ["quotes", ["/offertes/alle", "/offertes/nieuw"]],
    ["orders", ["/orders/alle", "/orders/nieuw", "/herstel", "/lakproduktie", "/lakproduktie/opvolging", "/pakbonnen"]],
    ["bestellingen", ["/bestellingen", "/bestellingen/open-inkoop", "/bestellingen/verzending"]],
    ["inventory", ["/voorraad", "/voorraad/inventaris", "/voorraad/correctie", "/voorraad/leveranciersprijslijst"]],
    ["invoicing", ["/facturatie/alle", "/facturatie/uit-pakbon"]],
  ])("lists enabled routes under %s", (key, routes) => {
    expect(navItems.find((item) => item.key === key)?.children).toEqual(
      routes.map((href) => expect.objectContaining({ href, available: true })),
    );
  });

  it("links directly to Projecten", () => {
    const projects = navItems.find((item) => item.key === "projecten");
    expect(projects).toMatchObject({ href: "/projecten", available: true });
    expect(projects?.children).toBeUndefined();
  });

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
