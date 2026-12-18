import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { VoorraadPage } from "../voorraad-page";
import type { ArtikelItem } from "@/lib/api-client";
import { laadStocklijstCsv } from "../../lib/stocklijst-csv";
import { downloadBlob } from "@/lib/export/download";

const pushMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock }),
}));
vi.mock("../../lib/stocklijst-csv", () => ({ laadStocklijstCsv: vi.fn() }));
vi.mock("@/lib/export/download", () => ({ downloadBlob: vi.fn() }));

const mockItems: ArtikelItem[] = [
  {
    artnr: "AB123",
    omschrijvingNl: "Testartikel",
    omschrijvingFr: "Article de test",
    merk: "MERK",
    groep: "GRP1",
    barcode: "1234567890123",
    munt: "EUR",
    btwKode: "1",
    aankoopprijs: 10,
    verkoopprijs: 15.5,
    verkoopprijsIncl: 18.76,
    voorraad: 42,
    voorraadMin: 5,
    voorraadMax: 100,
    stock: true,
    geblokkeerd: false,
    leverancierNr: 1,
    gewicht: 1.2,
    type: "STD",
    datum: "2026-01-01",
  },
];

describe("VoorraadPage", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("exports independently of table filters and write permissions, showing progress until ready", async () => {
    vi.mocked(downloadBlob).mockClear();
    const user = userEvent.setup();
    let reportProgress!: (loaded: number) => void;
    let finish!: (result: Awaited<ReturnType<typeof laadStocklijstCsv>>) => void;
    vi.mocked(laadStocklijstCsv).mockImplementationOnce((progress) => {
      reportProgress = progress;
      return new Promise((resolve) => { finish = resolve; });
    });
    render(<VoorraadPage items={[]} page={3} hasMore={false} artnr="AB" writesEnabled={false} />);
    const button = screen.getByRole("button", { name: "Stocklijst exporteren (CSV)" });
    fireEvent.click(button);
    expect(screen.getByRole("status")).toHaveTextContent("Dit kan even duren.");
    expect(screen.queryByText("0 rijen geladen", { exact: false })).not.toBeInTheDocument();
    expect(button).toHaveAccessibleName("Stocklijst wordt opgehaald…");
    expect(button).toBeDisabled();
    expect(downloadBlob).not.toHaveBeenCalled();
    reportProgress(50);
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("50 rijen geladen"));
    finish({ csv: "Artikelnr", rowCount: 47 });
    const dialog = await screen.findByRole("dialog", { name: "Stocklijst gedownload" });
    expect(dialog).toHaveTextContent(/47 artikelen \(stocklijst-\d{4}-\d{2}-\d{2}\.csv\)/);
    await user.click(screen.getByRole("button", { name: "Sluiten" }));
    await waitFor(() => expect(button).toBeEnabled());
    expect(downloadBlob).toHaveBeenCalledWith(expect.any(Blob), expect.stringMatching(/^stocklijst-\d{4}-\d{2}-\d{2}\.csv$/));
  });

  it("shows an error without downloading a partial file", async () => {
    vi.mocked(downloadBlob).mockClear();
    vi.mocked(laadStocklijstCsv).mockImplementationOnce(async (progress) => {
      progress(50);
      throw new Error("Backend niet beschikbaar");
    });
    render(<VoorraadPage items={[]} page={1} hasMore={false} />);
    const button = screen.getByRole("button", { name: "Stocklijst exporteren (CSV)" });
    fireEvent.click(button);
    expect(await screen.findByRole("dialog", { name: "Stocklijst niet gedownload" }))
      .toHaveTextContent("De stocklijst kon niet worden geëxporteerd.");
    expect(button).toBeEnabled();
    expect(downloadBlob).not.toHaveBeenCalled();
  });

  it("opens Save As before loading and writes the unchanged CSV under the chosen name", async () => {
    vi.mocked(laadStocklijstCsv).mockClear();
    vi.mocked(downloadBlob).mockClear();
    const csv = "\uFEFFArtikelnr;Omschrijving\r\nA1;Spot 36°";
    vi.mocked(laadStocklijstCsv).mockResolvedValueOnce({ csv, rowCount: 1 });
    const writable = { write: vi.fn<(blob: Blob) => Promise<void>>().mockResolvedValue(undefined), close: vi.fn().mockResolvedValue(undefined), abort: vi.fn() };
    const handle = { name: "Voorraad gekozen.csv", createWritable: vi.fn().mockResolvedValue(writable) };
    let choose!: (file: typeof handle) => void;
    const picker = vi.fn(() => new Promise<typeof handle>((resolve) => { choose = resolve; }));
    vi.stubGlobal("showSaveFilePicker", picker);
    render(<VoorraadPage items={[]} page={1} hasMore={false} />);

    fireEvent.click(screen.getByRole("button", { name: "Stocklijst exporteren (CSV)" }));
    expect(picker).toHaveBeenCalledWith({
      suggestedName: expect.stringMatching(/^stocklijst-\d{4}-\d{2}-\d{2}\.csv$/),
      types: [{ description: "CSV-bestand", accept: { "text/csv": [".csv"] } }],
    });
    expect(laadStocklijstCsv).not.toHaveBeenCalled();
    choose(handle);

    expect(await screen.findByRole("dialog", { name: "Stocklijst gedownload" }))
      .toHaveTextContent("1 artikel (Voorraad gekozen.csv)");
    const blob = writable.write.mock.calls[0][0];
    const bytes = await new Promise<ArrayBuffer>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as ArrayBuffer);
      reader.onerror = () => reject(reader.error);
      reader.readAsArrayBuffer(blob);
    });
    expect([...new Uint8Array(bytes)]).toEqual([...new TextEncoder().encode(csv)]);
    expect(writable.close).toHaveBeenCalledOnce();
    expect(writable.abort).not.toHaveBeenCalled();
    expect(downloadBlob).not.toHaveBeenCalled();
  });

  it("silently stops if Save As is cancelled", async () => {
    vi.mocked(laadStocklijstCsv).mockClear();
    vi.mocked(downloadBlob).mockClear();
    vi.stubGlobal("showSaveFilePicker", vi.fn().mockRejectedValue(new DOMException("Cancelled", "AbortError")));
    render(<VoorraadPage items={[]} page={1} hasMore={false} />);
    const button = screen.getByRole("button", { name: "Stocklijst exporteren (CSV)" });

    await act(async () => { fireEvent.click(button); });

    expect(laadStocklijstCsv).not.toHaveBeenCalled();
    expect(downloadBlob).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(button).toBeEnabled();
  });

  it("does not open the chosen file for writing when loading fails", async () => {
    vi.mocked(laadStocklijstCsv).mockRejectedValueOnce(new Error("Backend niet beschikbaar"));
    const createWritable = vi.fn();
    vi.stubGlobal("showSaveFilePicker", vi.fn().mockResolvedValue({ name: "Voorraad.csv", createWritable }));
    render(<VoorraadPage items={[]} page={1} hasMore={false} />);
    fireEvent.click(screen.getByRole("button", { name: "Stocklijst exporteren (CSV)" }));
    expect(await screen.findByRole("dialog", { name: "Stocklijst niet gedownload" })).toBeInTheDocument();
    expect(createWritable).not.toHaveBeenCalled();
  });

  it("aborts the writable instead of committing a failed write", async () => {
    vi.mocked(downloadBlob).mockClear();
    vi.mocked(laadStocklijstCsv).mockResolvedValueOnce({ csv: "Artikelnr", rowCount: 0 });
    const writable = {
      write: vi.fn().mockRejectedValue(new DOMException("Write interrupted", "AbortError")),
      close: vi.fn(),
      abort: vi.fn().mockResolvedValue(undefined),
    };
    vi.stubGlobal("showSaveFilePicker", vi.fn().mockResolvedValue({
      name: "Voorraad.csv",
      createWritable: vi.fn().mockResolvedValue(writable),
    }));
    render(<VoorraadPage items={[]} page={1} hasMore={false} />);
    fireEvent.click(screen.getByRole("button", { name: "Stocklijst exporteren (CSV)" }));
    expect(await screen.findByRole("dialog", { name: "Stocklijst niet gedownload" })).toBeInTheDocument();
    expect(writable.abort).toHaveBeenCalledOnce();
    expect(writable.close).not.toHaveBeenCalled();
    expect(downloadBlob).not.toHaveBeenCalled();
  });

  it("prioritizes 3 mobile columns while retaining matching headings, data and row identity", () => {
    render(<VoorraadPage items={mockItems} page={1} hasMore={false} />);
    const table = screen.getByRole("table");
    const headings = table.querySelectorAll("thead th");
    const cells = table.querySelectorAll("tbody tr:first-child td");
    expect(table).toHaveAttribute("data-mobile-columns", "priority");
    expect(cells).toHaveLength(headings.length);
    expect(headings[0]).not.toHaveAttribute("data-mobile-secondary");
    expect(cells[0]).not.toHaveAttribute("data-mobile-secondary");
    expect([...headings].filter((head) => !head.hasAttribute("data-mobile-secondary"))).toHaveLength(3);
    headings.forEach((head, index) => {
      expect(cells[index].hasAttribute("data-mobile-secondary")).toBe(head.hasAttribute("data-mobile-secondary"));
    });
  });
  it("submits article/description searches while retaining flags and resetting pagination", async () => {
    const user = userEvent.setup();
    render(<VoorraadPage items={[]} page={3} hasMore={false} lageVoorraad toonGeblokkeerd />);
    fireEvent.change(screen.getByLabelText("Artikelnr"), { target: { value: " 100% " } });
    fireEvent.change(screen.getByLabelText("Omschrijving"), { target: { value: " LED & wit " } });
    await user.click(screen.getByRole("button", { name: "Zoeken" }));
    const destination = new URL(pushMock.mock.lastCall![0], "https://luna.invalid");
    expect(Object.fromEntries(destination.searchParams)).toEqual({ lageVoorraad: "true", toonGeblokkeerd: "true", artnr: "100%", omschrijving: "LED & wit" });
    expect(screen.getByRole("link", { name: "Filters wissen" })).toHaveAttribute("href", "/voorraad");
  });

  it("retains every applied filter and page in pagination and detail navigation", async () => {
    const user = userEvent.setup();
    render(<VoorraadPage items={mockItems} page={3} hasMore artnr="AB" omschrijving="Test" lageVoorraad toonGeblokkeerd />);
    const next = new URL(screen.getByRole("link", { name: /volgende/i }).getAttribute("href")!, "https://luna.invalid");
    expect(Object.fromEntries(next.searchParams)).toEqual({ page: "4", lageVoorraad: "true", toonGeblokkeerd: "true", artnr: "AB", omschrijving: "Test" });
    await user.click(screen.getByRole("link", { name: "Open artikel AB123" }));
    const detail = new URL(pushMock.mock.lastCall![0], "https://luna.invalid");
    expect(detail.pathname).toBe("/voorraad/AB123");
    const overview = new URL(detail.searchParams.get("returnTo")!, "https://luna.invalid");
    expect(overview.searchParams.get("page")).toBe("3");
    expect(overview.searchParams.get("omschrijving")).toBe("Test");
    expect(overview.searchParams.get("artnr")).toBe("AB");
    expect(overview.searchParams.get("lageVoorraad")).toBe("true");
    expect(overview.searchParams.get("toonGeblokkeerd")).toBe("true");
  });

  it("offers low-stock filtering on the overview without dropping search terms", async () => {
    const user = userEvent.setup();
    render(<VoorraadPage items={mockItems} page={2} hasMore={false} artnr="AB" omschrijving="Test" />);
    await user.click(screen.getByRole("checkbox", { name: "Alleen lage voorraad" }));
    const query = new URL(pushMock.mock.lastCall![0], "https://luna.invalid").searchParams;
    expect(query.get("lageVoorraad")).toBe("true");
    expect(query.get("artnr")).toBe("AB");
    expect(query.get("omschrijving")).toBe("Test");
    expect(query.has("page")).toBe(false);
  });

  it("resets input values when URL-backed props change on Back/Forward", () => {
    const view = render(<VoorraadPage items={[]} page={1} hasMore={false} artnr="AB" />);
    view.rerender(<VoorraadPage items={[]} page={1} hasMore={false} artnr="CD" omschrijving="Profiel" />);
    expect(screen.getByLabelText("Artikelnr")).toHaveValue("CD");
    expect(screen.getByLabelText("Omschrijving")).toHaveValue("Profiel");
  });

  it("renders the page heading", () => {
    render(<VoorraadPage items={mockItems} page={1} hasMore={false} />);
    expect(screen.getByRole("heading", { name: "Artikelen" })).toBeInTheDocument();
  });

  it("renders every item's artnr and omschrijving", () => {
    render(<VoorraadPage items={mockItems} page={1} hasMore={false} />);
    for (const item of mockItems) {
      expect(screen.getByText(item.artnr)).toBeInTheDocument();
      expect(screen.getByText(item.omschrijvingNl)).toBeInTheDocument();
    }
  });

  it("shows an empty state when there are no items", () => {
    render(<VoorraadPage items={[]} page={1} hasMore={false} />);
    expect(screen.getByText("Geen artikelen gevonden.")).toBeInTheDocument();
  });

  it("shows a disabled 'Vorige' link on the first page and an enabled 'Volgende' link when there is more data", () => {
    render(<VoorraadPage items={mockItems} page={1} hasMore={true} />);
    expect(screen.queryByRole("link", { name: /vorige/i })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /volgende/i })).toHaveAttribute("href", "/voorraad?page=2");
  });

  it("shows an enabled 'Vorige' link on subsequent pages", () => {
    render(<VoorraadPage items={mockItems} page={2} hasMore={false} />);
    expect(screen.getByRole("link", { name: /vorige/i })).toHaveAttribute("href", "/voorraad?page=1");
    expect(screen.queryByRole("link", { name: /volgende/i })).not.toBeInTheDocument();
  });

  it("renders the plain heading and no 'Filter wissen' link when lageVoorraad is omitted", () => {
    render(<VoorraadPage items={mockItems} page={1} hasMore={false} />);
    expect(screen.getByRole("heading", { name: "Artikelen" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /filters wissen/i })).not.toBeInTheDocument();
  });

  it("renders the filtered heading and a 'Filter wissen' link when lageVoorraad is true", () => {
    render(<VoorraadPage items={mockItems} page={1} hasMore={false} lageVoorraad={true} />);
    expect(screen.getByRole("heading", { name: "Artikelen — Lage voorraad" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /filters wissen/i })).toHaveAttribute("href", "/voorraad");
  });

  it("preserves the lageVoorraad filter in the Vorige/Volgende hrefs", () => {
    render(<VoorraadPage items={mockItems} page={2} hasMore={true} lageVoorraad={true} />);
    expect(screen.getByRole("link", { name: /vorige/i })).toHaveAttribute(
      "href",
      "/voorraad?page=1&lageVoorraad=true"
    );
    expect(screen.getByRole("link", { name: /volgende/i })).toHaveAttribute(
      "href",
      "/voorraad?page=3&lageVoorraad=true"
    );
  });

  it("shows both the empty state and the filtered heading/clear link when items is empty and lageVoorraad is true", () => {
    render(<VoorraadPage items={[]} page={1} hasMore={false} lageVoorraad={true} />);
    expect(screen.getByText("Geen artikelen gevonden.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Artikelen — Lage voorraad" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /filters wissen/i })).toHaveAttribute("href", "/voorraad");
  });

  it("renders the 'Ook geblokkeerde artikelen tonen' filter unchecked by default", () => {
    render(<VoorraadPage items={mockItems} page={1} hasMore={false} />);
    expect(
      screen.getByRole("checkbox", { name: /ook geblokkeerde artikelen tonen/i })
    ).toHaveProperty("ariaChecked", "false");
  });

  it("renders the 'Ook geblokkeerde artikelen tonen' filter checked when toonGeblokkeerd is true", () => {
    render(<VoorraadPage items={mockItems} page={1} hasMore={false} toonGeblokkeerd={true} />);
    expect(
      screen.getByRole("checkbox", { name: /ook geblokkeerde artikelen tonen/i })
    ).toHaveProperty("ariaChecked", "true");
  });

  it("navigates to /voorraad?toonGeblokkeerd=true when the filter is checked", async () => {
    const user = userEvent.setup();
    render(<VoorraadPage items={mockItems} page={1} hasMore={false} />);
    await user.click(screen.getByRole("checkbox", { name: /ook geblokkeerde artikelen tonen/i }));
    expect(pushMock).toHaveBeenCalledWith("/voorraad?toonGeblokkeerd=true");
  });

  it("navigates back to /voorraad when the checked filter is unchecked", async () => {
    const user = userEvent.setup();
    render(<VoorraadPage items={mockItems} page={1} hasMore={false} toonGeblokkeerd={true} />);
    await user.click(screen.getByRole("checkbox", { name: /ook geblokkeerde artikelen tonen/i }));
    expect(pushMock).toHaveBeenCalledWith("/voorraad");
  });

  it("preserves the lageVoorraad filter when toggling toonGeblokkeerd", async () => {
    const user = userEvent.setup();
    render(<VoorraadPage items={mockItems} page={1} hasMore={false} lageVoorraad={true} />);
    await user.click(screen.getByRole("checkbox", { name: /ook geblokkeerde artikelen tonen/i }));
    expect(pushMock).toHaveBeenCalledWith("/voorraad?lageVoorraad=true&toonGeblokkeerd=true");
  });

  it("preserves the toonGeblokkeerd filter in the Vorige/Volgende hrefs", () => {
    render(<VoorraadPage items={mockItems} page={2} hasMore={true} toonGeblokkeerd={true} />);
    expect(screen.getByRole("link", { name: /vorige/i })).toHaveAttribute(
      "href",
      "/voorraad?page=1&toonGeblokkeerd=true"
    );
    expect(screen.getByRole("link", { name: /volgende/i })).toHaveAttribute(
      "href",
      "/voorraad?page=3&toonGeblokkeerd=true"
    );
  });

  it("navigates to the artikel detail page when a row is clicked", () => {
    pushMock.mockClear();
    render(<VoorraadPage items={mockItems} page={1} hasMore={false} />);
    const row = screen.getByRole("link", { name: /open artikel ab123/i });
    row.click();
    expect(pushMock).toHaveBeenCalledWith("/voorraad/AB123");
  });

  it("navigates to the artikel detail page when Enter is pressed on a focused row", () => {
    pushMock.mockClear();
    render(<VoorraadPage items={mockItems} page={1} hasMore={false} />);
    const row = screen.getByRole("link", { name: /open artikel ab123/i });
    row.focus();
    row.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    expect(pushMock).toHaveBeenCalledWith("/voorraad/AB123");
  });
});
