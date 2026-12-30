import type { Session } from "@/features/auth/session";

export type NavItem = {
  key: string;
  label: string;
  href: string;
  /** Only the dashboard is implemented for now; other sections are placeholders. */
  available: boolean;
  maxNiveau?: number;
  adminOnly?: boolean;
  directieBeheerOnly?: boolean;
  /** Optional submenu items, shown inline (accordion-style) under the parent. */
  children?: NavItem[];
};

export function filterNavItems(items: NavItem[], session: Session | null): NavItem[] {
  if (session?.everyoneAdminActive) return items;

  return items.flatMap((item) => {
    if (item.directieBeheerOnly && session?.niveau !== 1 && session?.admin !== true) return [];
    if (session && ((item.maxNiveau !== undefined && session.niveau > item.maxNiveau) ||
      (item.adminOnly && session.admin === false))) return [];
    if (!item.children?.length) return [item];

    const children = filterNavItems(item.children, session);
    return children.length ? [{ ...item, children }] : [];
  });
}

export const navItems: NavItem[] = [
  { key: "dashboard", label: "Dashboard", href: "/", available: true },
  { key: "crm", label: "Klanten", href: "/klanten", available: true },
  { key: "leveranciers", label: "Leveranciers", href: "/leveranciers", available: true },
  {
    key: "quotes",
    label: "Offertes",
    href: "/offertes",
    available: true,
    children: [
      { key: "quotes-all", label: "Alle offertes", href: "/offertes/alle", available: true },
      { key: "quotes-new", label: "Nieuwe offerte", href: "/offertes/nieuw", available: true },
    ],
  },
  {
    key: "orders",
    label: "Orders & Productie",
    href: "/orders",
    available: true,
    children: [
      { key: "orders-all", label: "Alle orders", href: "/orders/alle", available: true },
      { key: "orders-new", label: "Nieuwe order", href: "/orders/nieuw", available: true },
      { key: "herstel", label: "Herstel", href: "/herstel", available: true },
      { key: "lakproductie", label: "Lakproduktie", href: "/lakproduktie", available: true },
      { key: "lakproductie-opvolging", label: "Lakproduktie opvolging", href: "/lakproduktie/opvolging", available: true },
      { key: "pakbonnen", label: "Pakbonnen", href: "/pakbonnen", available: true },
    ],
  },
  { key: "projecten", label: "Projecten", href: "/projecten", available: true },
  { key: "plaatsingen", label: "Plaatsingen", href: "/plaatsingen", available: true },
  {
    key: "bestellingen",
    label: "Bestellingen",
    href: "/bestellingen",
    available: true,
    children: [
      { key: "bestellingen-all", label: "Alle bestellingen", href: "/bestellingen", available: true },
      { key: "bestellingen-open-inkoop", label: "Open inkoop", href: "/bestellingen/open-inkoop", available: true },
      { key: "bestellingen-verzending", label: "Artikelverzending", href: "/bestellingen/verzending", available: true },
    ],
  },
  {
    key: "inventory",
    label: "Voorraad",
    href: "/voorraad",
    available: true,
    children: [
      { key: "inventory-overview", label: "Stocklijst", href: "/voorraad", available: true },
      { key: "inventory-inventaris", label: "Inventaris", href: "/voorraad/inventaris", available: true },
      { key: "inventory-correctie", label: "Voorraadcorrectie", href: "/voorraad/correctie", available: true },
      { key: "inventory-leveranciersprijslijst", label: "Leveranciersprijslijst", href: "/voorraad/leveranciersprijslijst", available: true },
    ],
  },
  {
    key: "invoicing",
    label: "Facturatie",
    href: "/facturatie",
    available: true,
    maxNiveau: 2,
    children: [
      { key: "invoicing-all", label: "Alle facturen", href: "/facturatie/alle", available: true },
      { key: "invoicing-from-pakbon", label: "Factureren uit pakbon", href: "/facturatie/uit-pakbon", available: true },
    ],
  },
  { key: "scheduling", label: "Planning", href: "/planning", available: true },
  {
    key: "reports",
    label: "Rapportage",
    href: "/rapportage",
    available: true,
    children: [
      { key: "reports-klantorders", label: "Klantorders en verzendnota’s", href: "/rapportage/klantorders", available: true },
      {
        key: "reports-vervaldagbalans",
        label: "Vervaldagbalans",
        href: "/rapportage/vervaldagbalans",
        available: true,
        maxNiveau: 2,
      },
      {
        key: "reports-verkoop-fur",
        label: "Verkoop FUR",
        href: "/rapportage/verkoop-fur",
        available: true,
      },
      {
        key: "reports-omzetanalyse-dealers",
        label: "Omzetanalyse dealers",
        href: "/rapportage/omzetanalyse-dealers",
        available: true,
      },
      {
        key: "reports-documenten",
        label: "Documenten afdrukken",
        href: "/rapportage/documenten",
        available: true,
      },
      {
        key: "reports-omzet-marge",
        label: "Omzet en marge",
        href: "/rapportage/omzet-marge",
        available: true,
        maxNiveau: 2,
      },
      {
        key: "reports-reservaties",
        label: "Reservaties",
        href: "/rapportage/reservaties",
        available: true,
      },
      {
        key: "reports-inventarisverschillen",
        label: "Inventarisverschillen",
        href: "/rapportage/inventarisverschillen",
        available: true,
      },
      {
        key: "reports-recupel-aangifte",
        label: "Recupel-aangifte",
        href: "/rapportage/recupel-aangifte",
        available: true,
      },
    ],
  },
  {
    key: "speciaal",
    label: "Speciaal",
    href: "/speciaal/lakexport",
    available: true,
    children: [
      { key: "lakexport", label: "Export lak productie", href: "/speciaal/lakexport", available: true },
    ],
  },
  {
    key: "beheer",
    label: "Beheer",
    href: "/beheer/codelijsten",
    available: true,
    children: [
      { key: "beheer-codelijsten", label: "Codelijsten", href: "/beheer/codelijsten", available: true },
      { key: "beheer-financieel", label: "Fiscaal & Financieel", href: "/beheer/financieel", available: true },
      { key: "beheer-regio-talen", label: "Regio & Talen", href: "/beheer/regio-talen", available: true },
      { key: "beheer-documentteksten", label: "Documentteksten", href: "/beheer/documentteksten", available: true },
      { key: "beheer-sikta", label: "Sikta-stamdata", href: "/beheer/sikta", available: true },
    ],
  },
  {
    key: "systeem",
    label: "Systeem",
    href: "/systeem/gebruikers",
    available: true,
    children: [
      { key: "systeem-gebruikers", label: "Gebruikers", href: "/systeem/gebruikers", available: true },
      { key: "systeem-parameters", label: "Systeemparameters", href: "/systeem/parameters", available: true, directieBeheerOnly: true },
    ],
  },
  { key: "dev-users", label: "Users (dev)", href: "/dev-users", available: true },
];
