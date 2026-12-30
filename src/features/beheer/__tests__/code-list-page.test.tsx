import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api-client";
import { deleteCodeItem as deleteCodeItemRequest, updateCodeItem as updateCodeItemRequest } from "@/lib/api/codelijsten";
import { downloadBlob } from "@/lib/export/download";
import { createCodeItem, deleteCodeItem, getCodeItems, updateCodeItem } from "../api";
import type { CodeItem, CodeListMetadata } from "../types";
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

  it.each([
    ["metadata", { canDelete: false }, {}],
    ["list response", {}, { canDelete: false }],
  ] as const)("hides delete when disabled by %s without hiding add or edit", async (_, metadata, response) => {
    vi.mocked(getCodeItems).mockResolvedValue({ ...listData(), ...response });
    render(<CodeListPage lists={[{ ...lists[0], ...metadata }]} categories={categories} />);
    expect(await screen.findByRole("button", { name: "Wijzig T+ 7" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Code toevoegen" })).toBeEnabled();
    expect(screen.queryByRole("button", { name: /Verwijder/ })).not.toBeInTheDocument();
  });

  it("renders read-only RAL and NCS codes and searches numeric keys and descriptions", async () => {
    const kleurLak = { key: "kleur-lak", label: "Kleur & Lak" };
    const colorLists: CodeListMetadata[] = [
      { key: "led_ral", keyField: "ral", label: "RAL", category: kleurLak.key, canWrite: false,
        supportsUpdate: false, supportsStandard: false, supportsPassief: false,
        fields: [{ key: "ral", label: "RAL", type: "integer", editable: false },
          { key: "omschrijving", label: "Omschrijving", type: "string", editable: false }] },
      { key: "led_ncs", keyField: "ncs", label: "NCS", category: kleurLak.key, canWrite: true,
        supportsUpdate: false, supportsStandard: false, supportsPassief: false,
        fields: [{ key: "ncs", label: "NCS", type: "string", editable: false },
          { key: "omschrijving", label: "Omschrijving", type: "string", editable: false }] },
    ];
    vi.mocked(getCodeItems).mockImplementation(async (list) => list === "led_ral"
      ? { lijst: list, items: [{ ral: 1000, omschrijving: "Groenbeige" }, { ral: 1001, omschrijving: "Beige" }], total: 2, canWrite: false }
      : { lijst: list, items: [{ ncs: "S 1000-N", omschrijving: "Grijs" }], total: 1, canWrite: true, writable: false });
    render(<CodeListPage lists={colorLists} categories={[kleurLak]} initialCategory="kleur-lak" />);

    expect(await screen.findByText("Groenbeige")).toBeInTheDocument();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "1000" } });
    expect(screen.getByText("Groenbeige")).toBeInTheDocument();
    expect(screen.queryByText("Beige")).not.toBeInTheDocument();
    expect(screen.getByText("Alleen lezen")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /toevoegen|Wijzig|Verwijder/ })).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Codelijst"), { target: { value: "led_ncs" } });
    expect(await screen.findByText("S 1000-N")).toBeInTheDocument();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "grijs" } });
    expect(screen.getByText("S 1000-N")).toBeInTheDocument();
    expect(screen.getByText("Alleen lezen")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /toevoegen|Wijzig|Verwijder/ })).not.toBeInTheDocument();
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

const conditions = { key: "voorwaarden", label: "Voorwaarden & Statussen" };
const p2 = {
  category: conditions.key, canWrite: true, supportsUpdate: true, supportsPassief: false,
};
const terms: CodeListMetadata = {
  ...p2, key: "btermijn", label: "Betalingstermijnen", keyField: "kode", supportsStandard: true,
  fields: [
    { key: "kode", label: "Code", type: "string", editable: false },
    { key: "termijn", label: "Termijn", type: "decimal", min: 0, editable: true },
  ],
};
const notes: CodeListMetadata = {
  ...p2, key: "vwde", label: "Betalingsvoorwaarden (offerte)", keyField: "kode", supportsStandard: true,
  fields: [
    { key: "kode", label: "Code", type: "string", editable: false },
    { key: "opm", label: "Tekst", type: "string[]", maxLength: 2000, arrayLength: 4, multiline: true, editable: true },
  ],
};
const statuses: CodeListMetadata = {
  ...p2, key: "herstelstatus", label: "Herstelstatussen", keyField: "stempel", supportsStandard: false,
  fields: [
    { key: "stempel", label: "Status", type: "string", editable: false },
    { key: "volgnr", label: "Volgorde", type: "integer", editable: true },
    { key: "swVast", label: "Vaste status", type: "boolean", editable: true },
  ],
};

function setupP2(metadata: CodeListMetadata, items: CodeItem[]) {
  vi.resetAllMocks();
  vi.mocked(getCodeItems).mockResolvedValue({ lijst: metadata.key, items, canWrite: true, total: items.length });
  render(<CodeListPage lists={[...lists, metadata]} categories={[...categories, conditions]} />);
  fireEvent.click(screen.getByRole("tab", { name: conditions.label }));
}

describe("P2 code lists", () => {
  it("encodes a spaced stempel once in update and delete URLs", async () => {
    const fetchMock = vi.fn().mockImplementation(async () => new Response("{}"));
    vi.stubGlobal("fetch", fetchMock);
    try {
      await updateCodeItemRequest("herstelstatus", "ZZ TEST P2", { volgnr: 7 });
      await deleteCodeItemRequest("herstelstatus", "ZZ TEST P2");
      expect(fetchMock).toHaveBeenNthCalledWith(1, expect.stringMatching(/\/codes\/herstelstatus\/ZZ%20TEST%20P2$/),
        expect.objectContaining({ method: "PUT", body: '{"volgnr":7}' }));
      expect(fetchMock).toHaveBeenNthCalledWith(2, expect.stringMatching(/\/codes\/herstelstatus\/ZZ%20TEST%20P2$/),
        expect.objectContaining({ method: "DELETE" }));
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("displays, exports and submits decimal values as numbers", async () => {
    setupP2(terms, [{ kode: "30", termijn: 30.99 }]);
    expect(await screen.findByRole("cell", { name: "30.99" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "CSV exporteren" }));
    const [blob] = vi.mocked(downloadBlob).mock.calls[0];
    const csv = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.readAsText(blob);
    });
    expect(csv).toContain("30;30.99");
    fireEvent.click(screen.getByRole("button", { name: "Wijzig 30" }));
    const dialog = await screen.findByRole("dialog");
    const input = within(dialog).getByRole("spinbutton", { name: "Termijn" });
    expect(input).toHaveAttribute("step", "0.01");
    expect(input).toHaveAttribute("min", "0");
    expect(input).toHaveValue(30.99);
    fireEvent.change(input, { target: { value: "-1" } });
    expect(input).toBeInvalid();
    fireEvent.click(within(dialog).getByRole("button", { name: "Opslaan" }));
    expect(updateCodeItem).not.toHaveBeenCalled();
    fireEvent.change(input, { target: { value: "45.00" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Opslaan" }));
    await waitFor(() => expect(updateCodeItem).toHaveBeenCalledWith("btermijn", "30", { termijn: 45 }));
  });

  it("edits four named multiline translations and keeps line breaks in the payload", async () => {
    const text = "Eerste regel\n" + "Tweede regel ".repeat(50).trimEnd();
    setupP2(notes, [{ kode: "NL", opm: [text, "", "", ""] }]);
    expect(await screen.findByText(text.replace(/\s+/g, " "))).toHaveClass("truncate");
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "tweede" } });
    fireEvent.click(screen.getByRole("button", { name: "Wijzig NL" }));
    const dialog = await screen.findByRole("dialog");
    for (const language of ["NL", "FR", "EN", "DE"]) {
      const input = within(dialog).getByRole("textbox", { name: `Tekst ${language}` });
      expect(input.tagName).toBe("TEXTAREA");
      expect(input).toHaveAttribute("maxlength", "2000");
    }
    const translation = "Première ligne\nDeuxième ligne";
    fireEvent.change(within(dialog).getByRole("textbox", { name: "Tekst FR" }), { target: { value: translation } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Opslaan" }));
    await waitFor(() => expect(updateCodeItem).toHaveBeenCalledWith("vwde", "NL", { opm: [text, translation, "", ""] }));
  });

  it("searches by stempel and edits integer fields without sending the key or fixed status", async () => {
    setupP2(statuses, [
      { stempel: "IN HERSTELLING", volgnr: -4, swVast: true },
      { stempel: "ANDERE STATUS", volgnr: 5, swVast: false },
    ]);
    await screen.findByRole("cell", { name: "IN HERSTELLING" });
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "in herstel" } });
    expect(screen.queryByRole("cell", { name: "ANDERE STATUS" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "CSV exporteren" }));
    const [blob] = vi.mocked(downloadBlob).mock.calls[0];
    const csv = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.readAsText(blob);
    });
    expect(csv).toContain("IN HERSTELLING;-4;Ja");
    const remove = screen.getByRole("button", { name: "Verwijder IN HERSTELLING" });
    expect(remove).toBeDisabled();
    expect(remove).toHaveAttribute("title", "Vaste herstelstatus kan niet verwijderd worden.");
    fireEvent.click(remove);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(deleteCodeItem).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Wijzig IN HERSTELLING" }));
    const dialog = within(await screen.findByRole("dialog"));
    expect(dialog.getByRole("textbox", { name: "Status" })).toHaveAttribute("readonly");
    expect(dialog.getByRole("checkbox", { name: "Vaste status" })).toBeChecked();
    expect(dialog.getByRole("checkbox", { name: "Vaste status" })).toBeDisabled();
    const order = dialog.getByRole("spinbutton", { name: "Volgorde" });
    expect(order).toHaveAttribute("step", "1");
    fireEvent.change(order, { target: { value: "6" } });
    fireEvent.click(dialog.getByRole("button", { name: "Opslaan" }));
    await waitFor(() => expect(updateCodeItem).toHaveBeenCalledWith("herstelstatus", "IN HERSTELLING", { volgnr: 6 }));
  });

  it("creates a status from an empty list with a spaced stempel and omits an empty optional number", async () => {
    setupP2(statuses, []);
    expect(await screen.findByText("Deze codelijst is leeg.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Code toevoegen" }));
    const dialog = within(await screen.findByRole("dialog"));
    expect(dialog.getByRole("checkbox", { name: "Vaste status" })).toBeEnabled();
    fireEvent.change(dialog.getByRole("textbox", { name: "Status" }), { target: { value: "NIEUWE STATUS" } });
    fireEvent.click(dialog.getByRole("button", { name: "Opslaan" }));
    await waitFor(() => expect(createCodeItem).toHaveBeenCalledWith("herstelstatus", { stempel: "NIEUWE STATUS", swVast: false }));
  });
});
