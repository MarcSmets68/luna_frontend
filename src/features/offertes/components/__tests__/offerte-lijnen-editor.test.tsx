import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { renderToString } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { OfferteLijnenEditor, type LocalLijn } from "../offerte-lijnen-editor";
import { ArtikelLookupDropdown } from "../artikel-lookup-dropdown";
import type { OfflijnItem } from "@/lib/api-client";
import { BackendEnvironmentProvider } from "@/features/auth/components/backend-environment-provider";

const createOfflijnMock = vi.fn();
const updateOfflijnMock = vi.fn();
const deleteOfflijnMock = vi.fn();
const reorderOfflijnMock = vi.fn();
const zoekMock = vi.fn();
const getArtikelMock = vi.fn();

vi.mock("../../lib/actions", () => ({
  zoekArtikelenAction: (...args: unknown[]) => zoekMock(...args),
}));

vi.mock("@/lib/api-client", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api-client")>("@/lib/api-client");
  return {
    ...actual,
    createOfflijn: (...args: unknown[]) => createOfflijnMock(...args),
    updateOfflijn: (...args: unknown[]) => updateOfflijnMock(...args),
    deleteOfflijn: (...args: unknown[]) => deleteOfflijnMock(...args),
    reorderOfflijn: (...args: unknown[]) => reorderOfflijnMock(...args),
    getArtikel: (...args: unknown[]) => getArtikelMock(...args),
  };
});

beforeEach(() => {
  createOfflijnMock.mockReset();
  updateOfflijnMock.mockReset();
  deleteOfflijnMock.mockReset();
  reorderOfflijnMock.mockReset();
  zoekMock.mockReset();
  zoekMock.mockResolvedValue({ items: [], truncated: false });
  getArtikelMock.mockReset().mockResolvedValue(null);
  vi.spyOn(window, "confirm").mockReturnValue(true);
});

function makeLocalLijn(overrides: Partial<LocalLijn> = {}): LocalLijn {
  return {
    clientId: "c1",
    artnr: "ABC123",
    omschrijving: "Test artikel",
    omschrijvingOfferte: "Test artikel - offerte",
    aantal: 1,
    teLeveren: 1,
    verkoopprijs: 10,
    brutoVerkoopprijs: 12,
    korting: 0,
    btwKode: "1",
    bedrag: 10,
    bruto: 12,
    aankoopprijs: 5,
    opm: "",
    bestellen: false,
    blokkeren: false,
    subtotaal: false,
    kolomtitel: false,
    infolijn: false,
    ...overrides,
  };
}

function makeOfflijn(overrides: Partial<OfflijnItem> = {}): OfflijnItem {
  return {
    offnr: 100,
    versie: 1,
    lijnnr: 10,
    groepnr: 1,
    subgroepnr: 1,
    artnr: "ABC123",
    omschrijving: "Test artikel",
    omschrijvingOfferte: "Test artikel - offerte",
    aantal: 1,
    teLeveren: 1,
    verkoopprijs: 10,
    brutoVerkoopprijs: 12,
    korting: 0,
    btwKode: "1",
    bedrag: 10,
    bruto: 12,
    aankoopprijs: 5,
    opm: "",
    bestellen: false,
    blokkeren: false,
    subtotaal: false,
    kolomtitel: false,
    infolijn: false,
    ...overrides,
  };
}

vi.mock("@/lib/api/pricing", async () => ({
  berekenFormulier: (await import("@/lib/api/__tests__/pricing-fixture")).pricingFixture,
}));

describe("OfferteLijnenEditor - local mode", () => {
  it("leaves column-title rows unhighlighted when creating a quote", () => {
    render(<LocalHarness initial={[makeLocalLijn({ kolomtitel: true })]} />);
    expect(screen.getByRole("textbox", { name: "Omschrijving lijn 10" }).closest("tr")).not.toHaveClass("bg-green-100");
  });

  it("pins move/delete actions and their header to the right for every line kind", () => {
    render(<LocalHarness initial={[makeLocalLijn(), makeLocalLijn({ clientId: "title", artnr: "K00" })]} />);
    expect(screen.getByRole("table").parentElement).toHaveClass("overflow-x-auto", "scroll-pr-48");
    expect(screen.getByRole("textbox", { name: "Omschrijving lijn 10" })).toHaveClass("w-32", "sm:w-full");
    expect(screen.getByRole("columnheader", { name: "Acties" })).toHaveClass("sticky", "right-0", "bg-muted");
    const deletes = screen.getAllByRole("button", { name: /^Verwijder lijn/ });
    expect(deletes).toHaveLength(2);
    for (const button of deletes) {
      const cell = button.closest("td")!;
      expect(cell).toHaveClass("sticky", "right-0", "bg-card");
      expect(within(cell).getByRole("button", { name: "Omhoog" })).toBeInTheDocument();
      expect(within(cell).getByRole("button", { name: "Omlaag" })).toBeInTheDocument();
    }
    expect(screen.getByRole("button", { name: /lijn toevoegen/i }).closest("td")).toHaveClass("sticky", "right-0", "bg-card");
  });

  it("links the disclosure state to a stable line-details region", async () => {
    const user = userEvent.setup();
    render(<LocalHarness initial={[makeLocalLijn()]} />);
    const toggle = screen.getByRole("button", { name: "Meer velden" });
    const regionId = toggle.getAttribute("aria-controls")!;
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(document.getElementById(regionId)).not.toBeVisible();
    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("region", { name: "Details lijn 10" })).toHaveAttribute("id", regionId);
    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(document.getElementById(regionId)).not.toBeVisible();
  });

  it("renders each local line's artnr and omschrijving as editable inputs", () => {
    const onChange = vi.fn();
    render(
      <OfferteLijnenEditor mode="local" lijnen={[makeLocalLijn()]} onChange={onChange} />
    );
    expect(screen.getByDisplayValue("ABC123")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Test artikel - offerte")).toBeInTheDocument();
  });

  it("adds a new artikellijn without calling the API", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<OfferteLijnenEditor mode="local" lijnen={[]} onChange={onChange} />);

    await user.type(screen.getByRole("combobox", { name: "Artnr nieuwe lijn" }), "NEW1");
    await user.click(screen.getByRole("button", { name: /lijn toevoegen/i }));

    expect(createOfflijnMock).not.toHaveBeenCalled();
    expect(onChange).toHaveBeenCalledTimes(1);
    const [added] = (onChange.mock.calls[0][0] as (latest: LocalLijn[]) => LocalLijn[])([]);
    expect(added.artnr).toBe("NEW1");
  });

  it("defaults the draft article's delivery quantity to its quantity", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<OfferteLijnenEditor mode="local" lijnen={[]} onChange={onChange} />);

    await user.type(screen.getByRole("combobox", { name: "Artnr nieuwe lijn" }), "NEW1");
    fireEvent.change(screen.getByLabelText("Aantal nieuwe lijn"), { target: { value: "2" } });
    await user.click(screen.getByRole("button", { name: /lijn toevoegen/i }));

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0][0]([])).toEqual([
      expect.objectContaining({ artnr: "NEW1", aantal: 2, teLeveren: 2 }),
    ]);
  });

  it("does not carry article quantities into a draft title", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<OfferteLijnenEditor mode="local" lijnen={[]} onChange={onChange} />);

    fireEvent.change(screen.getByLabelText("Aantal nieuwe lijn"), { target: { value: "2" } });
    await user.selectOptions(screen.getByLabelText("Type nieuwe lijn"), "titel");
    await user.type(screen.getByLabelText("Omschrijving nieuwe lijn"), "Sectie");
    await user.click(screen.getByRole("button", { name: /lijn toevoegen/i }));

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0][0]([])).toEqual([
      expect.objectContaining({ artnr: "K00", aantal: 0, teLeveren: 0 }),
    ]);
  });

  it("deletes a local line without a confirm prompt", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const confirmSpy = vi.spyOn(window, "confirm");
    render(
      <OfferteLijnenEditor mode="local" lijnen={[makeLocalLijn()]} onChange={onChange} />
    );

    await user.click(screen.getByRole("button", { name: /verwijder lijn/i }));

    expect(confirmSpy).not.toHaveBeenCalled();
    expect(onChange).toHaveBeenCalledWith([]);
  });

  it("swaps two lines on move down/up as a pure array operation", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const lijnA = makeLocalLijn({ clientId: "a", artnr: "AAA" });
    const lijnB = makeLocalLijn({ clientId: "b", artnr: "BBB" });
    render(<OfferteLijnenEditor mode="local" lijnen={[lijnA, lijnB]} onChange={onChange} />);

    const downButtons = screen.getAllByRole("button", { name: "Omlaag" });
    await user.click(downButtons[0]);

    expect(onChange).toHaveBeenCalledWith([lijnB, lijnA]);
  });

  it("adds a titellijn with only an omschrijving input and artnr K00", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<OfferteLijnenEditor mode="local" lijnen={[]} onChange={onChange} />);

    await user.selectOptions(screen.getByRole("combobox", { name: "Type nieuwe lijn" }), "titel");
    await user.type(screen.getByRole("textbox", { name: "Omschrijving nieuwe lijn" }), "SECTIE A");
    await user.click(screen.getByRole("button", { name: /lijn toevoegen/i }));

    const [added] = (onChange.mock.calls[0][0] as (latest: LocalLijn[]) => LocalLijn[])([]);
    expect(added.artnr).toBe("K00");
    expect(added.omschrijvingOfferte).toBe("SECTIE A");
  });
});

describe("OfferteLijnenEditor - persisted mode", () => {
  it("does not overwrite a stored manual amount when only the VAT code changes", async () => {
    const user = userEvent.setup();
    const lijn = makeOfflijn({ aantal: 2, verkoopprijs: 25, korting: 0, bedrag: 47, btwKode: "3" });
    updateOfflijnMock.mockResolvedValue({ ...lijn, btwKode: "1" });
    render(<PersistedHarness lijn={lijn} />);
    await user.click(screen.getByRole("button", { expanded: false }));
    const vat = screen.getByLabelText("BTW-kode");
    await user.clear(vat);
    await user.type(vat, "1");
    await user.tab();
    await waitFor(() => expect(updateOfflijnMock).toHaveBeenCalledWith(100, 1, lijn.lijnnr, { btwKode: "1" }));
  });

  it("highlights column-title rows including their sticky actions cell", () => {
    const columnTitle = makeOfflijn({ kolomtitel: true });
    const title = makeOfflijn({ lijnnr: 20, artnr: "K00" });
    render(
      <OfferteLijnenEditor mode="persisted" offnr={100} versie={1} lijnen={[columnTitle, title]} onLijnenChange={vi.fn()} />
    );

    const actions = screen.getByRole("button", { name: "Verwijder lijn 10" }).closest("td");
    expect(actions?.closest("tr")).toHaveClass("bg-green-100", "dark:bg-green-950");
    expect(actions).toHaveClass("sticky", "right-0", "bg-inherit");
    expect(screen.getByRole("button", { name: "Verwijder lijn 20" }).closest("tr")).not.toHaveClass("bg-green-100");
  });

  it.each(["blur", "Enter"])("shows row save feedback after %s and clears it on the next edit", async (commit) => {
    const lijn = makeOfflijn();
    updateOfflijnMock.mockResolvedValue({ ...lijn, aantal: 3 });
    render(<OfferteLijnenEditor mode="persisted" offnr={lijn.offnr} versie={lijn.versie} lijnen={[lijn]} onLijnenChange={vi.fn()} />);
    expect(screen.queryByText("Opgeslagen")).not.toBeInTheDocument();
    const input = screen.getByRole("spinbutton", { name: `Aantal lijn ${lijn.lijnnr}` });
    input.focus();
    fireEvent.change(input, { target: { value: "3" } });
    if (commit === "Enter") fireEvent.keyDown(input, { key: "Enter" });
    else fireEvent.blur(input);
    expect(await screen.findByRole("status")).toHaveTextContent("Opgeslagen");
    expect(updateOfflijnMock).toHaveBeenCalledTimes(1);
    fireEvent.change(input, { target: { value: "4" } });
    expect(screen.queryByText("Opgeslagen")).not.toBeInTheDocument();
  });

  it("clears row save feedback after three seconds", async () => {
    vi.useFakeTimers();
    try {
      const lijn = makeOfflijn();
      updateOfflijnMock.mockResolvedValue({ ...lijn, aantal: 3 });
      render(<OfferteLijnenEditor mode="persisted" offnr={lijn.offnr} versie={lijn.versie} lijnen={[lijn]} onLijnenChange={vi.fn()} />);
      const input = screen.getByRole("spinbutton", { name: `Aantal lijn ${lijn.lijnnr}` });
      fireEvent.change(input, { target: { value: "3" } });
      await act(async () => { fireEvent.blur(input); });
      expect(screen.getByRole("status")).toHaveTextContent("Opgeslagen");
      act(() => { vi.advanceTimersByTime(3000); });
      expect(screen.queryByText("Opgeslagen")).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it("does not announce a failed line save as saved", async () => {
    const lijn = makeOfflijn();
    updateOfflijnMock.mockRejectedValue(new Error("Opslaan mislukt"));
    render(<OfferteLijnenEditor mode="persisted" offnr={lijn.offnr} versie={lijn.versie} lijnen={[lijn]} onLijnenChange={vi.fn()} />);
    const input = screen.getByRole("spinbutton", { name: `Aantal lijn ${lijn.lijnnr}` });
    fireEvent.change(input, { target: { value: "3" } });
    fireEvent.blur(input);
    expect(await screen.findByRole("alert")).toHaveTextContent("Opslaan mislukt");
    expect(screen.queryByText("Opgeslagen")).not.toBeInTheDocument();
  });
  it("does not call updateOfflijn while typing - only commits on blur", async () => {
    const user = userEvent.setup();
    const onLijnenChange = vi.fn();
    const lijn = makeOfflijn();
    updateOfflijnMock.mockResolvedValue({ ...lijn, artnr: "NEWART" });

    render(
      <OfferteLijnenEditor
        mode="persisted"
        offnr={100}
        versie={1}
        lijnen={[lijn]}
        onLijnenChange={onLijnenChange}
      />
    );

    const artnrInput = screen.getByRole("combobox", { name: /artnr lijn/i });
    await user.clear(artnrInput);
    await user.type(artnrInput, "NEWART");

    // Every keystroke only updates the local, uncommitted value - no PUT
    // call yet, and the displayed value reflects what was typed.
    expect(updateOfflijnMock).not.toHaveBeenCalled();
    expect(onLijnenChange).not.toHaveBeenCalled();
    expect(artnrInput).toHaveValue("NEWART");
  });

  it("commits exactly once, with the new value, when the field is blurred after a change", async () => {
    const user = userEvent.setup();
    const onLijnenChange = vi.fn();
    const lijn = makeOfflijn();
    updateOfflijnMock.mockResolvedValue({ ...lijn, artnr: "NEWART" });

    render(
      <OfferteLijnenEditor
        mode="persisted"
        offnr={100}
        versie={1}
        lijnen={[lijn]}
        onLijnenChange={onLijnenChange}
      />
    );

    const artnrInput = screen.getByRole("combobox", { name: /artnr lijn/i });
    await user.clear(artnrInput);
    await user.type(artnrInput, "NEWART");
    await user.tab(); // blur

    await waitFor(() => expect(updateOfflijnMock).toHaveBeenCalledTimes(1));
    expect(updateOfflijnMock).toHaveBeenCalledWith(100, 1, 10, { artnr: "NEWART" });
    await waitFor(() => expect(onLijnenChange).toHaveBeenCalledTimes(1));
  });

  it("does not call updateOfflijn on blur when the field's value did not change", async () => {
    const user = userEvent.setup();
    const onLijnenChange = vi.fn();
    const lijn = makeOfflijn();

    render(
      <OfferteLijnenEditor
        mode="persisted"
        offnr={100}
        versie={1}
        lijnen={[lijn]}
        onLijnenChange={onLijnenChange}
      />
    );

    const artnrInput = screen.getByRole("combobox", { name: /artnr lijn/i });
    await user.click(artnrInput);
    await user.tab(); // focus then blur, no edit

    expect(updateOfflijnMock).not.toHaveBeenCalled();
    expect(onLijnenChange).not.toHaveBeenCalled();
  });

  it("re-syncs an untouched field's displayed value when the lijnen prop changes externally", async () => {
    const onLijnenChange = vi.fn();
    const lijn = makeOfflijn({ artnr: "OLD1" });

    const { rerender } = render(
      <OfferteLijnenEditor
        mode="persisted"
        offnr={100}
        versie={1}
        lijnen={[lijn]}
        onLijnenChange={onLijnenChange}
      />
    );

    expect(screen.getByRole("combobox", { name: /artnr lijn/i })).toHaveValue("OLD1");

    // Simulate the parent replacing the list after e.g. a different field's
    // successful server round-trip or a reorder response.
    const updatedLijn = { ...lijn, artnr: "SYNCED" };
    rerender(
      <OfferteLijnenEditor
        mode="persisted"
        offnr={100}
        versie={1}
        lijnen={[updatedLijn]}
        onLijnenChange={onLijnenChange}
      />
    );

    expect(screen.getByRole("combobox", { name: /artnr lijn/i })).toHaveValue("SYNCED");
  });

  it("asks for confirmation before deleting a persisted line and deletes on confirm", async () => {
    const user = userEvent.setup();
    const onLijnenChange = vi.fn();
    const lijn = makeOfflijn();
    deleteOfflijnMock.mockResolvedValue({ status: "deleted", offnr: 100, versie: 1, lijnnr: 10 });

    render(
      <OfferteLijnenEditor
        mode="persisted"
        offnr={100}
        versie={1}
        lijnen={[lijn]}
        onLijnenChange={onLijnenChange}
      />
    );

    await user.click(screen.getByRole("button", { name: /verwijder lijn/i }));

    expect(window.confirm).toHaveBeenCalledWith(
      "Lijn verwijderen? Dit kan niet ongedaan worden gemaakt."
    );
    await waitFor(() => expect(deleteOfflijnMock).toHaveBeenCalledWith(100, 1, 10));
    await waitFor(() => expect(onLijnenChange).toHaveBeenCalledTimes(1));
    expect(onLijnenChange.mock.calls[0][0]([lijn])).toEqual([]);
  });

  it("does not delete when the confirm dialog is cancelled", async () => {
    const user = userEvent.setup();
    vi.spyOn(window, "confirm").mockReturnValue(false);
    const onLijnenChange = vi.fn();
    const lijn = makeOfflijn();

    render(
      <OfferteLijnenEditor
        mode="persisted"
        offnr={100}
        versie={1}
        lijnen={[lijn]}
        onLijnenChange={onLijnenChange}
      />
    );

    await user.click(screen.getByRole("button", { name: /verwijder lijn/i }));

    expect(deleteOfflijnMock).not.toHaveBeenCalled();
    expect(onLijnenChange).not.toHaveBeenCalled();
  });

  it("calls reorderOfflijn and applies the returned order to the latest lines", async () => {
    const user = userEvent.setup();
    const onLijnenChange = vi.fn();
    const lijnA = makeOfflijn({ lijnnr: 10, artnr: "AAA" });
    const lijnB = makeOfflijn({ lijnnr: 20, artnr: "BBB" });
    reorderOfflijnMock.mockResolvedValue([lijnB, lijnA]);

    render(
      <OfferteLijnenEditor
        mode="persisted"
        offnr={100}
        versie={1}
        lijnen={[lijnA, lijnB]}
        onLijnenChange={onLijnenChange}
      />
    );

    const downButtons = screen.getAllByRole("button", { name: "Omlaag" });
    await user.click(downButtons[0]);

    await waitFor(() => expect(reorderOfflijnMock).toHaveBeenCalledWith(100, 1, 10, "down"));
    await waitFor(() => expect(onLijnenChange).toHaveBeenCalledTimes(1));
    expect(onLijnenChange.mock.calls[0][0]([lijnA, lijnB])).toEqual([lijnB, lijnA]);
    const updatedA = { ...lijnA, aantal: 7 };
    const added = makeOfflijn({ lijnnr: 30 });
    expect(onLijnenChange.mock.calls[0][0]([updatedA, added])).toEqual([updatedA, added]);
  });

  it("blocks another reorder while allowing unrelated row edits during a reorder", async () => {
    let resolvePending!: (value: OfflijnItem[]) => void;
    const pending = new Promise<OfflijnItem[]>((resolve) => { resolvePending = resolve; });
    const lines = [makeOfflijn({ lijnnr: 10 }), makeOfflijn({ lijnnr: 20 }), makeOfflijn({ lijnnr: 30 })];
    reorderOfflijnMock.mockReturnValue(pending);
    render(<OfferteLijnenEditor mode="persisted" offnr={100} versie={1} lijnen={lines} onLijnenChange={vi.fn()} />);
    await userEvent.click(screen.getAllByRole("button", { name: "Omlaag" })[0]);
    for (const button of screen.getAllByRole("button", { name: /^(Omhoog|Omlaag)$/ })) {
      expect(button).toBeDisabled();
    }
    expect(screen.getByRole("spinbutton", { name: "Aantal lijn 20" })).toBeEnabled();
    await act(async () => { resolvePending([lines[1], lines[0], lines[2]]); });
    expect(screen.getAllByRole("button", { name: "Omlaag" })[0]).toBeEnabled();
  });

  it("shows a readable error and leaves the list untouched when the reorder guard rejects", async () => {
    const user = userEvent.setup();
    const onLijnenChange = vi.fn();
    const lijn = makeOfflijn();
    reorderOfflijnMock.mockRejectedValue(
      new Error("Cannot move a subtotaal line upward above the lines it sums")
    );

    render(
      <OfferteLijnenEditor
        mode="persisted"
        offnr={100}
        versie={1}
        lijnen={[lijn, makeOfflijn({ lijnnr: 20 })]}
        onLijnenChange={onLijnenChange}
      />
    );

    const upButtons = screen.getAllByRole("button", { name: "Omhoog" });
    await user.click(upButtons[1]);

    expect(
      await screen.findByText("Een subtotaallijn kan niet boven de lijnen komen die ze optelt.")
    ).toBeInTheDocument();
    expect(onLijnenChange).not.toHaveBeenCalled();
  });

  it("disables only the moves that would put a subtotaal line above its lines", () => {
    render(
      <OfferteLijnenEditor
        mode="persisted"
        offnr={100}
        versie={1}
        lijnen={[
          makeOfflijn({ lijnnr: 10 }),
          makeOfflijn({ lijnnr: 20 }),
          makeOfflijn({ lijnnr: 30, artnr: "", subtotaal: true }),
          makeOfflijn({ lijnnr: 40 }),
        ]}
        onLijnenChange={vi.fn()}
      />
    );

    const enabled = (name: string) =>
      screen.getAllByRole("button", { name }).map((button) => !(button as HTMLButtonElement).disabled);
    expect(enabled("Omhoog")).toEqual([false, true, false, true]);
    expect(enabled("Omlaag")).toEqual([true, false, true, false]);
  });

  it("disables the up button on the first row and the down button on the last row", () => {
    const onLijnenChange = vi.fn();
    render(
      <OfferteLijnenEditor
        mode="persisted"
        offnr={100}
        versie={1}
        lijnen={[makeOfflijn({ lijnnr: 10 }), makeOfflijn({ lijnnr: 20 })]}
        onLijnenChange={onLijnenChange}
      />
    );

    const upButtons = screen.getAllByRole("button", { name: "Omhoog" });
    const downButtons = screen.getAllByRole("button", { name: "Omlaag" });
    expect(upButtons[0]).toBeDisabled();
    expect(downButtons[1]).toBeDisabled();
  });

  it("adds a new persisted artikellijn via createOfflijn and appends the server response to the list", async () => {
    const user = userEvent.setup();
    const onLijnenChange = vi.fn();
    const lijn = makeOfflijn();
    const created = makeOfflijn({ lijnnr: 20, artnr: "NEW1" });
    createOfflijnMock.mockResolvedValue(created);

    render(
      <OfferteLijnenEditor
        mode="persisted"
        offnr={100}
        versie={1}
        lijnen={[lijn]}
        onLijnenChange={onLijnenChange}
      />
    );

    await user.type(screen.getByRole("combobox", { name: "Artnr nieuwe lijn" }), "NEW1");
    await user.click(screen.getByRole("button", { name: /lijn toevoegen/i }));

    await waitFor(() => expect(createOfflijnMock).toHaveBeenCalledTimes(1));
    expect(createOfflijnMock).toHaveBeenCalledWith(
      100,
      1,
      expect.objectContaining({ artnr: "NEW1", subtotaal: false, kolomtitel: false, infolijn: false })
    );
    await waitFor(() => expect(onLijnenChange).toHaveBeenCalledTimes(1));
    expect(onLijnenChange.mock.calls[0][0]([lijn])).toEqual([lijn, created]);
  });

  it.each([undefined, 0])("uses the delivery quantity override %s when adding a persisted article", async (override) => {
    const user = userEvent.setup();
    const teLeveren = override ?? 3;
    createOfflijnMock.mockResolvedValue(makeOfflijn({ artnr: "NEW1", aantal: 3, teLeveren }));
    render(<OfferteLijnenEditor mode="persisted" offnr={100} versie={1} lijnen={[]} onLijnenChange={vi.fn()} />);

    await user.type(screen.getByRole("combobox", { name: "Artnr nieuwe lijn" }), "NEW1");
    const aantal = screen.getByLabelText("Aantal nieuwe lijn");
    const delivery = screen.getByLabelText("Te leveren nieuwe lijn");
    fireEvent.change(aantal, { target: { value: "2" } });
    if (override !== undefined) {
      await user.clear(delivery);
      await user.type(delivery, String(override));
    }
    fireEvent.change(aantal, { target: { value: "3" } });
    expect(delivery).toHaveValue(teLeveren);
    await user.click(screen.getByRole("button", { name: /lijn toevoegen/i }));

    await waitFor(() => expect(createOfflijnMock).toHaveBeenCalledWith(
      100, 1, expect.objectContaining({ artnr: "NEW1", aantal: 3, teLeveren })
    ));
    expect(delivery).toHaveValue(0);
  });

  it("does not send article quantities when adding an info line", async () => {
    const user = userEvent.setup();
    createOfflijnMock.mockResolvedValue(makeOfflijn({ infolijn: true, aantal: 0, teLeveren: 0 }));
    render(<OfferteLijnenEditor mode="persisted" offnr={100} versie={1} lijnen={[]} onLijnenChange={vi.fn()} />);

    fireEvent.change(screen.getByLabelText("Aantal nieuwe lijn"), { target: { value: "2" } });
    await user.selectOptions(screen.getByLabelText("Type nieuwe lijn"), "infolijn");
    await user.type(screen.getByLabelText("Omschrijving nieuwe lijn"), "Toelichting");
    await user.click(screen.getByRole("button", { name: /lijn toevoegen/i }));

    await waitFor(() => expect(createOfflijnMock).toHaveBeenCalledWith(
      100, 1, expect.objectContaining({ infolijn: true, aantal: 0, teLeveren: 0 })
    ));
  });

  it("sends only the subtotaal flag (mutually exclusive with kolomtitel/infolijn) when adding a subtotaal line", async () => {
    const user = userEvent.setup();
    const onLijnenChange = vi.fn();
    const lijn = makeOfflijn();
    createOfflijnMock.mockResolvedValue(makeOfflijn({ lijnnr: 20, subtotaal: true }));

    render(
      <OfferteLijnenEditor
        mode="persisted"
        offnr={100}
        versie={1}
        lijnen={[lijn]}
        onLijnenChange={onLijnenChange}
      />
    );

    await user.selectOptions(screen.getByRole("combobox", { name: "Type nieuwe lijn" }), "subtotaal");
    await user.type(screen.getByRole("textbox", { name: "Omschrijving nieuwe lijn" }), "Subtotaal groep A");
    await user.click(screen.getByRole("button", { name: /lijn toevoegen/i }));

    await waitFor(() => expect(createOfflijnMock).toHaveBeenCalledTimes(1));
    expect(createOfflijnMock).toHaveBeenCalledWith(
      100,
      1,
      expect.objectContaining({ subtotaal: true, kolomtitel: false, infolijn: false })
    );
  });

  it("shows the server's mutual-exclusivity/precondition error verbatim and does not update the list when adding a line fails", async () => {
    const user = userEvent.setup();
    const onLijnenChange = vi.fn();
    const lijn = makeOfflijn();
    createOfflijnMock.mockRejectedValue(
      new Error("Een subtotaallijn vereist een voorgaande gewone lijn")
    );

    render(
      <OfferteLijnenEditor
        mode="persisted"
        offnr={100}
        versie={1}
        lijnen={[lijn]}
        onLijnenChange={onLijnenChange}
      />
    );

    await user.selectOptions(screen.getByRole("combobox", { name: "Type nieuwe lijn" }), "subtotaal");
    await user.click(screen.getByRole("button", { name: /lijn toevoegen/i }));

    expect(
      await screen.findByText("Een subtotaallijn vereist een voorgaande gewone lijn")
    ).toBeInTheDocument();
    expect(onLijnenChange).not.toHaveBeenCalled();
  });

  it("shows a readable error and leaves the list untouched when updating a persisted line fails", async () => {
    const user = userEvent.setup();
    const onLijnenChange = vi.fn();
    const lijn = makeOfflijn();
    updateOfflijnMock.mockRejectedValue(new Error("Offlijn 100/1/10 not found"));

    render(
      <OfferteLijnenEditor
        mode="persisted"
        offnr={100}
        versie={1}
        lijnen={[lijn]}
        onLijnenChange={onLijnenChange}
      />
    );

    const artnrInput = screen.getByRole("combobox", { name: /artnr lijn/i });
    await user.type(artnrInput, "X");
    await user.tab(); // blur triggers the commit attempt

    expect(await screen.findByText("Offlijn 100/1/10 not found")).toBeInTheDocument();
    expect(onLijnenChange).not.toHaveBeenCalled();
    // The user's unsaved edit is not silently reverted to the stale server
    // value - it stays visible alongside the error message.
    expect(artnrInput).toHaveValue(`${lijn.artnr}X`);
  });

  it("shows a readable error and leaves the list untouched when deleting a persisted line fails", async () => {
    const user = userEvent.setup();
    const onLijnenChange = vi.fn();
    const lijn = makeOfflijn();
    deleteOfflijnMock.mockRejectedValue(new Error("Offlijn 100/1/10 not found"));

    render(
      <OfferteLijnenEditor
        mode="persisted"
        offnr={100}
        versie={1}
        lijnen={[lijn]}
        onLijnenChange={onLijnenChange}
      />
    );

    await user.click(screen.getByRole("button", { name: /verwijder lijn/i }));

    expect(await screen.findByText("Offlijn 100/1/10 not found")).toBeInTheDocument();
    expect(onLijnenChange).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// Artikel lookup
// ---------------------------------------------------------------------------

const LED = {
  artnr: "LED100",
  omschrijvingNl: "Led strip NL",
  omschrijvingFr: "Led strip FR",
  verkoopprijs: 25,
  aankoopprijs: 12,
};
const SPOT = {
  artnr: "LED200",
  omschrijvingNl: "",
  omschrijvingFr: "Spot FR",
  verkoopprijs: 40,
  aankoopprijs: 20,
};
const FIVE = ["artnr", "omschrijving", "omschrijvingOfferte", "verkoopprijs", "aankoopprijs"];

function LocalHarness({
  initial = [],
  spy,
}: {
  initial?: LocalLijn[];
  spy?: (l: LocalLijn[]) => void;
}) {
  const [lijnen, setLijnen] = useState(initial);
  return (
    <OfferteLijnenEditor
      mode="local"
      lijnen={lijnen}
      onChange={(next) => {
        const updated = typeof next === "function" ? next(lijnen) : next;
        spy?.(updated);
        setLijnen(updated);
      }}
    />
  );
}

function PersistedHarness({ lijn, onLijnenChange }: { lijn: OfflijnItem; onLijnenChange?: () => void }) {
  return (
    <OfferteLijnenEditor
      mode="persisted"
      offnr={100}
      versie={1}
      lijnen={[lijn]}
      onLijnenChange={onLijnenChange ?? vi.fn()}
    />
  );
}

describe("OfferteLijnenEditor - artikel lookup", () => {
  let user: ReturnType<typeof userEvent.setup>;

  beforeEach(() => {
    user = userEvent.setup();
  });

  // Real timers: RTL/user-event hang under vi fake timers here, so the
  // 300ms debounce is waited out for real (plus a margin).
  async function advance(ms = 350) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, ms));
    });
  }
  const newArtnr = () => screen.getByRole("combobox", { name: "Artnr nieuwe lijn" });
  const val = (name: string) => (screen.getByLabelText(name) as HTMLInputElement).value;

  it("only submits one persisted line when Add is clicked twice during lookup", async () => {
    let resolveLookup!: (item: typeof SPOT) => void;
    getArtikelMock.mockReturnValue(new Promise((resolve) => { resolveLookup = resolve; }));
    createOfflijnMock.mockResolvedValue(makeOfflijn({ lijnnr: 20 }));
    render(<PersistedHarness lijn={makeOfflijn()} />);
    await user.type(newArtnr(), SPOT.artnr);
    const add = screen.getByRole("button", { name: "Lijn toevoegen" });
    await user.dblClick(add);
    expect(createOfflijnMock).not.toHaveBeenCalled();
    await act(async () => resolveLookup(SPOT));
    expect(createOfflijnMock).toHaveBeenCalledTimes(1);
  });

  it("uses the latest quantity when a persisted article lookup overlaps a quantity update", async () => {
    let resolveLookup!: (item: typeof SPOT) => void;
    let resolveQuantity!: (line: OfflijnItem) => void;
    const line = makeOfflijn({ aantal: 1, korting: 0 });
    getArtikelMock.mockReturnValue(new Promise((resolve) => { resolveLookup = resolve; }));
    updateOfflijnMock.mockReturnValueOnce(new Promise((resolve) => { resolveQuantity = resolve; }));
    updateOfflijnMock.mockResolvedValueOnce({ ...line, artnr: SPOT.artnr, aantal: 3, bedrag: 120 });
    render(<PersistedHarness lijn={line} />);
    const artnr = screen.getByLabelText(`Artnr lijn ${line.lijnnr}`);
    const aantal = screen.getByLabelText(`Aantal lijn ${line.lijnnr}`);
    fireEvent.change(artnr, { target: { value: SPOT.artnr } });
    fireEvent.blur(artnr);
    fireEvent.change(aantal, { target: { value: "3" } });
    fireEvent.blur(aantal);
    await advance(0);
    expect(updateOfflijnMock).toHaveBeenCalledTimes(1);
    await act(async () => resolveLookup(SPOT));
    expect(updateOfflijnMock).toHaveBeenCalledTimes(1);
    await act(async () => resolveQuantity({ ...line, aantal: 3 }));
    await waitFor(() => expect(updateOfflijnMock).toHaveBeenNthCalledWith(
      2, 100, 1, line.lijnnr, expect.objectContaining({ artnr: SPOT.artnr, bedrag: 120 }),
    ));
  });

  it.each(["local", "persisted"] as const)("prefills a new %s line on Tab", async (mode) => {
    getArtikelMock.mockResolvedValue(SPOT);
    render(mode === "local" ? <LocalHarness /> : <PersistedHarness lijn={makeOfflijn()} />);
    await user.type(newArtnr(), SPOT.artnr);
    await user.tab();
    await waitFor(() => expect(val("Omschrijving nieuwe lijn")).toBe("Spot FR"));
    expect(val("Vprijs nieuwe lijn")).toBe("40");
    await user.type(screen.getByLabelText("Aantal nieuwe lijn"), "2");
    await user.type(screen.getByLabelText("Korting nieuwe lijn"), "10");
    await advance();
    expect(val("Bedrag nieuwe lijn")).toBe("72");
  });

  it("does not render a portal during server rendering", () => {
    const html = renderToString(<ArtikelLookupDropdown input={<input />} term="LED" open onSelect={vi.fn()} onClose={vi.fn()} />);
    expect(html).toContain('role="combobox"');
    expect(html).not.toContain('role="listbox"');
  });

  it("portals suggestions outside the table and keeps mouse selection focused on the input", async () => {
    zoekMock.mockResolvedValue({ items: [LED], truncated: false });
    render(<LocalHarness />);
    await user.type(newArtnr(), "LED");
    await advance();
    const listbox = screen.getByRole("listbox");
    expect(listbox.parentElement).toBe(document.body);
    expect(screen.getByRole("table").parentElement).not.toContainElement(listbox);
    expect(listbox).toHaveClass("fixed", "z-30", "w-80", "max-h-60");
    fireEvent.keyDown(document.body, { key: "ArrowDown" });
    expect(newArtnr()).not.toHaveAttribute("aria-activedescendant");
    await user.click(within(listbox).getByRole("option"));
    expect(newArtnr()).toHaveFocus();
    expect(newArtnr()).toHaveValue("LED100");
    expect(newArtnr()).toHaveAttribute("aria-expanded", "false");
    expect(newArtnr()).toHaveAttribute("autocomplete", "off");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("positions against the input on open, ancestor scroll and resize, flipping above when needed", async () => {
    zoekMock.mockResolvedValue({ items: [LED], truncated: false });
    render(<LocalHarness />);
    const rect = vi.spyOn(newArtnr(), "getBoundingClientRect").mockReturnValue(new DOMRect(40, 80, 112, 36));
    await user.type(newArtnr(), "LED");
    await advance();
    const listbox = screen.getByRole("listbox");
    expect(listbox).toHaveStyle({ left: "40px", top: "120px" });
    rect.mockReturnValue(new DOMRect(20, 120, 112, 36));
    fireEvent.scroll(screen.getByRole("table").parentElement!);
    expect(listbox).toHaveStyle({ left: "20px", top: "160px" });
    rect.mockReturnValue(new DOMRect(20, window.innerHeight - 60, 112, 36));
    fireEvent.resize(window);
    expect(listbox).toHaveStyle({ top: `${window.innerHeight - 64}px`, transform: "translateY(-100%)" });
    rect.mockRestore();
  });

  it.each([
    { viewport: 375, inputLeft: 77, left: 47, width: 320 },
    { viewport: 375, inputLeft: -20, left: 8, width: 320 },
    { viewport: 300, inputLeft: 77, left: 8, width: 284 },
    { viewport: 1024, inputLeft: 77, left: 77, width: 320 },
  ])("keeps suggestions inside an $viewport px viewport for input x=$inputLeft", async ({ viewport, inputLeft, left, width }) => {
    const originalWidth = window.innerWidth;
    Object.defineProperty(window, "innerWidth", { configurable: true, value: viewport });
    zoekMock.mockResolvedValue({ items: [LED], truncated: false });
    render(<LocalHarness />);
    const rect = vi.spyOn(newArtnr(), "getBoundingClientRect").mockReturnValue(new DOMRect(inputLeft, 80, 112, 36));
    try {
      await user.type(newArtnr(), "LED");
      await advance();
      expect(screen.getByRole("listbox")).toHaveStyle({ left: `${left}px`, width: `${width}px`, top: "120px" });
      Object.defineProperty(window, "innerWidth", { configurable: true, value: 280 });
      fireEvent.resize(window);
      expect(screen.getByRole("listbox")).toHaveStyle({ left: "8px", width: "264px" });
    } finally {
      rect.mockRestore();
      Object.defineProperty(window, "innerWidth", { configurable: true, value: originalWidth });
    }
  });

  it("does not search below 2 chars and searches once after the debounce at 2+", async () => {
    render(<LocalHarness />);
    await user.type(newArtnr(), "L");
    await advance();
    expect(zoekMock).not.toHaveBeenCalled();
    await user.type(newArtnr(), "E");
    expect(zoekMock).not.toHaveBeenCalled();
    await advance();
    expect(zoekMock).toHaveBeenCalledTimes(1);
    expect(zoekMock).toHaveBeenCalledWith("LE", "test");
  });

  it("debounces rapid typing into a single call with the final term", async () => {
    render(<LocalHarness />);
    await user.type(newArtnr(), "LED10");
    await advance();
    expect(zoekMock).toHaveBeenCalledTimes(1);
    expect(zoekMock).toHaveBeenCalledWith("LED10", "test");
  });

  it("sends the rendered PRODUCTIE environment and displays the reload instruction when it no longer matches", async () => {
    zoekMock.mockResolvedValue({ items: [], truncated: false, error: "De omgeving is gewijzigd. Vernieuw deze pagina voordat je verdergaat." });
    render(<BackendEnvironmentProvider backend="production"><LocalHarness /></BackendEnvironmentProvider>);
    await user.type(newArtnr(), "LED");
    await advance();
    expect(zoekMock).toHaveBeenCalledWith("LED", "production");
    expect(screen.getByRole("alert")).toHaveTextContent("Vernieuw deze pagina");
    expect(within(screen.getByRole("listbox", { name: "Artikelen" })).queryByRole("option")).not.toBeInTheDocument();
  });

  it("new line: picking prefills the article fields and recalculates the amount", async () => {
    zoekMock.mockResolvedValue({ items: [LED], truncated: false });
    const spy = vi.fn();
    render(<LocalHarness spy={spy} />);
    await user.type(screen.getByLabelText("Aantal nieuwe lijn"), "3");
    await user.type(newArtnr(), "LED");
    await advance();
    await user.click(screen.getByRole("option", { name: /LED100/ }));

    expect(val("Artnr nieuwe lijn")).toBe("LED100");
    expect(val("Omschrijving nieuwe lijn")).toBe("Led strip NL");
    expect(val("Vprijs nieuwe lijn")).toBe("25");
    expect(val("Aankoopprijs nieuwe lijn")).toBe("12");
    expect(Number(val("Aantal nieuwe lijn"))).toBe(3);
    await advance();
    expect(val("Bedrag nieuwe lijn")).toBe("75");
    expect(val("Korting nieuwe lijn")).toBe("0");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /lijn toevoegen/i }));
    const [added] = spy.mock.calls[0][0] as LocalLijn[];
    expect(added).toMatchObject({
      artnr: "LED100",
      omschrijving: "Led strip NL",
      omschrijvingOfferte: "Led strip NL",
      verkoopprijs: 25,
      aankoopprijs: 12,
      btwKode: "",
      brutoVerkoopprijs: 0,
      bruto: 0,
    });
  });

  it("new line: manual edits after prefill stick and the dropdown stays closed", async () => {
    zoekMock.mockResolvedValue({ items: [LED], truncated: false });
    render(<LocalHarness />);
    await user.type(newArtnr(), "LED");
    await advance();
    await user.click(screen.getByRole("option", { name: /LED100/ }));
    const omschr = screen.getByLabelText("Omschrijving nieuwe lijn");
    await user.clear(omschr);
    await user.type(omschr, "Eigen tekst");
    await advance();
    expect(val("Omschrijving nieuwe lijn")).toBe("Eigen tekst");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(zoekMock).toHaveBeenCalledTimes(1);
  });

  it("new line: picking a second article overwrites the five fields again", async () => {
    zoekMock.mockResolvedValue({ items: [LED, SPOT], truncated: false });
    render(<LocalHarness />);
    await user.type(newArtnr(), "LED");
    await advance();
    await user.click(screen.getByRole("option", { name: /LED100/ }));
    await user.type(newArtnr(), "2");
    await advance();
    await user.click(screen.getByRole("option", { name: /LED200/ }));
    expect(val("Artnr nieuwe lijn")).toBe("LED200");
    expect(val("Omschrijving nieuwe lijn")).toBe("Spot FR");
    expect(val("Vprijs nieuwe lijn")).toBe("40");
    expect(val("Aankoopprijs nieuwe lijn")).toBe("20");
  });

  it("shows an empty state and still adds a free-text artnr unchanged", async () => {
    const spy = vi.fn();
    render(<LocalHarness spy={spy} />);
    await user.type(newArtnr(), "VRIJ1");
    await advance();
    expect(screen.getByText("Geen artikelen gevonden")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /lijn toevoegen/i }));
    expect((spy.mock.calls[0][0] as LocalLijn[])[0].artnr).toBe("VRIJ1");
  });

  it("shows the truncated hint", async () => {
    zoekMock.mockResolvedValue({ items: [LED], truncated: true });
    render(<LocalHarness />);
    await user.type(newArtnr(), "LED");
    await advance();
    expect(screen.getByText(/verfijn je zoekopdracht/)).toBeInTheDocument();
  });

  it("shows 'Zoeken mislukt' on error without breaking the editor", async () => {
    zoekMock.mockRejectedValue(new Error("boom"));
    const spy = vi.fn();
    render(<LocalHarness spy={spy} />);
    await user.type(newArtnr(), "LED");
    await advance();
    expect(screen.getByRole("alert")).toHaveTextContent("Zoeken mislukt");
    expect(newArtnr()).not.toHaveAttribute("aria-activedescendant");
    await user.click(screen.getByRole("button", { name: /lijn toevoegen/i }));
    expect((spy.mock.calls[0][0] as LocalLijn[])[0].artnr).toBe("LED");
  });

  it("ignores an older response that resolves after a newer one", async () => {
    let resolveOld!: (v: unknown) => void;
    zoekMock
      .mockImplementationOnce(() => new Promise((r) => (resolveOld = r)))
      .mockResolvedValueOnce({ items: [SPOT], truncated: false });
    render(<LocalHarness />);
    await user.type(newArtnr(), "LED");
    await advance();
    await user.type(newArtnr(), "2");
    await advance();
    expect(screen.getByRole("option", { name: /LED200/ })).toBeInTheDocument();
    await act(async () => {
      resolveOld({ items: [LED], truncated: false });
    });
    expect(screen.queryByRole("option", { name: /LED100/ })).not.toBeInTheDocument();
    expect(screen.getByRole("option", { name: /LED200/ })).toBeInTheDocument();
  });

  it("local mode, existing row: pick calls onChange once with all five fields; other rows untouched", async () => {
    zoekMock.mockResolvedValue({ items: [LED], truncated: false });
    const spy = vi.fn();
    const a = makeLocalLijn({ clientId: "a", artnr: "AAA", btwKode: "21" });
    const b = makeLocalLijn({ clientId: "b", artnr: "BBB" });
    render(<LocalHarness initial={[a, b]} spy={spy} />);
    const input = screen.getByRole("combobox", { name: "Artnr lijn 10" });
    await user.clear(input);
    await user.type(input, "LED");
    spy.mockClear();
    await advance();
    await user.click(screen.getByRole("option", { name: /LED100/ }));

    expect(spy).toHaveBeenCalledTimes(1);
    const next = spy.mock.calls[0][0] as LocalLijn[];
    expect(next[0]).toMatchObject({
      artnr: "LED100",
      omschrijving: "Led strip NL",
      omschrijvingOfferte: "Led strip NL",
      verkoopprijs: 25,
      aankoopprijs: 12,
      btwKode: "21",
    });
    expect(next[1]).toBe(b);
  });

  it("persisted mode, existing row: pick commits once with the prefill and recalculated amount", async () => {
    zoekMock.mockResolvedValue({ items: [LED], truncated: false });
    const lijn = makeOfflijn();
    updateOfflijnMock.mockResolvedValue({ ...lijn, artnr: "LED100" });
    const onLijnenChange = vi.fn();
    render(<PersistedHarness lijn={lijn} onLijnenChange={onLijnenChange} />);
    const input = screen.getByRole("combobox", { name: /artnr lijn/i });
    await user.clear(input);
    await user.type(input, "LED");
    await advance();
    await user.click(screen.getByRole("option", { name: /LED100/ }));
    await advance(30);

    expect(updateOfflijnMock).toHaveBeenCalledTimes(1);
    const patch = updateOfflijnMock.mock.calls[0][3];
    expect(Object.keys(patch).sort()).toEqual([...FIVE, "bedrag"].sort());
    expect(patch.bedrag).toBe(lijn.aantal * LED.verkoopprijs);
    expect(patch.artnr).toBe("LED100");
    expect(onLijnenChange).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("persisted mode, failed commit: shows the error and keeps the picked value", async () => {
    zoekMock.mockResolvedValue({ items: [LED], truncated: false });
    const lijn = makeOfflijn();
    updateOfflijnMock.mockRejectedValue(new Error("Opslaan mislukt"));
    render(<PersistedHarness lijn={lijn} />);
    const input = screen.getByRole("combobox", { name: /artnr lijn/i });
    await user.clear(input);
    await user.type(input, "LED");
    await advance();
    await user.click(screen.getByRole("option", { name: /LED100/ }));
    await advance(30);

    expect(screen.getByText("Opslaan mislukt")).toBeInTheDocument();
    expect(input).toHaveValue("LED100");
    expect(updateOfflijnMock).toHaveBeenCalledTimes(1);
  });

  it.each(["titel", "subtotaal", "kolomtitel", "infolijn"] as const)(
    "new-line type %s renders no artnr input or lookup",
    async (kind) => {
      render(<LocalHarness />);
      await user.selectOptions(screen.getByRole("combobox", { name: "Type nieuwe lijn" }), kind);
      expect(screen.queryByRole("combobox", { name: "Artnr nieuwe lijn" })).not.toBeInTheDocument();
      expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    }
  );

  it("existing non-artikel rows render no artnr input", () => {
    const titel = makeLocalLijn({ clientId: "t", artnr: "K00", omschrijving: "Sectie" });
    render(<LocalHarness initial={[titel]} />);
    expect(screen.queryByRole("combobox", { name: /^Artnr lijn/ })).not.toBeInTheDocument();
  });

  it("Escape closes the dropdown", async () => {
    zoekMock.mockResolvedValue({ items: [LED], truncated: false });
    render(<LocalHarness />);
    await user.type(newArtnr(), "LED");
    await advance();
    expect(screen.getByRole("listbox")).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("ArrowDown + Enter selects the highlighted item", async () => {
    zoekMock.mockResolvedValue({ items: [LED, SPOT], truncated: false });
    render(<LocalHarness />);
    expect(newArtnr()).toHaveAttribute("aria-expanded", "false");
    expect(newArtnr()).not.toHaveAttribute("aria-activedescendant");
    await user.type(newArtnr(), "LED");
    await advance();
    const listbox = screen.getByRole("listbox");
    expect(newArtnr()).toHaveAttribute("aria-expanded", "true");
    expect(newArtnr()).toHaveAttribute("aria-controls", listbox.id);
    const options = within(listbox).getAllByRole("option");
    expect(options[0]).toHaveAttribute("aria-selected", "false");
    await user.keyboard("{ArrowDown}");
    expect(newArtnr()).toHaveAttribute("aria-activedescendant", options[0].id);
    expect(options[0]).toHaveAttribute("aria-selected", "true");
    await user.keyboard("{ArrowUp}");
    expect(newArtnr()).toHaveAttribute("aria-activedescendant", options[1].id);
    expect(options[0]).toHaveAttribute("aria-selected", "false");
    expect(options[1]).toHaveAttribute("aria-selected", "true");
    expect(newArtnr()).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(newArtnr()).toHaveAttribute("aria-expanded", "false");
    expect(newArtnr()).not.toHaveAttribute("aria-activedescendant");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    await user.type(newArtnr(), "2");
    await advance();
    await user.keyboard("{ArrowUp}{Enter}");
    expect(val("Artnr nieuwe lijn")).toBe("LED200");
    expect(val("Omschrijving nieuwe lijn")).toBe("Spot FR");
    expect(newArtnr()).toHaveAttribute("aria-expanded", "false");
    expect(newArtnr()).not.toHaveAttribute("aria-activedescendant");
  });

  it("does not reference an active option when the search is empty", async () => {
    zoekMock.mockResolvedValue({ items: [], truncated: false });
    render(<LocalHarness />);
    await user.type(newArtnr(), "XX");
    await advance();
    await user.keyboard("{ArrowDown}{ArrowUp}{Enter}");
    expect(newArtnr()).toHaveValue("XX");
    expect(newArtnr()).not.toHaveAttribute("aria-activedescendant");
    expect(within(screen.getByRole("listbox")).queryByRole("option")).not.toBeInTheDocument();
    expect(screen.getByText("Geen artikelen gevonden")).toBeVisible();
  });

  it("links persisted and local row comboboxes to their own listboxes", async () => {
    zoekMock.mockResolvedValue({ items: [LED], truncated: false });
    updateOfflijnMock.mockResolvedValue(makeOfflijn());
    render(<><LocalHarness initial={[makeLocalLijn({ clientId: "local-1" })]} /><PersistedHarness lijn={makeOfflijn()} /></>);
    const inputs = screen.getAllByRole("combobox", { name: /^Artnr/ });
    expect(new Set(inputs.map((input) => input.getAttribute("aria-controls"))).size).toBe(inputs.length);
    for (const input of inputs.filter((input) => input.getAttribute("aria-label") !== "Artnr nieuwe lijn")) {
      await user.clear(input);
      await user.type(input, "LED");
      await advance();
      const listbox = screen.getByRole("listbox");
      expect(input).toHaveAttribute("aria-controls", listbox.id);
      await user.keyboard("{ArrowDown}");
      expect(input).toHaveAttribute("aria-activedescendant", within(listbox).getByRole("option").id);
      await user.keyboard("{Escape}");
      expect(input).toHaveAttribute("aria-expanded", "false");
    }
  });

  it("Enter without a highlighted item does not select; persisted Enter still commits the typed value", async () => {
    zoekMock.mockResolvedValue({ items: [LED], truncated: false });
    const lijn = makeOfflijn();
    updateOfflijnMock.mockResolvedValue({ ...lijn, artnr: "LEDX" });
    render(<PersistedHarness lijn={lijn} />);
    const input = screen.getByRole("combobox", { name: /artnr lijn/i });
    await user.clear(input);
    await user.type(input, "LEDX");
    await advance();
    await user.keyboard("{Enter}");
    await advance(30);
    expect(updateOfflijnMock).toHaveBeenCalledTimes(1);
    expect(updateOfflijnMock).toHaveBeenCalledWith(100, 1, 10, { artnr: "LEDX" });
  });
});
