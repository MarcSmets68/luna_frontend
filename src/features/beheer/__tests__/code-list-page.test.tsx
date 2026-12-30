import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api-client";
import { downloadBlob } from "@/lib/export/download";
import { createCodeItem, deleteCodeItem, getCodeItems, updateCodeItem } from "../api";
import type { CodeListMetadata } from "../types";
import { CodeListPage } from "../components/code-list-page";

vi.mock("../api", () => ({
  getCodeItems: vi.fn(),
  createCodeItem: vi.fn(),
  updateCodeItem: vi.fn(),
  deleteCodeItem: vi.fn(),
}));
vi.mock("@/lib/export/download", () => ({ downloadBlob: vi.fn() }));

const categories = [
  { key: "klant-verkoop", label: "Klant & Verkoop" },
  { key: "artikelen-projecten", label: "Artikelen & Projecten" },
];
const lists: CodeListMetadata[] = [
  {
    key: "aanspreking", label: "Aansprekingen", category: categories[0].key, canWrite: true,
    supportsUpdate: true, supportsStandard: true, supportsPassief: false,
    fields: [
      { key: "kode", label: "Code", type: "string", maxLength: 5, editable: false },
      { key: "omschr", label: "Omschrijving", type: "string", editable: true },
      { key: "vomschr", label: "Vertaling", type: "string[]", arrayLength: 4, editable: true },
      { key: "standaard", label: "Standaard", type: "boolean", editable: true },
    ],
  },
  {
    key: "proj_type", label: "Projecttypes", category: categories[1].key, canWrite: true,
    supportsUpdate: false, supportsStandard: false, supportsPassief: false,
    fields: [{ key: "kode", label: "Code", type: "string", editable: false }],
  },
];
const item = { kode: "T+ 7", omschr: "Mevrouw", vomschr: ["Madame", "", "", ""], standaard: true };
const second = { kode: "DHR", omschr: "De heer", vomschr: ["Monsieur", "", "", ""], standaard: false };

const listData = (items = [item, second], canWrite = true) => ({ lijst: "aanspreking", items, total: items.length, canWrite });

function setup() {
  render(<CodeListPage lists={lists} categories={categories} />);
}

describe("CodeListPage", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(getCodeItems).mockResolvedValue(listData());
  });

  it("renders codes and badges and searches translated descriptions case-insensitively", async () => {
    setup();
    expect(await screen.findByText("Mevrouw")).toBeInTheDocument();
    expect(screen.getByText("Standaard", { selector: "span" })).toBeInTheDocument();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "MADA" } });
    expect(screen.queryByText("De heer")).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "zzzz" } });
    expect(screen.getByText(/Geen codes gevonden/)).toBeInTheDocument();
  });

  it("shows read-only access from the list response while allowing export", async () => {
    vi.mocked(getCodeItems).mockResolvedValue(listData([item], false));
    setup();
    expect(await screen.findByText("Alleen lezen")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Code toevoegen" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Wijzig|Verwijder/ })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "CSV exporteren" })).toBeEnabled();
  });

  it("switches categories and does not offer editing for project types", async () => {
    vi.mocked(getCodeItems).mockImplementation(async (list) => list === "proj_type"
      ? { lijst: list, items: [{ kode: "Renovatie" }], total: 1, canWrite: true } : listData());
    setup();
    fireEvent.click(screen.getByRole("tab", { name: "Artikelen & Projecten" }));
    expect(await screen.findByText("Renovatie")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Wijzig Renovatie" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Verwijder Renovatie" })).toBeInTheDocument();
  });

  it("creates a code with the complete translation array", async () => {
    vi.mocked(createCodeItem).mockResolvedValue(item);
    setup();
    fireEvent.click(await screen.findByRole("button", { name: "Code toevoegen" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Code"), { target: { value: "NIEUW" } });
    fireEvent.change(within(dialog).getByLabelText("Vertaling 2"), { target: { value: "Bonjour" } });
    fireEvent.click(within(dialog).getByRole("checkbox", { name: "Standaard" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Opslaan" }));
    await waitFor(() => expect(createCodeItem).toHaveBeenCalledWith("aanspreking", {
      kode: "NIEUW", omschr: "", vomschr: ["", "Bonjour", "", ""], standaard: true,
    }));
    expect(await screen.findByText("Code opgeslagen.")).toBeInTheDocument();
  });

  it("edits a code without sending the immutable key", async () => {
    vi.mocked(updateCodeItem).mockResolvedValue(item);
    setup();
    fireEvent.click(await screen.findByRole("button", { name: "Wijzig T+ 7" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByLabelText("Code")).toHaveAttribute("readonly");
    fireEvent.change(within(dialog).getByLabelText("Omschrijving"), { target: { value: "Mevr." } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Opslaan" }));
    await waitFor(() => expect(updateCodeItem).toHaveBeenCalledWith("aanspreking", "T+ 7", {
      omschr: "Mevr.",
    }));
  });

  it("keeps a referenced code visible and shows the backend conflict in the confirmation", async () => {
    const message = "De code is in gebruik in: klant, klant-contact.";
    vi.mocked(deleteCodeItem).mockRejectedValue(new ApiError(409, message, message));
    setup();
    fireEvent.click(await screen.findByRole("button", { name: "Verwijder T+ 7" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Verwijderen" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(message);
    expect(screen.getByText("Mevrouw")).toBeInTheDocument();
  });

  it("refreshes the list after confirming a delete", async () => {
    vi.mocked(deleteCodeItem).mockResolvedValue({ deleted: true });
    vi.mocked(getCodeItems).mockResolvedValueOnce(listData([item])).mockResolvedValue(listData([]));
    setup();
    fireEvent.click(await screen.findByRole("button", { name: "Verwijder T+ 7" }));
    fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Verwijderen" }));
    expect(await screen.findByText("Deze codelijst is leeg.")).toBeInTheDocument();
    expect(deleteCodeItem).toHaveBeenCalledWith("aanspreking", "T+ 7");
  });

  it("downloads the filtered CSV and announces it", async () => {
    setup();
    await screen.findByText("Mevrouw");
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "madame" } });
    fireEvent.click(screen.getByRole("button", { name: "CSV exporteren" }));
    expect(downloadBlob).toHaveBeenCalledWith(expect.any(Blob), "aanspreking.csv");
    const [blob] = vi.mocked(downloadBlob).mock.calls[0];
    const csv = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.readAsText(blob);
    });
    expect(csv).toContain("Vertaling 1;Vertaling 2;Vertaling 3;Vertaling 4");
    expect(csv).toContain("T+ 7;Mevrouw;Madame");
    expect(csv).not.toContain("DHR");
    expect(screen.getByRole("status")).toHaveTextContent("CSV gedownload: aanspreking.csv");
  });
});
