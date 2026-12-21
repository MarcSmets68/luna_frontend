import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getLakproductieExport } from "@/lib/api/lakproductie";
import { ApiError } from "@/lib/api/http";
import { downloadBlob } from "@/lib/export/download";
import { LakexportPage } from "../lakexport-page";

vi.mock("@/lib/api/lakproductie", () => ({ getLakproductieExport: vi.fn() }));
vi.mock("@/lib/export/download", () => ({ downloadBlob: vi.fn() }));

describe("LakexportPage", () => {
  beforeEach(() => vi.resetAllMocks());

  it("shows progress, prevents a duplicate click, and confirms the completed download", async () => {
    const csv = new Blob(['"Bonnr";"PréProductie"'], { type: "text/csv" });
    let complete!: (blob: Blob) => void;
    vi.mocked(getLakproductieExport).mockReturnValue(new Promise((resolve) => { complete = resolve; }));
    render(<LakexportPage />);
    const button = screen.getByRole("button", { name: "Download CSV" });
    fireEvent.click(button);
    fireEvent.click(button);

    expect(button).toBeDisabled();
    expect(screen.getByRole("status")).toHaveTextContent("LakProductie.csv wordt voorbereid");
    expect(getLakproductieExport).toHaveBeenCalledTimes(1);
    expect(downloadBlob).not.toHaveBeenCalled();

    complete(csv);
    expect(await screen.findByText("Lakexport gedownload")).toBeVisible();
    expect(button).toBeEnabled();
    expect(downloadBlob).toHaveBeenCalledWith(csv, "LakProductie.csv");
    fireEvent.click(screen.getByRole("button", { name: "Melding sluiten" }));
    expect(screen.queryByText("Lakexport gedownload")).not.toBeInTheDocument();
  });

  it("shows a download failure and allows retry without a success notice", async () => {
    vi.mocked(getLakproductieExport).mockRejectedValue(new ApiError(503, "Niet beschikbaar", "Niet beschikbaar"));
    render(<LakexportPage />);
    const button = screen.getByRole("button", { name: "Download CSV" });
    fireEvent.click(button);

    expect(await screen.findByRole("alert")).toHaveTextContent("Niet beschikbaar");
    expect(button).toBeEnabled();
    expect(screen.queryByText("Lakexport gedownload")).not.toBeInTheDocument();
    expect(downloadBlob).not.toHaveBeenCalled();
  });
});
