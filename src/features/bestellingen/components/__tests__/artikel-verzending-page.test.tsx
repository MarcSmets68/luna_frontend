import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import * as api from "@/lib/api/ontvangst-pick";
import { ArtikelVerzendingPage } from "../artikel-verzending-page";

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const row = { artnr: "RAW%01", datum: "2026-12-08", lijnnr: 8, aantal: 2, ordnr: 12, olijnnr: 3, bonnr: 14, blijnnr: 4 };

describe("ArtikelVerzendingPage", () => {
  it.each(["0", "-1", "1.5", "2147483648"])("shows a Dutch inline error and keeps invalid supplier %s", async (value) => {
    push.mockClear();
    render(<ArtikelVerzendingPage levnr={null} items={[]} error={null} writesEnabled={false} returnTo="/bestellingen/12" />);
    const field = screen.getByLabelText("Leveranciersnummer");
    await userEvent.type(field, value);
    await userEvent.click(screen.getByRole("button", { name: "Tonen" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Geef een geldig leveranciersnummer op (1 t/m 2147483647).");
    expect(field).toHaveDisplayValue(value);
    expect(push).not.toHaveBeenCalled();
  });

  it("lists rows with supplier context while writes are off", () => {
    render(<ArtikelVerzendingPage levnr={272} items={[row]} error={null} writesEnabled={false} returnTo="/bestellingen/12" />);
    expect(screen.getByRole("link", { name: "12/3" })).toHaveAttribute("href", "/bestellingen/12");
    expect(screen.queryByRole("button", { name: "Verwerken" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Doosetiket-PDF" })).toBeEnabled();
  });

  it("clears the previous supplier and its actions when an invalid search is submitted", async () => {
    push.mockClear();
    render(<ArtikelVerzendingPage levnr={272} supplierInput="272" items={[row]} error={null} writesEnabled returnTo="/bestellingen/12" />);
    expect(screen.getByRole("button", { name: "Verwerken" })).toBeEnabled();
    const field = screen.getByLabelText("Leveranciersnummer");
    await userEvent.clear(field);
    await userEvent.type(field, "2147483648");
    await userEvent.click(screen.getByRole("button", { name: "Tonen" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Geef een geldig leveranciersnummer op");
    expect(field).toHaveDisplayValue("2147483648");
    expect(screen.queryByRole("link", { name: "Leverancier 272" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "RAW%01" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Verwerken" })).not.toBeInTheDocument();
    expect(push).toHaveBeenCalledWith("/bestellingen/verzending?levnr=2147483648&returnTo=%2Fbestellingen%2F12");
    await userEvent.clear(field);
    expect(screen.queryByRole("button", { name: "Verwerken" })).not.toBeInTheDocument();
  });

  it("processes the selected record and removes it after success", async () => {
    const write = vi.spyOn(api, "verwerkArtikelVerzending").mockResolvedValue({ aantal: 2, printVerzending: true });
    render(<ArtikelVerzendingPage levnr={272} items={[row]} error={null} writesEnabled returnTo="/bestellingen/12" />);
    fireEvent.click(screen.getByRole("button", { name: "Verwerken" }));
    fireEvent.click(screen.getByRole("button", { name: "Verzending bevestigen" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Verzending verwerkt: 2 × RAW%01");
    expect(screen.getByRole("button", { name: "Verzendetiket-PDF" })).toBeEnabled();
    expect(screen.getByText("Geen open artikelverzendingen.")).toBeInTheDocument();
    expect(write).toHaveBeenCalledWith(272, expect.objectContaining({ artnr: "RAW%01", datum: "2026-12-08", lijnnr: 8 }));
  });
});
