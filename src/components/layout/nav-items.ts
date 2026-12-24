export type NavItem = {
  key: string;
  label: string;
  href: string;
  /** Only the dashboard is implemented for now; other sections are placeholders. */
  available: boolean;
  /** Optional submenu items, shown inline (accordion-style) under the parent. */
  children?: NavItem[];
};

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
    ],
  },
  {
    key: "orders",
    label: "Orders & Productie",
    href: "/orders",
    available: true,
    children: [
      { key: "orders-all", label: "Alle orders", href: "/orders/alle", available: true },
      { key: "herstel", label: "Herstel", href: "/herstel", available: true },
      { key: "lakproductie", label: "Lakproduktie", href: "/lakproduktie", available: true },
      { key: "pakbonnen", label: "Pakbonnen", href: "/pakbonnen", available: true },
    ],
  },
  { key: "projecten", label: "Projecten", href: "/projecten", available: true },
  { key: "plaatsingen", label: "Plaatsingen", href: "/plaatsingen", available: true },
  { key: "bestellingen", label: "Bestellingen", href: "/bestellingen", available: true },
  { key: "inventory", label: "Voorraad", href: "/voorraad", available: true },
  {
    key: "invoicing",
    label: "Facturatie",
    href: "/facturatie",
    available: true,
    children: [
      { key: "invoicing-all", label: "Alle facturen", href: "/facturatie/alle", available: true },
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
  { key: "dev-users", label: "Users (dev)", href: "/dev-users", available: true },
];
