import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import FinancieelPage from "@/app/beheer/financieel/page";
import { navItems } from "@/components/layout/nav-items";
import { ApiError } from "@/lib/api-client";
import { createCodeItem, getCodeItems, getCodeLists, updateCodeItem } from "../api";
import { CodelijstenRoute } from "../components/codelijsten-route";
import type { CodeListMetadata } from "../types";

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

const common = {
  category: "financieel", canWrite: true, supportsUpdate: true, supportsPassief: false, supportsStandard: false,
};
const code = { key: "kode", label: "Code", type: "string", editable: false } as const;
const omschr = { key: "omschr", label: "Omschrijving", type: "string", editable: true } as const;
const munt: CodeListMetadata = {
  ...common, key: "munt", label: "Munten",
  fields: [code, { key: "koers", label: "Koers", type: "decimal", exclusiveMin: 0, decimals: 4, editable: true }],
};
const btw: CodeListMetadata = {
  ...common, key: "btw-kode", label: "BTW-codes", canDelete: false,
  fields: [code, { key: "btw", label: "BTW (%)", type: "decimal", min: 0, max: 100, decimals: 2, editable: true }],
};
const rekening: CodeListMetadata = {
  ...common, key: "rekening", label: "Rekeningen", keyField: "reknr",
  fields: [{ key: "reknr", label: "Rekening", type: "integer", min: 0, editable: false }, omschr],
};

async function openFinancieel() {
  const route = FinancieelPage();
  expect(route.type).toBe(CodelijstenRoute);
  render(await CodelijstenRoute(route.props));
}

function submit(dialog: HTMLElement) {
  fireEvent.click(within(dialog).getByRole("button", { name: "Opslaan" }));
}

describe("/beheer/financieel", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("links from Beheer and displays the financial warning and six list options", async () => {
    const others = ["btw-regime", "recupel", "bank"].map((key) => ({ ...common, key, label: key, fields: [code] }));
    vi.mocked(getCodeLists).mockResolvedValue({ lijsten: [btw, munt, rekening, ...others] });
    vi.mocked(getCodeItems).mockResolvedValue({ lijst: "btw-kode", items: [], total: 0, canWrite: false });
    await openFinancieel();
    expect(navItems.find(({ key }) => key === "beheer")?.children).toContainEqual(expect.objectContaining({
      label: "Fiscaal & Financieel", href: "/beheer/financieel",
    }));
    expect(screen.getByRole("heading", { name: "Fiscaal & Financieel" })).toBeInTheDocument();
    expect(screen.getByText(/boekhouding, Peppol-facturen, btw-berekeningen en prijzen/)).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Fiscaal & Financieel" })).toHaveAttribute("aria-selected", "true");
    expect(Array.from(screen.getByRole<HTMLSelectElement>("combobox", { name: "Codelijst" }).options, (option) => option.value))
      .toEqual(["btw-kode", "munt", "rekening", "btw-regime", "recupel", "bank"]);
    expect(await screen.findByText("Deze codelijst is leeg.")).toBeInTheDocument();
  });

  it("explains missing read permissions when metadata omits financial lists", async () => {
    vi.mocked(getCodeLists).mockResolvedValue({ lijsten: [{ ...btw, category: "voorwaarden" }] });
    await openFinancieel();
    expect(screen.getByRole("alert")).toHaveTextContent("Alleen Directie/Beheer en Facturatie hebben leestoegang.");
    expect(getCodeItems).not.toHaveBeenCalled();
  });

  it("explains missing read permissions when metadata returns 403", async () => {
    vi.mocked(getCodeLists).mockRejectedValue(new ApiError(403, "Forbidden"));
    await openFinancieel();
    expect(screen.getByRole("alert")).toHaveTextContent("Alleen Directie/Beheer en Facturatie hebben leestoegang.");
  });

  it("explains missing read permissions when list loading returns 403", async () => {
    vi.mocked(getCodeLists).mockResolvedValue({ lijsten: [munt] });
    vi.mocked(getCodeItems).mockRejectedValue(new ApiError(403, "Forbidden"));
    await openFinancieel();
    expect(await screen.findByRole("alert")).toHaveTextContent("Alleen Directie/Beheer en Facturatie hebben leestoegang.");
  });

  it("keeps currency rates at four decimals and rejects missing, zero, or over-precise rates", async () => {
    vi.mocked(getCodeLists).mockResolvedValue({ lijsten: [munt] });
    vi.mocked(getCodeItems).mockResolvedValue({ lijst: "munt", items: [], total: 0, canWrite: true });
    await openFinancieel();
    fireEvent.click(await screen.findByRole("button", { name: "Code toevoegen" }));
    const dialog = screen.getByRole("dialog");
    const koers = within(dialog).getByRole("spinbutton", { name: "Koers" });
    expect(koers).toHaveAttribute("step", "0.0001");
    fireEvent.change(within(dialog).getByRole("textbox", { name: "Code" }), { target: { value: "ZP5" } });
    submit(dialog);
    expect(within(dialog).getByRole("alert")).toHaveTextContent("Geef een koers op.");
    for (const [value, message] of [["0", "koers moet groter zijn dan 0."], ["1.23456", "koers mag maximaal 4 decimalen hebben."]]) {
      fireEvent.change(koers, { target: { value } });
      submit(dialog);
      expect(within(dialog).getByRole("alert")).toHaveTextContent(message);
    }
    expect(createCodeItem).not.toHaveBeenCalled();
    fireEvent.change(koers, { target: { value: "1.2345" } });
    submit(dialog);
    await waitFor(() => expect(createCodeItem).toHaveBeenCalledWith("munt", { kode: "ZP5", koers: 1.2345 }));
  });

  it("hides VAT code delete but permits edits up to 100 percent", async () => {
    vi.mocked(getCodeLists).mockResolvedValue({ lijsten: [btw] });
    vi.mocked(getCodeItems).mockResolvedValue({ lijst: "btw-kode", items: [{ kode: "Z", btw: 21 }], total: 1, canWrite: true });
    await openFinancieel();
    fireEvent.click(await screen.findByRole("button", { name: "Wijzig Z" }));
    expect(screen.queryByRole("button", { name: "Verwijder Z" })).not.toBeInTheDocument();
    const dialog = screen.getByRole("dialog");
    const percentage = within(dialog).getByRole("spinbutton", { name: "BTW (%)" });
    expect(percentage).toHaveAttribute("max", "100");
    fireEvent.change(percentage, { target: { value: "100.01" } });
    submit(dialog);
    expect(within(dialog).getByRole("alert")).toHaveTextContent("btw mag maximaal 100 zijn.");
    expect(updateCodeItem).not.toHaveBeenCalled();
    fireEvent.change(percentage, { target: { value: "100" } });
    submit(dialog);
    await waitFor(() => expect(updateCodeItem).toHaveBeenCalledWith("btw-kode", "Z", { btw: 100 }));
  });

  it("submits integer keys as numbers on create and uses a string item key on edit", async () => {
    vi.mocked(getCodeLists).mockResolvedValue({ lijsten: [rekening] });
    vi.mocked(getCodeItems).mockResolvedValue({ lijst: "rekening", items: [{ reknr: 987654, omschr: "Test" }], total: 1, canWrite: true });
    await openFinancieel();
    fireEvent.click(await screen.findByRole("button", { name: "Code toevoegen" }));
    let dialog = screen.getByRole("dialog");
    const input = within(dialog).getByRole("spinbutton", { name: "Rekening" });
    expect(input).toHaveAttribute("step", "1");
    fireEvent.change(input, { target: { value: "12.5" } });
    submit(dialog);
    expect(within(dialog).getByRole("alert")).toHaveTextContent("reknr moet een geldig geheel getal zijn.");
    expect(createCodeItem).not.toHaveBeenCalled();
    fireEvent.change(input, { target: { value: "987655" } });
    submit(dialog);
    await waitFor(() => expect(createCodeItem).toHaveBeenCalledWith("rekening", { reknr: 987655, omschr: "" }));
    fireEvent.click(await screen.findByRole("button", { name: "Wijzig 987654" }));
    dialog = screen.getByRole("dialog");
    expect(within(dialog).getByRole("spinbutton", { name: "Rekening" })).toHaveAttribute("readonly");
    fireEvent.change(within(dialog).getByRole("textbox", { name: "Omschrijving" }), { target: { value: "Gewijzigd" } });
    submit(dialog);
    await waitFor(() => expect(updateCodeItem).toHaveBeenCalledWith("rekening", "987654", { omschr: "Gewijzigd" }));
  });

  it("shows Alleen lezen and hides all mutations for Facturatie without admin access", async () => {
    vi.mocked(getCodeLists).mockResolvedValue({ lijsten: [{ ...rekening, canWrite: false }] });
    vi.mocked(getCodeItems).mockResolvedValue({ lijst: "rekening", items: [{ reknr: 987654 }], total: 1, canWrite: false });
    await openFinancieel();
    expect(await screen.findByText("Alleen lezen")).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "987654" })).toBeInTheDocument();
    for (const name of ["Code toevoegen", "Wijzig 987654", "Verwijder 987654"]) {
      expect(screen.queryByRole("button", { name })).not.toBeInTheDocument();
    }
  });
});
