import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import DocumenttekstenPage from "@/app/beheer/documentteksten/page";
import RegioTalenPage from "@/app/beheer/regio-talen/page";
import { navItems } from "@/components/layout/nav-items";
import { deleteCodeItem as deleteRequest, getCodeItem, updateCodeItem as updateRequest } from "@/lib/api/codelijsten";
import { createCodeItem, deleteCodeItem, getCodeItems, getCodeLists, updateCodeItem } from "../api";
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
  deleteCodeItem: vi.fn(),
}));

function field(key: string, label: string, overrides: Partial<CodeListField> = {}): CodeListField {
  return { key, label, type: "string", editable: true, ...overrides };
}

function list(key: string, category: string, fields: CodeListField[], overrides: Partial<CodeListMetadata> = {}): CodeListMetadata {
  return { key, label: key, category, fields, canWrite: true, supportsUpdate: true, supportsStandard: false,
    supportsPassief: false, ...overrides };
}

const regio = "regio-talen";
const docs = "documentteksten";
const code = field("kode", "Code", { editable: false });
const taal = field("taal", "Taal", { editable: false });
const post = list("post", regio, [
  field("postnr", "Postcode", { editable: false }), field("land", "Land", { editable: false }), field("stad", "Stad"),
], { keyField: "postnr", keyFields: ["land", "postnr"] });
const aanmaan = list("aanmaan", docs, [
  code, taal, field("tekst1", "Tekst 1", { multiline: true }),
], { keyFields: ["kode", "taal"] });
const mail = list("mail_tekst", docs, [
  field("omschr", "Omschrijving", { editable: false }),
  field("titel", "Titel", { type: "string[]", arrayLength: 4 }),
  field("opm", "Tekst", { type: "string[]", arrayLength: 4, multiline: true }),
], { keyField: "omschr", canDelete: false });

async function openCategory(metadata: CodeListMetadata, items: CodeItem[], canWrite = metadata.canWrite) {
  vi.mocked(getCodeLists).mockResolvedValue({ lijsten: [metadata] });
  vi.mocked(getCodeItems).mockResolvedValue({ lijst: metadata.key, items, total: items.length, canWrite });
  const route = metadata.category === regio ? RegioTalenPage() : DocumenttekstenPage();
  expect(route.type).toBe(CodelijstenRoute);
  render(await CodelijstenRoute(route.props));
}

function submit(label = "Opslaan") {
  fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: label }));
}

describe("P6 codelijsten", () => {
  beforeEach(() => { vi.resetAllMocks(); });

  it("links both Beheer routes and selects the category of the dedicated page", async () => {
    const children = navItems.find(({ key }) => key === "beheer")?.children;
    expect(children).toEqual(expect.arrayContaining([
      { key: "beheer-regio-talen", label: "Regio & Talen", href: "/beheer/regio-talen", available: true },
      { key: "beheer-documentteksten", label: "Documentteksten", href: "/beheer/documentteksten", available: true },
    ]));
    expect(RegioTalenPage().props.initialCategory).toBe(regio);
    expect(DocumenttekstenPage().props.initialCategory).toBe(docs);
    await openCategory(post, []);
    expect(screen.getByRole("heading", { name: "Regio & Talen" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Regio & Talen" })).toHaveAttribute("aria-selected", "true");
    expect(await screen.findByText("Deze codelijst is leeg.")).toBeInTheDocument();
  });

  it.each<{
    metadata: CodeListMetadata; item: CodeItem; other: CodeItem; labels: string[]; values: string[];
    mutable: string; mutableLabel: string; updated: string;
  }>([
    { metadata: post, item: { land: "BE", postnr: "Z+ /&=%", stad: "" },
      other: { land: "FR", postnr: "Z+ /&=%", stad: "" }, labels: ["Land", "Postcode"], values: ["BE", "Z+ /&=%"],
      mutable: "stad", mutableLabel: "Stad", updated: "Teststad" },
    { metadata: aanmaan, item: { kode: "P6", taal: "N", tekst1: "" },
      other: { kode: "P6", taal: "F", tekst1: "" }, labels: ["Code", "Taal"], values: ["P6", "N"],
      mutable: "tekst1", mutableLabel: "Tekst 1", updated: "Regel 1\nRegel 2" },
  ])("creates, edits and deletes by both $metadata.key keys", async ({ metadata, item, other, labels, values, mutable, mutableLabel, updated }) => {
    vi.mocked(createCodeItem).mockResolvedValue(item);
    vi.mocked(updateCodeItem).mockResolvedValue({ ...item, [mutable]: updated });
    vi.mocked(deleteCodeItem).mockResolvedValue({ deleted: true });
    await openCategory(metadata, [item, other]);
    const keyLabel = values.join(" · ");
    for (const label of labels) expect(await screen.findByRole("columnheader", { name: label })).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /^Wijzig / })).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: "Code toevoegen" }));
    let dialog = within(screen.getByRole("dialog"));
    const inputs = labels.map((label) => dialog.getByRole("textbox", { name: label }));
    for (const input of inputs) expect(input).toBeRequired();
    fireEvent.change(inputs[0], { target: { value: values[0] } });
    submit();
    expect(dialog.getByRole("alert")).toHaveTextContent(labels[1]);
    expect(createCodeItem).not.toHaveBeenCalled();
    fireEvent.change(inputs[1], { target: { value: values[1] } });
    submit();
    await waitFor(() => expect(createCodeItem).toHaveBeenCalledWith(metadata.key, item));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    fireEvent.click(await screen.findByRole("button", { name: `Wijzig ${keyLabel}` }));
    dialog = within(screen.getByRole("dialog"));
    for (const label of labels) expect(dialog.getByRole("textbox", { name: label })).toHaveAttribute("readonly");
    const editor = dialog.getByRole("textbox", { name: mutableLabel });
    if (metadata === aanmaan) expect(editor.tagName).toBe("TEXTAREA");
    fireEvent.change(editor, { target: { value: updated } });
    submit();
    await waitFor(() => expect(updateCodeItem).toHaveBeenCalledWith(metadata.key, values, { [mutable]: updated }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    fireEvent.click(await screen.findByRole("button", { name: `Verwijder ${keyLabel}` }));
    expect(screen.getByRole("dialog")).toHaveTextContent(keyLabel);
    submit("Verwijderen");
    await waitFor(() => expect(deleteCodeItem).toHaveBeenCalledWith(metadata.key, values));
  });

  it.each([
    { name: "post", values: ["BE", "Z+ /&=%"], encoded: "%5B%22BE%22%2C%22Z%2B%20%2F%26%3D%25%22%5D" },
    { name: "aanmaan", values: ["P6", "N"], encoded: "%5B%22P6%22%2C%22N%22%5D" },
  ])("encodes $name keys exactly once in detail, update and delete URLs", async ({ name, values, encoded }) => {
    const fetchMock = vi.fn().mockImplementation(async () => new Response("{}"));
    vi.stubGlobal("fetch", fetchMock);
    try {
      await getCodeItem(name, values);
      await updateRequest(name, values, { omschr: "Test" });
      await deleteRequest(name, values);
      expect(fetchMock).toHaveBeenCalledTimes(3);
      for (const [index, method] of ["GET", "PUT", "DELETE"].entries()) {
        const [url, init] = fetchMock.mock.calls[index];
        expect(new URL(url, "http://localhost").pathname).toMatch(new RegExp(`/codes/${name}$`));
        expect(new URL(url, "http://localhost").search).toBe(`?kode=${encoded}`);
        expect(init.method).toBe(method);
      }
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("resets an existing postcode accounting code to zero when cleared", async () => {
    const item = { land: "BE", postnr: "P6", stad: "Teststad", boekhouding: 42 };
    const metadata = { ...post, fields: [...post.fields,
      field("boekhouding", "Boekhoudcode", { type: "integer", min: 0, max: 9999 })] };
    vi.mocked(updateCodeItem).mockResolvedValue({ ...item, boekhouding: 0 });
    await openCategory(metadata, [item]);
    fireEvent.click(await screen.findByRole("button", { name: "Wijzig BE · P6" }));
    const dialog = within(screen.getByRole("dialog"));
    const accountingCode = dialog.getByRole("spinbutton", { name: "Boekhoudcode" });
    expect(accountingCode).toHaveValue(42);
    expect(dialog.getByRole("button", { name: "Opslaan" })).toBeDisabled();

    fireEvent.change(accountingCode, { target: { value: "-1" } });
    submit();
    expect(dialog.getByRole("alert")).toHaveTextContent("boekhouding moet minimaal 0 zijn.");
    expect(updateCodeItem).not.toHaveBeenCalled();

    fireEvent.change(accountingCode, { target: { value: "" } });
    submit();
    await waitFor(() => expect(updateCodeItem).toHaveBeenCalledWith("post", ["BE", "P6"], { boekhouding: 0 }));
  });

  it.each([
    ["vakantie", "N", "opm", "Tekst"],
    ["privacy", "F", "opm", "Tekst"],
    ["verkvwde", "X", "tekst-nl", "Tekst NL"],
  ])("only edits the fixed %s row with a multiline PUT", async (name, value, fieldName, label) => {
    const key = name === "verkvwde" ? code : taal;
    const item = { [key.key]: value, [fieldName]: "" };
    const metadata = list(name, docs, [key, field(fieldName, label, { multiline: true })],
      { keyField: key.key, canCreate: false, canDelete: false });
    vi.mocked(updateCodeItem).mockResolvedValue(item);
    await openCategory(metadata, [item]);
    expect(screen.getByRole("heading", { name: "Documentteksten" })).toBeInTheDocument();
    fireEvent.click(await screen.findByRole("button", { name: `Wijzig ${value}` }));
    expect(screen.queryByRole("button", { name: `Verwijder ${value}` })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Code toevoegen" })).not.toBeInTheDocument();
    if (name !== "vakantie") expect(screen.getByText(/Alleen Directie\/Beheer/)).toBeInTheDocument();
    const editor = within(screen.getByRole("dialog")).getByRole("textbox", { name: label });
    expect(editor.tagName).toBe("TEXTAREA");
    fireEvent.change(editor, { target: { value: "Eerste regel\nTweede regel" } });
    submit();
    await waitFor(() => expect(updateCodeItem).toHaveBeenCalledWith(name, value, { [fieldName]: "Eerste regel\nTweede regel" }));
    expect(createCodeItem).not.toHaveBeenCalled();
    expect(deleteCodeItem).not.toHaveBeenCalled();
  });

  it("renders mail translations for Directie/Beheer without offering delete", async () => {
    const item = { omschr: "P6 mail", titel: ["NL", "FR", "", ""], opm: ["", "", "", ""] };
    vi.mocked(updateCodeItem).mockResolvedValue(item);
    await openCategory(mail, [item]);
    expect(await screen.findByRole("button", { name: "Code toevoegen" })).toBeInTheDocument();
    expect(screen.getByText(/Alleen Directie\/Beheer kan mailteksten/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Verwijder P6 mail" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Wijzig P6 mail" }));
    const dialog = within(screen.getByRole("dialog"));
    for (const language of ["NL", "FR", "EN", "DE"]) {
      expect(dialog.getByRole("textbox", { name: `Titel ${language}` }).tagName).toBe("INPUT");
      expect(dialog.getByRole("textbox", { name: `Tekst ${language}` }).tagName).toBe("TEXTAREA");
    }
    fireEvent.change(dialog.getByRole("textbox", { name: "Tekst DE" }), { target: { value: "Zeile 1\nZeile 2" } });
    submit();
    await waitFor(() => expect(updateCodeItem).toHaveBeenCalledWith("mail_tekst", "P6 mail", { opm: ["", "", "", "Zeile 1\nZeile 2"] }));
  });

  it.each([[false, true], [true, false]])("disables mail writes when metadata=%s and list=%s", async (metadataCanWrite, listCanWrite) => {
    await openCategory({ ...mail, canWrite: metadataCanWrite }, [{ omschr: "P6 mail" }], listCanWrite);
    expect(await screen.findByText("Alleen lezen")).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "P6 mail" })).toBeInTheDocument();
    for (const name of ["Code toevoegen", "Wijzig P6 mail", "Verwijder P6 mail"]) {
      expect(screen.queryByRole("button", { name })).not.toBeInTheDocument();
    }
  });

  it.each([["offerte_tekst", "tekst", "bruto_intro"], ["tekst", "omschr", "opm"]])(
    "edits all four translations of %s via textareas", async (name, key, fieldName) => {
      const metadata = list(name, docs, [
        field(key, "Code", { editable: false }),
        field(fieldName, "Tekst", { type: "string[]", arrayLength: 4, multiline: true }),
      ], { keyField: key });
      await openCategory(metadata, [{ [key]: "P6", [fieldName]: ["NL", "FR", "EN", "DE"] }]);
      fireEvent.click(await screen.findByRole("button", { name: "Wijzig P6" }));
      const dialog = within(screen.getByRole("dialog"));
      for (const language of ["NL", "FR", "EN", "DE"]) {
        const editor = dialog.getByRole("textbox", { name: `Tekst ${language}` });
        expect(editor.tagName).toBe("TEXTAREA");
        expect(editor).toHaveValue(language);
      }
    },
  );

  it.each(["land", "taal"])("warns that %s deletion is unavailable until the database phase", async (name) => {
    const metadata = list(name, regio, [code, field("omschr", "Omschrijving")], { canDelete: false });
    await openCategory(metadata, [{ kode: "N", omschr: "Synthetisch" }]);
    expect(await screen.findByRole("button", { name: "Wijzig N" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Code toevoegen" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Verwijder N" })).not.toBeInTheDocument();
    expect(screen.getByText(/verwijderen is uitgeschakeld tot de databasefase/)).toBeInTheDocument();
  });
});
