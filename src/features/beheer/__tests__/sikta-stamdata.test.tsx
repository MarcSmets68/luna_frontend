import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import SiktaStamdataPage from "@/app/beheer/sikta/page";
import { navItems } from "@/components/layout/nav-items";
import { getCodeItem, updateCodeItem as updateRequest } from "@/lib/api/codelijsten";
import { createCodeItem, getCodeItems, getCodeLists, updateCodeItem } from "../api";
import { CodelijstenRoute } from "../components/codelijsten-route";
import type { CodeItem, CodeListField, CodeListMetadata } from "../types";

vi.mock("next/navigation", () => ({ unstable_rethrow: vi.fn() }));
vi.mock("@/components/layout/app-shell", () => ({
  AppShell: ({ children }: { children: ReactNode }) => <main>{children}</main>,
}));
vi.mock("../api", () => ({
  getCodeLists: vi.fn(),
  getCodeItems: vi.fn(),
  createCodeItem: vi.fn(),
  updateCodeItem: vi.fn(),
}));

const textField = (key: string, label: string, maxLength: number, editable = false): CodeListField =>
  ({ key, label, maxLength, type: "string", editable });
const waarde = textField("waarde", "Code", 4);
const type = textField("SiktaType", "Type", 4);
const artnr = textField("artnr", "Artikel", 50, true);
const montage = { ...textField("montagewaarde", "Montage", 4), createOnly: true, requiredOnCreate: true };

function list(key: string, label: string, keys: CodeListField[], other: CodeListField[]): CodeListMetadata {
  return { key, label, category: "sikta", keyField: keys[0].key, keyFields: keys.map((field) => field.key),
    fields: [...keys, ...other], canWrite: true, canDelete: false, supportsUpdate: true,
    supportsPassief: false, supportsStandard: false };
}

const filters = list("siktafilters", "Sikta filters", [waarde, type, textField("IPwaarde", "IP-waarde", 4)], [artnr]);
const extra = list("siktaextra", "Sikta extra montageonderdelen", [waarde, type], [montage, artnr]);
const spot = list("siktaspot", "Sikta spotcodes", [textField("categorie", "Categorie", 10), waarde], [
  textField("omschr", "Omschrijving", 40, true),
  { key: "UniekNr", label: "Uniek nummer", editable: false, type: "integer" },
]);

async function openSikta(metadata: CodeListMetadata, items: CodeItem[]) {
  vi.mocked(getCodeLists).mockResolvedValue({ lijsten: [metadata] });
  vi.mocked(getCodeItems).mockResolvedValue({ lijst: metadata.key, items, total: items.length,
    canWrite: metadata.canWrite, canDelete: false });
  render(await CodelijstenRoute(SiktaStamdataPage().props));
  if (items.length > 0) await screen.findByRole("table", { name: metadata.label });
  else await screen.findByText("Deze codelijst is leeg.");
}

function openDialog(name: string) {
  fireEvent.click(screen.getByRole("button", { name }));
  return within(screen.getByRole("dialog"));
}

describe("P8 Sikta-stamdata", () => {
  beforeEach(() => vi.resetAllMocks());

  it("links the management route and shows the selected Sikta category with no codes", async () => {
    expect(navItems.find(({ key }) => key === "beheer")?.children).toContainEqual(
      { key: "beheer-sikta", label: "Sikta-stamdata", href: "/beheer/sikta", available: true },
    );
    await openSikta(filters, []);
    expect(screen.getByRole("heading", { name: "Sikta-stamdata" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Sikta-stamdata" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("Deze codelijst is leeg.")).toBeInTheDocument();
  });

  it("uses the full immutable filter key and shows why deletion is disabled", async () => {
    const first = { waarde: "F1", SiktaType: "S40", IPwaarde: "20", artnr: "" };
    const second = { ...first, IPwaarde: "65" };
    vi.mocked(updateCodeItem).mockResolvedValue({ ...second, artnr: "TEST-ART" });
    await openSikta(filters, [first, second]);
    expect(screen.getByText("Sikta-stamdata verwijderen is uitgeschakeld tot de databasefase.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Verwijder/ })).not.toBeInTheDocument();
    const dialog = openDialog("Wijzig F1 · S40 · 65");
    for (const label of ["Code", "Type", "IP-waarde"]) {
      expect(dialog.getByRole("textbox", { name: label })).toHaveAttribute("readonly");
    }
    fireEvent.change(dialog.getByRole("textbox", { name: "Artikel" }), { target: { value: "TEST-ART" } });
    fireEvent.click(dialog.getByRole("button", { name: "Opslaan" }));
    await waitFor(() => expect(updateCodeItem).toHaveBeenCalledWith(filters.key, ["F1", "S40", "65"], { artnr: "TEST-ART" }));
  });

  it("encodes the ordered three-part key exactly once for detail and update", async () => {
    const fetchMock = vi.fn().mockImplementation(async () => new Response("{}"));
    vi.stubGlobal("fetch", fetchMock);
    try {
      const key = ["F+1", "S/40", "6&5"];
      await getCodeItem(filters.key, key);
      await updateRequest(filters.key, key, { artnr: "TEST-ART" });
      expect(fetchMock).toHaveBeenCalledTimes(2);
      for (const [index, method] of ["GET", "PUT"].entries()) {
        const [url, init] = fetchMock.mock.calls[index];
        const parsed = new URL(url, "http://localhost");
        expect(parsed.pathname).toMatch(/\/codes\/siktafilters$/);
        expect(parsed.search).toBe("?kode=%5B%22F%2B1%22%2C%22S%2F40%22%2C%226%265%22%5D");
        expect(init.method).toBe(method);
      }
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("requires montagewaarde on create and omits it on update", async () => {
    const item = { waarde: "EX", SiktaType: "S40", montagewaarde: "M1", artnr: "" };
    vi.mocked(createCodeItem).mockResolvedValue(item);
    vi.mocked(updateCodeItem).mockResolvedValue({ ...item, artnr: "TEST-ART" });
    await openSikta(extra, [item]);
    const create = openDialog("Code toevoegen");
    fireEvent.change(create.getByRole("textbox", { name: "Code" }), { target: { value: "EX" } });
    fireEvent.change(create.getByRole("textbox", { name: "Type" }), { target: { value: "S40" } });
    const montageInput = create.getByRole("textbox", { name: "Montage" });
    expect(montageInput).toBeRequired();
    fireEvent.click(create.getByRole("button", { name: "Opslaan" }));
    expect(create.getByRole("alert")).toHaveTextContent("Geef een waarde op voor Montage.");
    expect(createCodeItem).not.toHaveBeenCalled();
    fireEvent.change(montageInput, { target: { value: "M1" } });
    fireEvent.click(create.getByRole("button", { name: "Opslaan" }));
    await waitFor(() => expect(createCodeItem).toHaveBeenCalledWith(extra.key, item));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await screen.findByRole("button", { name: "Wijzig EX · S40" });
    const edit = openDialog("Wijzig EX · S40");
    expect(edit.queryByRole("textbox", { name: "Montage" })).not.toBeInTheDocument();
    fireEvent.change(edit.getByRole("textbox", { name: "Artikel" }), { target: { value: "TEST-ART" } });
    fireEvent.click(edit.getByRole("button", { name: "Opslaan" }));
    await waitFor(() => expect(updateCodeItem).toHaveBeenCalledWith(extra.key, ["EX", "S40"], { artnr: "TEST-ART" }));
  });

  it("displays UniekNr without exposing it in create or edit", async () => {
    await openSikta(spot, [{ categorie: "Type", waarde: "S40", omschr: "Test", UniekNr: 123 }]);
    expect(screen.getByRole("columnheader", { name: "Uniek nummer" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "123" })).toBeInTheDocument();
    const create = openDialog("Code toevoegen");
    expect(create.queryByLabelText("Uniek nummer")).not.toBeInTheDocument();
    fireEvent.click(create.getByRole("button", { name: "Annuleren" }));
    const edit = openDialog("Wijzig Type · S40");
    expect(edit.queryByLabelText("Uniek nummer")).not.toBeInTheDocument();
  });

  it("shows existing codes without mutation controls when canWrite is false", async () => {
    await openSikta({ ...spot, canWrite: false }, [{ categorie: "Type", waarde: "S40", UniekNr: 123 }]);
    expect(screen.getByRole("cell", { name: "123" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Code toevoegen" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Wijzig|^Verwijder/ })).not.toBeInTheDocument();
  });
});
