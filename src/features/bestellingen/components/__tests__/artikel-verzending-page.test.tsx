import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import * as api from "@/lib/api/ontvangst-pick";
import { ArtikelVerzendingPage } from "../artikel-verzending-page";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const row = { artnr: "RAW%01", datum: "2026-12-08", lijnnr: 8, aantal: 2, ordnr: 12, olijnnr: 3, bonnr: 14, blijnnr: 4 };

describe("ArtikelVerzendingPage", () => {
  it("lists rows with supplier context while writes are off", () => {
    render(<ArtikelVerzendingPage levnr={272} items={[row]} error={null} writesEnabled={false} returnTo="/bestellingen/12" />);
    expect(screen.getByRole("link", { name: "12/3" })).toHaveAttribute("href", "/bestellingen/12");
    expect(screen.queryByRole("button", { name: "Verwerken" })).not.toBeInTheDocument();
  });

  it("processes the selected record and removes it after success", async () => {
    const write = vi.spyOn(api, "verwerkArtikelVerzending").mockResolvedValue({ aantal: 2, printVerzending: true });
    render(<ArtikelVerzendingPage levnr={272} items={[row]} error={null} writesEnabled returnTo="/bestellingen/12" />);
    fireEvent.click(screen.getByRole("button", { name: "Verwerken" }));
    fireEvent.click(screen.getByRole("button", { name: "Verzending bevestigen" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Verzending verwerkt: 2 × RAW%01");
    expect(screen.getByText("Geen open artikelverzendingen.")).toBeInTheDocument();
    expect(write).toHaveBeenCalledWith(272, expect.objectContaining({ artnr: "RAW%01", datum: "2026-12-08", lijnnr: 8 }));
  });
});
