import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import KlantDetail from "@/app/klanten/[klnr]/page";
import {
  ApiError,
  getBonnen,
  getFacturen,
  getKlant,
  getKlantAdressen,
  getKlantContacten,
  getKlantKortingen,
  getOffertes,
  type KlantItem,
} from "@/lib/api-client";

vi.mock("@/components/layout/app-shell", () => ({ AppShell: ({ children }: { children: React.ReactNode }) => children }));
vi.mock("next/navigation", async () => ({
  ...(await vi.importActual<typeof import("next/navigation")>("next/navigation")),
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/lib/api-client", async () => ({
  ...(await vi.importActual<typeof import("@/lib/api-client")>("@/lib/api-client")),
  getBonnen: vi.fn(),
  getFacturen: vi.fn(),
  getKlant: vi.fn(),
  getKlantAdressen: vi.fn(),
  getKlantContacten: vi.fn(),
  getKlantKortingen: vi.fn(),
  getOffertes: vi.fn(),
}));

const klant: KlantItem = {
  klnr: 22,
  naam: "CONE LIGHTING BV",
  naam1: "",
  contact: "",
  adres: "",
  postnr: "",
  stad: "",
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

const props = {
  params: Promise.resolve({ klnr: "22" }),
  searchParams: Promise.resolve({}),
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getKlant).mockResolvedValue(klant);
  vi.mocked(getOffertes).mockResolvedValue({ items: [], page: 1, pageSize: 25, hasMore: false });
  vi.mocked(getBonnen).mockResolvedValue({ items: [], page: 1, pageSize: 25, hasMore: false });
  vi.mocked(getFacturen).mockResolvedValue({ items: [], page: 1, pageSize: 25, hasMore: false });
  vi.mocked(getKlantAdressen).mockResolvedValue([]);
  vi.mocked(getKlantContacten).mockResolvedValue([]);
  vi.mocked(getKlantKortingen).mockResolvedValue([]);
});

describe("/klanten/[klnr]", () => {
  it("still shows the klant when one dossier section fails to load", async () => {
    vi.mocked(getKlantKortingen).mockRejectedValue(
      new ApiError(500, "API request to /klant/22/korting failed with status 500"),
    );

    render(await KlantDetail(props));

    expect(screen.getByRole("heading", { name: /CONE LIGHTING BV/ })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("tab", { name: "Kortingen" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Kortingen konden niet geladen worden: API request to /klant/22/korting failed with status 500",
    );
  });

  it("still names the failing section when the backend sends no message", async () => {
    vi.mocked(getKlantAdressen).mockRejectedValue(new ApiError(500, ""));

    render(await KlantDetail(props));

    await userEvent.click(screen.getByRole("tab", { name: "Adressen" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Adressen konden niet geladen worden: Onbekende fout");
  });

  it("shows the API error page when the klant itself cannot be loaded", async () => {
    vi.mocked(getKlant).mockRejectedValue(new ApiError(500, "API request to /klant/22 failed with status 500"));

    render(await KlantDetail(props));

    expect(screen.getByRole("heading", { name: "API Niet Bereikbaar" })).toBeInTheDocument();
    expect(screen.getByText("API request to /klant/22 failed with status 500")).toBeInTheDocument();
  });

  it("lets redirects from a dossier section through", async () => {
    const redirectError = Object.assign(new Error("NEXT_REDIRECT"), {
      digest: "NEXT_REDIRECT;replace;/api/auth/session-expired;307;",
    });
    vi.mocked(getKlantKortingen).mockRejectedValue(redirectError);

    await expect(KlantDetail(props)).rejects.toBe(redirectError);
  });
});
