import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BestellingCreatePage } from "../bestelling-create-page";
import * as apiClient from "@/lib/api-client";

const pushMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: pushMock,
    replace: vi.fn(),
    refresh: vi.fn(),
    back: vi.fn(),
    forward: vi.fn(),
    prefetch: vi.fn(),
  }),
}));

describe("BestellingCreatePage", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    pushMock.mockReset();
  });

  it("creates a purchase order with lines and redirects to the new detail page", async () => {
    const createSpy = vi.spyOn(apiClient, "createBestelorder").mockResolvedValue({
      ordnr: 99001,
      stempel: "O",
      datum: "2026-12-08",
      levnr: 655,
      naam: "Alcom electronics nv",
      stad: "Kontich",
      munt: "EUR",
      bedrag: 25,
      levDatum: "2026-12-22",
      geparkeerd: false,
      uRef: "TEST-2A",
      opm: "",
      lines: [],
    });

    render(<BestellingCreatePage returnHref="/bestellingen?page=2" />);

    fireEvent.change(screen.getByLabelText("Leveranciersnr *"), {
      target: { value: "655" },
    });
    fireEvent.change(screen.getByLabelText("Uw referentie"), {
      target: { value: "TEST-2A" },
    });

    fireEvent.click(screen.getByRole("button", { name: /Lijn toevoegen/ }));
    fireEvent.change(screen.getByLabelText("Lijn 1 artikelnummer"), {
      target: { value: "ART-1" },
    });
    fireEvent.change(screen.getByLabelText("Lijn 1 aantal"), {
      target: { value: "2" },
    });
    fireEvent.change(screen.getByLabelText("Lijn 1 inkoopprijs"), {
      target: { value: "12.5" },
    });

    fireEvent.click(screen.getByRole("button", { name: "Bestelling aanmaken" }));

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          levnr: 655,
          uRef: "TEST-2A",
          lines: [
            expect.objectContaining({
              artnr: "ART-1",
              aantal: 2,
              vprijs: 12.5,
              korting: 0,
            }),
          ],
        }),
      );
    });

    expect(pushMock).toHaveBeenCalledWith(
      "/bestellingen/99001?returnTo=%2Fbestellingen%3Fpage%3D2",
    );
  });
});
