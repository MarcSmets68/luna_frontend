import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import OfferteNieuw from "@/app/offertes/nieuw/page";
import OrderNieuw from "@/app/orders/nieuw/page";
import { getKlant, getKlanten, type KlantItem } from "@/lib/api-client";

vi.mock("@/components/layout/app-shell", () => ({ AppShell: ({ children }: { children: React.ReactNode }) => children }));
vi.mock("@/features/offertes/components/offerte-create-page", () => ({
  OfferteCreatePage: ({ klant }: { klant: KlantItem }) => <h1>Offerte voor {klant.naam}</h1>,
}));
vi.mock("@/features/orders/components/order-create-page", () => ({
  OrderCreatePage: ({ klant }: { klant: KlantItem }) => <h1>Order voor {klant.naam}</h1>,
}));
vi.mock("@/lib/api-client", () => ({ getKlant: vi.fn(), getKlanten: vi.fn() }));
beforeEach(() => vi.clearAllMocks());

const klant: KlantItem = {
  klnr: 14644,
  naam: "CONE LIGHTING BV",
  naam1: "",
  contact: "",
  adres: "CATERSHOFLAAN 70-76",
  postnr: "2170",
  stad: "MERKSEM",
  land: "BE",
  tel: "",
  fax: "",
  gsm: "",
  email: "",
  taal: "N",
  munt: "EUR",
  btwNr: "",
  saldo: 0,
  geblokkeerd: false,
  opm: "",
};

describe.each([
  { route: OfferteNieuw, path: "/offertes/nieuw", title: "Nieuwe offerte", created: "Offerte voor CONE LIGHTING BV" },
  { route: OrderNieuw, path: "/orders/nieuw", title: "Nieuwe order", created: "Order voor CONE LIGHTING BV" },
])("$path", ({ route, path, title, created }) => {
  it("asks for a klant first when started without klnr", async () => {
    render(await route({ searchParams: Promise.resolve({}) }));
    expect(screen.getByRole("heading", { name: title })).toBeInTheDocument();
    expect(screen.getByLabelText("Kies eerst een klant")).toBeInTheDocument();
    expect(getKlanten).not.toHaveBeenCalled();
    expect(getKlant).not.toHaveBeenCalled();
  });

  it("links each matching klant to the create form", async () => {
    vi.mocked(getKlanten).mockResolvedValue({ items: [klant], page: 1, pageSize: 25, hasMore: false });
    render(await route({ searchParams: Promise.resolve({ naam: " cone " }) }));
    expect(getKlanten).toHaveBeenCalledWith({ naam: "cone", pageSize: 25 });
    expect(screen.getByRole("link", { name: /CONE LIGHTING BV/ })).toHaveAttribute("href", `${path}?klnr=14644`);
    expect(screen.queryByText(/Verfijn je zoekopdracht/)).not.toBeInTheDocument();
  });

  it("asks to refine the search when more klanten match than are shown", async () => {
    vi.mocked(getKlanten).mockResolvedValue({ items: [klant], page: 1, pageSize: 25, hasMore: true });
    render(await route({ searchParams: Promise.resolve({ naam: "cone" }) }));
    expect(screen.getByText(/Verfijn je zoekopdracht/)).toBeInTheDocument();
  });

  it("says so when no klant matches", async () => {
    vi.mocked(getKlanten).mockResolvedValue({ items: [], page: 1, pageSize: 25, hasMore: false });
    render(await route({ searchParams: Promise.resolve({ naam: "onbekend" }) }));
    expect(screen.getByText(/Geen klanten gevonden/)).toBeInTheDocument();
  });

  it("opens the create form for a chosen klant", async () => {
    vi.mocked(getKlant).mockResolvedValue(klant);
    render(await route({ searchParams: Promise.resolve({ klnr: "14644" }) }));
    expect(getKlant).toHaveBeenCalledWith(14644);
    expect(screen.getByRole("heading", { name: created })).toBeInTheDocument();
  });

  it("still rejects an invalid klnr", async () => {
    render(await route({ searchParams: Promise.resolve({ klnr: "abc" }) }));
    expect(screen.getByRole("heading", { name: "Klant niet gevonden" })).toBeInTheDocument();
    expect(getKlant).not.toHaveBeenCalled();
  });
});
