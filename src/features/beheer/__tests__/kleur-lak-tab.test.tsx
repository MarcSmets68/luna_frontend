import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api-client";
import { afwerkingen, laktechnieken, qcControlepunten, technieklever } from "@/lib/api/kleur-lak-beheer";
import { CodeListPage } from "../components/code-list-page";

vi.mock("@/lib/api/kleur-lak-beheer", async (importOriginal) => {
  const api = await importOriginal<typeof import("@/lib/api/kleur-lak-beheer")>();
  const resource = () => ({ list: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn() });
  return { ...api, afwerkingen: resource(), laktechnieken: resource(), technieklever: resource(), qcControlepunten: resource() };
});

const categories = [{ key: "kleur-lak", label: "Kleur & Lak" }];
const afwerking = { kleursoort: "RAL", kode: "MAT", omschr: "Mat", standaard: false };
const techniek = { kode: "POED", kleurafwerking: "MAT", omschr: "Poederlak", kleursoort: "RAL,NCS" };
const leverancier = { laktechniek: "POED", kleursoort: "RAL", ledType: "Profiel", levnr: 42, instelkost: -2.5, vprijs: 10 } as const;
const qc = { profielgroep: "TEST", swComplex: false, lijnnr: 100, omschr: "Testcontrole", swInfo: false };
const lijst = <T,>(items: T[], canWrite = true) => ({ items, total: items.length, canWrite });

function openTab(name: string) {
  fireEvent.click(screen.getByRole("tab", { name }));
}

async function openDialog(name: string) {
  fireEvent.click(await screen.findByRole("button", { name }));
  return within(await screen.findByRole("dialog"));
}

function change(dialog: ReturnType<typeof within>, name: string | RegExp, value: string) {
  fireEvent.change(dialog.getByLabelText(name), { target: { value } });
}

function submit(dialog: ReturnType<typeof within>, name = "Opslaan") {
  fireEvent.click(dialog.getByRole("button", { name }));
}

describe("P4 Beheer", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(afwerkingen.list).mockResolvedValue(lijst([afwerking]));
    vi.mocked(laktechnieken.list).mockResolvedValue(lijst([techniek]));
    vi.mocked(technieklever.list).mockResolvedValue(lijst([leverancier]));
    vi.mocked(qcControlepunten.list).mockResolvedValue(lijst([qc]));
  });

  it("opens all three kleur-lak lists in their own tabs", async () => {
    render(<CodeListPage lists={[]} categories={categories} initialCategory="kleur-lak" />);
    expect(screen.getByRole("tab", { name: "Kleur & Lak" })).toHaveAttribute("aria-selected", "true");
    openTab("Kleurafwerkingen");
    expect(await screen.findByRole("table", { name: "Kleurafwerkingen" })).toHaveTextContent("Mat");
    openTab("Laktechnieken");
    expect(await screen.findByRole("table", { name: "Laktechnieken" })).toHaveTextContent("RAL,NCS");
    openTab("Leveranciersprijzen");
    expect(await screen.findByRole("table", { name: "Leveranciersprijzen" })).toHaveTextContent("-2.5");
  });

  it("shows list errors, supports retry and handles empty and read-only lists", async () => {
    vi.mocked(afwerkingen.list)
      .mockRejectedValueOnce(new ApiError(500, "Error", "Niet beschikbaar."))
      .mockResolvedValueOnce({ ...lijst([]), writable: false });
    vi.mocked(technieklever.list).mockResolvedValue(lijst([leverancier], false));
    render(<CodeListPage lists={[]} categories={categories} />);
    openTab("Kleurafwerkingen");
    expect(await screen.findByRole("alert")).toHaveTextContent("Niet beschikbaar.");
    fireEvent.click(screen.getByRole("button", { name: "Opnieuw proberen" }));
    expect(await screen.findByText("Deze codelijst is leeg.")).toBeInTheDocument();
    expect(screen.getByText("Alleen lezen")).toBeInTheDocument();
    openTab("Leveranciersprijzen");
    expect(await screen.findByText("-2.5")).toBeInTheDocument();
    expect(screen.getByText("Alleen lezen")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /toevoegen|Wijzig|Verwijder/ })).not.toBeInTheDocument();
  });

  it("hides delete for Kleurafwerkingen when disabled while keeping add and edit", async () => {
    vi.mocked(afwerkingen.list).mockResolvedValue({ ...lijst([afwerking]), canDelete: false });
    render(<CodeListPage lists={[]} categories={categories} />);
    openTab("Kleurafwerkingen");
    expect(await screen.findByRole("button", { name: "Wijzig RAL · MAT" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Kleurafwerking toevoegen" })).toBeEnabled();
    expect(screen.queryByRole("button", { name: /Verwijder/ })).not.toBeInTheDocument();
  });

  it("creates and edits an afwerking without changing its key, and keeps a blocked delete open", async () => {
    vi.mocked(afwerkingen.create).mockResolvedValue(afwerking);
    vi.mocked(afwerkingen.update).mockResolvedValue({ ...afwerking, standaard: true });
    vi.mocked(afwerkingen.remove).mockRejectedValue(new ApiError(409, "Conflict", "Deze afwerking is in gebruik."));
    render(<CodeListPage lists={[]} categories={categories} />);
    openTab("Kleurafwerkingen");
    const add = await openDialog("Kleurafwerking toevoegen");
    change(add, "Kleursoort", "RAL");
    change(add, "Code", "MAT");
    change(add, "Omschrijving", "Mat");
    submit(add);
    await waitFor(() => expect(afwerkingen.create).toHaveBeenCalledWith(afwerking));
    expect(await screen.findByText("Kleurafwerking opgeslagen: RAL · MAT.")).toBeInTheDocument();

    const edit = await openDialog("Wijzig RAL · MAT");
    expect(edit.getByLabelText("Kleursoort")).toBeDisabled();
    expect(edit.getByLabelText("Code")).toBeDisabled();
    fireEvent.click(edit.getByRole("checkbox", { name: "Standaard" }));
    submit(edit);
    await waitFor(() => expect(afwerkingen.update).toHaveBeenCalledWith(afwerking, { omschr: "Mat", standaard: true }));

    const del = await openDialog("Verwijder RAL · MAT");
    expect(afwerkingen.remove).not.toHaveBeenCalled();
    submit(del, "Verwijderen");
    expect(await del.findByRole("alert")).toHaveTextContent("Deze afwerking is in gebruik.");
    expect(afwerkingen.remove).toHaveBeenCalledWith(afwerking);
  });

  it("omits standaard when only the afwerking description changes", async () => {
    vi.mocked(afwerkingen.update).mockResolvedValue({ ...afwerking, omschr: "Extra mat", standaard: true });
    render(<CodeListPage lists={[]} categories={categories} />);
    openTab("Kleurafwerkingen");
    const edit = await openDialog("Wijzig RAL · MAT");
    change(edit, "Omschrijving", "Extra mat");
    submit(edit);
    await waitFor(() => expect(afwerkingen.update).toHaveBeenCalledWith(afwerking, { omschr: "Extra mat" }));
  });

  it("submits signed amounts without supplier key fields on update", async () => {
    vi.mocked(technieklever.update).mockResolvedValue(leverancier);
    render(<CodeListPage lists={[]} categories={categories} />);
    openTab("Leveranciersprijzen");
    const edit = await openDialog("Wijzig POED · RAL · Profiel · 42");
    expect(edit.getByLabelText("LED-type")).toBeDisabled();
    change(edit, "Instelkost", "-4.125");
    change(edit, "Verkoopprijs", "-0.25");
    submit(edit);
    await waitFor(() => expect(technieklever.update).toHaveBeenCalledWith(leverancier, { instelkost: -4.125, vprijs: -0.25 }));
  });

  it("creates QC using server numbering, optionally inserts before a line, and cannot edit the key", async () => {
    vi.mocked(qcControlepunten.create).mockResolvedValueOnce({ ...qc, lijnnr: 200 }).mockResolvedValueOnce({ ...qc, lijnnr: 50 });
    vi.mocked(qcControlepunten.update).mockResolvedValue({ ...qc, swInfo: true });
    render(<CodeListPage lists={[]} categories={categories} initialCategory="qc-controlepunten" />);
    expect(screen.getByRole("tab", { name: "QC-controlepunten" })).toHaveAttribute("aria-selected", "true");

    const append = await openDialog("QC-controlepunt toevoegen");
    change(append, "Profielgroep", "TEST");
    change(append, "Omschrijving", "Achteraan");
    submit(append);
    expect(await screen.findByText("QC-controlepunt opgeslagen: TEST · Nee · 200.")).toBeInTheDocument();
    expect(qcControlepunten.create).toHaveBeenNthCalledWith(1, { profielgroep: "TEST", swComplex: false, omschr: "Achteraan", swInfo: false });

    const insert = await openDialog("QC-controlepunt toevoegen");
    change(insert, "Profielgroep", "TEST");
    change(insert, /Invoegen vóór lijnnummer/, "100");
    submit(insert);
    expect(await screen.findByText("QC-controlepunt opgeslagen: TEST · Nee · 50.")).toBeInTheDocument();
    expect(qcControlepunten.create).toHaveBeenNthCalledWith(2, {
      profielgroep: "TEST", swComplex: false, omschr: "", swInfo: false, insertBeforeLijnnr: 100,
    });

    const edit = await openDialog("Wijzig TEST · Nee · 100");
    expect(edit.getByLabelText("Lijnnummer")).toBeDisabled();
    expect(edit.getByRole("checkbox", { name: "Complex" })).toBeDisabled();
    expect(edit.queryByLabelText(/Invoegen vóór lijnnummer/)).not.toBeInTheDocument();
    fireEvent.click(edit.getByRole("checkbox", { name: "Extra info opvragen" }));
    submit(edit);
    await waitFor(() => expect(qcControlepunten.update).toHaveBeenCalledWith(qc, { omschr: "Testcontrole", swInfo: true }));
  });
});
