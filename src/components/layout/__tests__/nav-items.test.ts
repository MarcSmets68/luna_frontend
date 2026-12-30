import { describe, expect, it } from "vitest";
import { filterNavItems, navItems, type NavItem } from "../nav-items";

const session = {
  kode: "TEST",
  naam: "Testgebruiker",
  niveau: 3,
  everyoneAdminActive: false,
  expiresAt: "2099-01-01T00:00:00Z",
};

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

  it.each([
    [1, true, true],
    [2, false, true],
    [3, false, false],
    [3, true, false],
  ])("shows the V12 Facturatie entries for niveau %i, admin=%s: %s", (niveau, admin, allowed) => {
    const items = filterNavItems(navItems, { ...session, niveau, admin });
    const expected = navItems.filter((item) => allowed || item.key !== "invoicing").map((item) => item.key);
    expect(items.map((item) => item.key)).toEqual(expected);
    const otherReports = navItems.find((item) => item.key === "reports")?.children
      ?.filter((item) => allowed || !["reports-omzet-marge", "reports-vervaldagbalans"].includes(item.key))
      .map((item) => item.key);
    expect(items.find((item) => item.key === "reports")?.children?.map((item) => item.key)).toEqual(otherReports);
  });

  it("hides an empty group when its only child is admin-only and admin is false", () => {
    const items: NavItem[] = [{
      key: "group", label: "Group", href: "/group", available: true,
      children: [{ key: "admin", label: "Admin", href: "/group/admin", available: true, adminOnly: true }],
    }];
    expect(filterNavItems(items, { ...session, admin: false })).toEqual([]);
    expect(filterNavItems(items, { ...session, admin: true })).toEqual(items);
    expect(filterNavItems(items, session)).toEqual(items);
  });

  it("keeps other routes visible without a session, and all routes visible in everyone-admin mode", () => {
    expect(filterNavItems(navItems, null)).toEqual(navItems.map((item) =>
      item.key === "systeem" ? { ...item, children: item.children?.filter((child) => child.key !== "systeem-parameters") } : item,
    ));
    expect(filterNavItems(navItems, { ...session, admin: false, everyoneAdminActive: true })).toEqual(navItems);
  });

  it.each([
    [0, false, false],
    [1, false, true],
    [2, false, false],
    [3, undefined, false],
    [3, true, true],
  ])("shows system parameters for niveau %i, admin=%s: %s", (niveau, admin, allowed) => {
    const systeem = filterNavItems(navItems, { ...session, niveau, admin }).find((item) => item.key === "systeem");
    expect(systeem?.children?.map((item) => item.href)).toEqual(
      allowed ? ["/systeem/gebruikers", "/systeem/parameters"] : ["/systeem/gebruikers"],
    );
  });
});
