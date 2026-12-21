import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FacturenPage } from "../facturen-page";
import type { FactuurItem } from "@/lib/api-client";
import { downloadBlob } from "@/lib/export/download";

const pushMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock }),
}));

vi.mock("#api-runtime", () => import("@/lib/api/api-runtime.client"));
vi.mock("@/lib/export/download", () => ({ downloadBlob: vi.fn() }));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.mocked(downloadBlob).mockClear();
});

const mockItems: FactuurItem[] = [
  {
    facnr: 302145,
    type: true,
    stempel: "F",
    datum: "2026-08-07",
    klnr: 14644,
    naam: "CONE LIGHTING BV",
    adres: "CATERSHOFLAAN 70-76",
    postnr: "2170",
    stad: "MERKSEM (ANTWERPEN)",
    munt: "EUR",
    uRef: "PO-123",
    oRef: "",
    vervaldat: "2026-09-06",
    swBetaald: false,
    bdatum: null,
    nBedrag: 500,
    bBedrag: 500,
    totBtw: 105,
    totaal: 605,
    voorschot: 0,
    swFactuur: true,
    projectnr: 0,
    opm: "",
  },
];

describe("FacturenPage", () => {
  async function kiesPeriode(van: string, tot: string) {
    const user = userEvent.setup();
    render(<FacturenPage items={[]} page={1} hasMore={false} />);
    await user.click(screen.getByRole("button", { name: "Boekhoudexport Billtobox" }));
    const dialog = within(screen.getByRole("dialog"));
    fireEvent.change(dialog.getByLabelText("Van"), { target: { value: van } });
    fireEvent.change(dialog.getByLabelText("Tot en met"), { target: { value: tot } });
    await user.click(dialog.getByRole("button", { name: "Download ZIP" }));
    return dialog;
  }

  it("downloads the selected period with a progress and completion message", async () => {
    let complete!: (response: Response) => void;
    const fetchMock = vi.fn(() => new Promise<Response>((resolve) => { complete = resolve; }));
    vi.stubGlobal("fetch", fetchMock);
    const dialog = await kiesPeriode("2026-12-01", "2026-12-15");
    expect(dialog.getByRole("status")).toHaveTextContent("Boekhoudexport wordt voorbereid");
    expect(dialog.getByRole("button", { name: "Download ZIP" })).toBeDisabled();
    expect(downloadBlob).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledWith("/api/backend/factuur/boekhoudexport?van=2026-12-01&tot=2026-12-15",
      expect.objectContaining({ method: "GET", headers: expect.objectContaining({ Accept: "application/zip" }) }));
    complete(new Response(new Uint8Array([80, 75, 3, 4]), { headers: { "content-type": "application/zip" } }));
    expect(await dialog.findByRole("heading", { name: "Boekhoudexport gedownload" })).toBeInTheDocument();
    expect(downloadBlob).toHaveBeenCalledWith(expect.objectContaining({ size: 4, type: "application/zip" }),
      "billtobox-2026-12-01-2026-12-15.zip");
  });

  it("rejects an inverted period without sending a request", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const dialog = await kiesPeriode("2026-12-15", "2026-12-01");
    expect(dialog.getByRole("alert")).toHaveTextContent("Kies een geldige begin- en einddatum.");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("shows the backend error and does not download on an empty period", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({
      error: { message: "Geen verkoopfacturen of creditnota's in deze periode." },
    }, { status: 404 })));
    const dialog = await kiesPeriode("2026-12-01", "2026-12-15");
    expect(await dialog.findByRole("alert")).toHaveTextContent("Geen verkoopfacturen of creditnota's");
    expect(dialog.getByRole("button", { name: "Download ZIP" })).toBeEnabled();
    expect(downloadBlob).not.toHaveBeenCalled();
  });

  it("prioritizes 4 mobile columns while retaining matching headings, data and row identity", () => {
    render(<FacturenPage items={mockItems} page={1} hasMore={false} />);
    const table = screen.getByRole("table");
    const headings = table.querySelectorAll("thead th");
    const cells = table.querySelectorAll("tbody tr:first-child td");
    expect(table).toHaveAttribute("data-mobile-columns", "priority");
    expect(cells).toHaveLength(headings.length);
    expect(headings[0]).not.toHaveAttribute("data-mobile-secondary");
    expect(cells[0]).not.toHaveAttribute("data-mobile-secondary");
    expect([...headings].filter((head) => !head.hasAttribute("data-mobile-secondary"))).toHaveLength(4);
    headings.forEach((head, index) => {
      expect(cells[index].hasAttribute("data-mobile-secondary")).toBe(head.hasAttribute("data-mobile-secondary"));
    });
  });
  it("renders the page heading", () => {
    render(<FacturenPage items={mockItems} page={1} hasMore={false} />);
    expect(screen.getByRole("heading", { name: "Alle facturen" })).toBeInTheDocument();
  });

  it("renders every item's facnr and naam", () => {
    render(<FacturenPage items={mockItems} page={1} hasMore={false} />);
    for (const item of mockItems) {
      expect(screen.getByText(String(item.facnr))).toBeInTheDocument();
      expect(screen.getByText(item.naam)).toBeInTheDocument();
    }
  });

  it("navigates to the factuur detail page when a row is clicked", () => {
    pushMock.mockClear();
    render(<FacturenPage items={mockItems} page={1} hasMore={false} />);
    const row = screen.getByRole("link", { name: `Open factuur ${mockItems[0].facnr}` });
    row.click();
    expect(pushMock).toHaveBeenCalledWith(`/facturatie/${mockItems[0].facnr}`);
  });

  it("navigates to the factuur detail page when Enter is pressed on a focused row", () => {
    pushMock.mockClear();
    render(<FacturenPage items={mockItems} page={1} hasMore={false} />);
    const row = screen.getByRole("link", { name: `Open factuur ${mockItems[0].facnr}` });
    row.focus();
    row.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    expect(pushMock).toHaveBeenCalledWith(`/facturatie/${mockItems[0].facnr}`);
  });

  it("shows 'Openstaand' for unpaid invoices and 'Betaald' for paid ones", () => {
    const paid: FactuurItem = { ...mockItems[0], facnr: 302146, swBetaald: true };
    render(<FacturenPage items={[mockItems[0], paid]} page={1} hasMore={false} />);
    expect(screen.getByText("Openstaand")).toBeInTheDocument();
    expect(screen.getAllByText("Betaald").length).toBeGreaterThan(1);
  });

  it("shows an empty state when there are no items", () => {
    render(<FacturenPage items={[]} page={1} hasMore={false} />);
    expect(screen.getByText("Geen facturen gevonden.")).toBeInTheDocument();
  });

  it("shows a disabled 'Vorige' link on the first page and an enabled 'Volgende' link when there is more data", () => {
    render(<FacturenPage items={mockItems} page={1} hasMore={true} />);
    expect(screen.queryByRole("link", { name: /vorige/i })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /volgende/i })).toHaveAttribute(
      "href",
      "/facturatie/alle?page=2"
    );
  });

  it("shows an enabled 'Vorige' link on subsequent pages", () => {
    render(<FacturenPage items={mockItems} page={2} hasMore={false} />);
    expect(screen.getByRole("link", { name: /vorige/i })).toHaveAttribute(
      "href",
      "/facturatie/alle?page=1"
    );
    expect(screen.queryByRole("link", { name: /volgende/i })).not.toBeInTheDocument();
  });
});
