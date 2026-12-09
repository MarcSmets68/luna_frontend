import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/http";
import * as api from "@/lib/api/leveranciersprijslijst";
import { Leveranciersprijslijst } from "../leveranciersprijslijst";

vi.mock("@/lib/api/leveranciersprijslijst", () => ({
  getPrijslijstConfig: vi.fn(), getPrijslijstVoorzetsels: vi.fn(),
  previewPrijslijst: vi.fn(), commitPrijslijst: vi.fn(),
}));

const csv = "1;Lamp;15,50;;0;;0012345678901;5;;;\n";
const input = { levnr: 272, voorzetsel: "ABC.", csv };
const supplier = { levnr: 272, voorzetsel: "ABC.", naam: "Lichtleverancier", omschrijving: "" };
const secondSupplier = { ...supplier, levnr: 273, voorzetsel: "DEF." };
const row: api.PrijslijstRegel = {
  regel: 1, artnr: "ABC.1", geselecteerd: true, actie: "update",
  bron: { aprijs: 0 }, voor: { aprijs: 12.5 }, na: { aprijs: 0 },
};

function result(rows: api.PrijslijstRegel[], previewToken = "hash"): api.PrijslijstPreview {
  const selected = rows.filter((item) => item.geselecteerd);
  const fouten = rows.filter((item) => item.actie === "error").length;
  const wijzigingen = selected.filter((item) => item.actie === "create" || item.actie === "update").length;
  return {
    previewToken, items: rows, fouten, wijzigingen, geselecteerd: selected.length, maxCommitRegels: 50,
    kanBevestigen: fouten === 0 && wijzigingen > 0,
  };
}

async function enterCsv() {
  await screen.findByRole("option", { name: "Lichtleverancier · ABC." });
  fireEvent.change(screen.getByLabelText("Leverancier en prefix"), { target: { value: "272:ABC." } });
  fireEvent.change(screen.getByLabelText("CSV-inhoud"), { target: { value: csv } });
}

const checkFile = () => fireEvent.click(screen.getByRole("button", { name: "Prijslijst controleren" }));
const checkSelection = () => fireEvent.click(screen.getByRole("button", { name: "Selectie controleren" }));
const confirmButton = () => screen.queryByRole("button", { name: "Import bevestigen" });

describe("leveranciersprijslijst", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(api.getPrijslijstConfig).mockResolvedValue({ writesEnabled: true, canCommit: true });
    vi.mocked(api.getPrijslijstVoorzetsels).mockResolvedValue({ items: [supplier, secondSupplier], nextAfter: "" });
    vi.mocked(api.previewPrijslijst).mockResolvedValue(result([row]));
    vi.mocked(api.commitPrijslijst).mockResolvedValue({ verwerkt: 1 });
  });

  it("shows rows, field diffs, real zero and validation errors with writes off", async () => {
    vi.mocked(api.getPrijslijstConfig).mockResolvedValue({ writesEnabled: false, canCommit: true });
    vi.mocked(api.previewPrijslijst).mockResolvedValue(result([
      row, { ...row, regel: 2, artnr: "ABC.2", actie: "create", voor: {} },
      { ...row, regel: 3, artnr: "ABC.3", actie: "unchanged", voor: {}, na: {} },
      { ...row, regel: 4, artnr: "ABC.4", actie: "error", voor: {}, na: {}, fout: "Dubbel artikelnummer." },
    ]));
    render(<Leveranciersprijslijst />);
    await enterCsv();
    expect(screen.getByText(/Schrijven staat uit/)).toBeInTheDocument();
    checkFile();
    expect(await screen.findByText("ABC.1")).toBeInTheDocument();
    expect(screen.getByText(/12,5 → 0/)).toBeInTheDocument();
    for (const text of ["Nieuw", "Wijziging", "Ongewijzigd", "Fout", "Dubbel artikelnummer."]) {
      expect(screen.getByText(text)).toBeInTheDocument();
    }
    expect(api.previewPrijslijst).toHaveBeenCalledWith(input);
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(confirmButton()).not.toBeInTheDocument();
  });

  it("searches supplier/prefix pairs and loads the next page", async () => {
    const lookup = vi.mocked(api.getPrijslijstVoorzetsels);
    lookup.mockResolvedValueOnce({ items: [], nextAfter: "" })
      .mockResolvedValueOnce({ items: [supplier], nextAfter: "ABC." })
      .mockResolvedValueOnce({ items: [secondSupplier], nextAfter: "" });
    render(<Leveranciersprijslijst />);
    fireEvent.change(screen.getByLabelText("Zoek leverancier of prefix"), { target: { value: "Licht" } });
    fireEvent.click(screen.getByRole("button", { name: "Zoeken" }));
    fireEvent.click(await screen.findByRole("button", { name: "Meer prefixes" }));
    expect(await screen.findByRole("option", { name: "Lichtleverancier · DEF." })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Lichtleverancier · ABC." })).toBeInTheDocument();
    expect(lookup).toHaveBeenLastCalledWith({ q: "Licht", after: "ABC." });
  });

  it.each([
    {
      encoding: "UTF-8",
      bytes: new TextEncoder().encode("1;Café €;8,5;\r\n"),
      expectedCsv: "1;Café €;8,5;\r\n",
    },
    {
      encoding: "ISO-8859-1",
      bytes: Uint8Array.of(49, 59, 67, 97, 102, 233, 59, 56, 44, 53, 59, 13, 10),
      expectedCsv: "1;Café;8,5;\r\n",
    },
  ])("uploads $encoding CSV text intact for the read-only preview", async ({ bytes, expectedCsv }) => {
    vi.mocked(api.getPrijslijstConfig).mockResolvedValue({ writesEnabled: false, canCommit: true });
    render(<Leveranciersprijslijst />);
    await screen.findByRole("option", { name: "Lichtleverancier · ABC." });
    fireEvent.change(screen.getByLabelText("Leverancier en prefix"), { target: { value: "272:ABC." } });

    const file = new File([Uint8Array.from(bytes)], "leverancier.csv", { type: "text/csv" });
    Object.defineProperty(file, "arrayBuffer", { value: async () => bytes.buffer });
    fireEvent.change(screen.getByLabelText("CSV-bestand"), { target: { files: [file] } });

    await waitFor(() => expect(screen.getByRole("button", { name: "Prijslijst controleren" })).toBeEnabled());
    checkFile();
    expect(api.previewPrijslijst).toHaveBeenCalledWith({ ...input, csv: expectedCsv });
  });

  it("preserves the edited CSV and its preview when a replacement file is too large", async () => {
    render(<Leveranciersprijslijst />);
    await enterCsv();
    checkFile();
    expect(await screen.findByText("ABC.1")).toBeInTheDocument();

    const file = new File([new Uint8Array(2_000_001)], "te-groot.csv", { type: "text/csv" });
    fireEvent.change(screen.getByLabelText("CSV-bestand"), { target: { files: [file] } });

    expect(screen.getByRole("alert")).toHaveTextContent("Het CSV-bestand is groter dan 2 MB.");
    expect(screen.getByLabelText("CSV-inhoud")).toHaveValue(csv);
    expect(screen.getByText("ABC.1")).toBeInTheDocument();
  });

  it("only commits the exact selected request after explicit confirmation", async () => {
    const other = { ...row, regel: 2, artnr: "ABC.2" };
    vi.mocked(api.previewPrijslijst)
      .mockResolvedValueOnce(result([row, other]))
      .mockResolvedValueOnce(result([{ ...row, geselecteerd: false }, other], "chosen-hash"));
    render(<Leveranciersprijslijst />);
    await enterCsv();
    checkFile();
    fireEvent.click(await screen.findByRole("checkbox", { name: "Selecteer regel 2" }));
    expect(confirmButton()).not.toBeInTheDocument();
    checkSelection();
    const button = await screen.findByRole("button", { name: "Import bevestigen" });
    expect(api.commitPrijslijst).not.toHaveBeenCalled();
    fireEvent.click(button);
    expect(await screen.findByText(/Import verwerkt: 1/)).toBeInTheDocument();
    expect(api.commitPrijslijst).toHaveBeenCalledExactlyOnceWith({ ...input, regels: [2], previewToken: "chosen-hash" });
  });

  it.each(["selectie", "leverancier", "CSV"])("invalidates the fingerprint when %s changes", async (change) => {
    render(<Leveranciersprijslijst />);
    await enterCsv();
    checkFile();
    fireEvent.click(await screen.findByRole("checkbox", { name: "Selecteer regel 1" }));
    checkSelection();
    await screen.findByRole("button", { name: "Import bevestigen" });
    if (change === "selectie") fireEvent.click(screen.getByRole("checkbox", { name: "Selecteer regel 1" }));
    if (change === "leverancier") fireEvent.change(screen.getByLabelText("Leverancier en prefix"), { target: { value: "273:DEF." } });
    if (change === "CSV") fireEvent.change(screen.getByLabelText("CSV-inhoud"), { target: { value: csv + "gewijzigd" } });
    expect(confirmButton()).not.toBeInTheDocument();
    expect(api.commitPrijslijst).not.toHaveBeenCalled();
  });

  it("requires a fresh fingerprint after a 409 conflict", async () => {
    vi.mocked(api.commitPrijslijst).mockRejectedValueOnce(new ApiError(409, "Bezette rij"));
    render(<Leveranciersprijslijst />);
    await enterCsv();
    checkFile();
    fireEvent.click(await screen.findByRole("checkbox", { name: "Selecteer regel 1" }));
    checkSelection();
    fireEvent.click(await screen.findByRole("button", { name: "Import bevestigen" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Maak een nieuwe preview");
    expect(confirmButton()).not.toBeInTheDocument();
    vi.mocked(api.previewPrijslijst).mockResolvedValue(result([row], "fresh-hash"));
    checkSelection();
    fireEvent.click(await screen.findByRole("button", { name: "Import bevestigen" }));
    await waitFor(() => expect(api.commitPrijslijst).toHaveBeenLastCalledWith({ ...input, regels: [1], previewToken: "fresh-hash" }));
  });

  it("blocks write retries after an unknown outcome but still permits preview", async () => {
    vi.mocked(api.commitPrijslijst).mockRejectedValueOnce(new TypeError("Offline"));
    render(<Leveranciersprijslijst />);
    await enterCsv();
    checkFile();
    fireEvent.click(await screen.findByRole("checkbox", { name: "Selecteer regel 1" }));
    checkSelection();
    fireEvent.click(await screen.findByRole("button", { name: "Import bevestigen" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Uitkomst onbekend");
    checkFile();
    await waitFor(() => expect(api.previewPrijslijst).toHaveBeenCalledTimes(3));
    expect(confirmButton()).not.toBeInTheDocument();
    expect(api.commitPrijslijst).toHaveBeenCalledTimes(1);
  });
});
