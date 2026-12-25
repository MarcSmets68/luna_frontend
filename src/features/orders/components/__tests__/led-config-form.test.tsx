import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createBonLedLijn, type BonLedItem } from "@/lib/api-client";
import { LedConfigForm } from "../led-config-form";

vi.mock("@/lib/api-client", () => ({ createBonLedLijn: vi.fn(), updateBonLedLijn: vi.fn() }));

beforeEach(() => {
  vi.mocked(createBonLedLijn).mockReset().mockResolvedValue({} as BonLedItem);
});

describe("LED-configuratie Sikta-kleurkodes", () => {
  it("submits the first color code when the second is empty", async () => {
    const onSaved = vi.fn();
    render(<LedConfigForm bonnr={1} open onOpenChange={vi.fn()} onSaved={onSaved} />);
    fireEvent.change(screen.getByLabelText("Kleurkode 1"), { target: { value: "RAL9010" } });
    expect(screen.getByLabelText("Kleurkode 2")).toHaveValue("");
    fireEvent.click(screen.getByRole("button", { name: "Opslaan" }));

    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(createBonLedLijn).toHaveBeenCalledWith(1, expect.objectContaining({
      siktaKleurKodes: ["RAL9010", "", "", "", ""],
    }));
  });

  it("does not submit a second color code without the first", () => {
    render(<LedConfigForm bonnr={1} open onOpenChange={vi.fn()} onSaved={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Kleurkode 2"), { target: { value: "RAL9005" } });
    expect(screen.getByLabelText("Kleurkode 1")).toHaveValue("");
    fireEvent.click(screen.getByRole("button", { name: "Opslaan" }));

    expect(createBonLedLijn).not.toHaveBeenCalled();
    expect(screen.getByText(/Kleurkode 1.*is verplicht/)).toBeInTheDocument();
  });
});
