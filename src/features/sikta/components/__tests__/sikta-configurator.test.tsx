import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/http";
import type { SiktaInput, SiktaPreview } from "@/lib/api/sikta";
import { SiktaConfigurator } from "../sikta-configurator";

const api = vi.hoisted(() => ({
  previewSikta: vi.fn(),
  confirmSikta: vi.fn(),
  getSiktaConfiguration: vi.fn(),
}));
vi.mock("@/lib/api/sikta", async (original) => ({ ...(await original<object>()), ...api }));
vi.mock("../sikta-viewer", () => ({ SiktaViewer: () => <div data-testid="viewer" /> }));

const document = { type: "offerte", offnr: 1, versie: 2 } as const;
const options = (...codes: string[]) => codes.map((code) => ({ code, label: `optie ${code}` }));

function preview(input: SiktaInput, patch: Partial<SiktaPreview> = {}): SiktaPreview {
  const choice = input.choice;
  const complete = Boolean(choice.hinge && choice.coat);
  return {
    options: {
      type: options("S40M", "S50M", "S35F", "S999"), ip: [], led: [], bundel: [], body: options("21"),
      hinge: options("01", "05", "80"), skirt: options("05"), coat: options("00", "01"),
      montage: options("M10"), monKleur: [], monExtra: [], filter: [], driver: [],
    },
    choice: {
      type: "S50M", ip: "", led: "", bundel: "", body: choice.body ?? "", hinge: choice.hinge ?? "",
      skirt: choice.skirt ?? "", coat: choice.coat ?? "", montage: "", monKleur: "", monExtra: "",
      filter: "", driver: "",
    },
    cleared: [],
    errors: complete ? [] : [{ code: "KEUZE_ONTBREEKT", field: "coat", message: "Maak een keuze voor coat." }],
    colorParts: choice.hinge === "80" ? ["hinge"] : [],
    colorOptions: {
      soorten: [{ code: "RAL", label: "RAL" }],
      afwerkingen: [{ code: "M", label: "Mat", soort: "RAL" }],
      technieken: [{ code: "P", label: "Poeder", afwerking: "M", soorten: "RAL,NCS" }],
      specialPowder: [], specialCustom: [],
    },
    teVerwijderen: [], kleurTbd: input.kleurTbd, artnr: "S50M.TEST", omschrijving: "Sikta testspot",
    aantal: input.aantal, korting: input.korting ?? 10, voorgesteldeKorting: 10,
    lines: [{ rol: "spot", artnr: "S50M.TEST", omschrijving: "Spot", aantal: input.aantal, verkoopprijs: 100, korting: 10, bedrag: 90 }],
    stuklijst: [],
    token: `token-${choice.coat ?? "leeg"}-${input.aantal}`,
    ...patch,
  };
}

async function chooseHingeAndCoat(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole("radio", { name: "Hinge: optie 01" }));
  await user.click(screen.getByRole("radio", { name: "Coat: optie 01" }));
}

const confirmButton = () => screen.getByRole("button", { name: "Toevoegen" });

describe("SiktaConfigurator", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    api.previewSikta.mockImplementation((_doc, input: SiktaInput) => Promise.resolve(preview(input)));
    api.confirmSikta.mockResolvedValue({ artnr: "S50M.TEST", subgroepnr: 1, lijnnrs: [10] });
  });

  it("groups the offered models per family and sends the chosen type", async () => {
    const user = userEvent.setup();
    render(<SiktaConfigurator document={document} onClose={vi.fn()} onSaved={vi.fn()} />);

    const opbouw = await screen.findByRole("radiogroup", { name: "Opbouw" });
    expect(within(opbouw).getByRole("radio", { name: "Model: Sikta 50 M10" })).toBeChecked();
    expect(within(screen.getByRole("radiogroup", { name: "Inbouw trimless" })).getByRole("radio", { name: "Model: Sikta 35 Fix" })).toBeInTheDocument();
    expect(within(screen.getByRole("radiogroup", { name: "Overige" })).getByRole("radio", { name: "Model: optie S999" })).toBeInTheDocument();

    await user.click(within(opbouw).getByRole("radio", { name: "Model: Sikta 40 M10" }));
    await waitFor(() => expect(api.previewSikta.mock.lastCall![1].choice).toMatchObject({ type: "S40M" }));
  });

  it("carries the Nomaled wordmark", async () => {
    render(<SiktaConfigurator document={document} onClose={vi.fn()} onSaved={vi.fn()} />);
    expect(await screen.findByRole("img", { name: "Nomaled" })).toHaveTextContent("Nomaled");
  });

  it("links to Sikta-stamdata without navigating away from the draft", () => {
    render(<SiktaConfigurator document={document} onClose={vi.fn()} onSaved={vi.fn()} />);
    const link = screen.getByRole("link", { name: "Sikta-stamdata beheren (nieuw tabblad)" });
    expect(link).toHaveAttribute("href", "/beheer/sikta");
    expect(link).toHaveAttribute("target", "_blank");
  });

  it("blocks confirming until the preview has no errors and sends its token", async () => {
    const user = userEvent.setup();
    const onSaved = vi.fn();
    render(<SiktaConfigurator document={document} onClose={vi.fn()} onSaved={onSaved} />);

    expect(await screen.findByText("Maak een keuze voor coat.")).toBeInTheDocument();
    expect(confirmButton()).toBeDisabled();

    await chooseHingeAndCoat(user);
    await waitFor(() => expect(confirmButton()).toBeEnabled());
    await user.click(confirmButton());

    expect(api.confirmSikta).toHaveBeenCalledExactlyOnceWith(
      document,
      { choice: { type: "S50M", hinge: "01", coat: "01" }, colors: {}, kleurTbd: false, aantal: 1 },
      "token-01-1",
    );
    expect(onSaved).toHaveBeenCalledOnce();
  });

  it("disables confirming while a newer preview is pending", async () => {
    const user = userEvent.setup();
    render(<SiktaConfigurator document={document} onClose={vi.fn()} onSaved={vi.fn()} />);
    await chooseHingeAndCoat(user);
    await waitFor(() => expect(confirmButton()).toBeEnabled());

    api.previewSikta.mockReturnValue(new Promise(() => {}));
    await user.type(screen.getByLabelText("Aantal"), "2");

    expect(confirmButton()).toBeDisabled();
  });

  it("previews again after a 409 and keeps the dialog open", async () => {
    const user = userEvent.setup();
    const onSaved = vi.fn();
    api.confirmSikta.mockRejectedValue(new ApiError(409, "Het document werd intussen gewijzigd."));
    render(<SiktaConfigurator document={document} onClose={vi.fn()} onSaved={onSaved} />);
    await chooseHingeAndCoat(user);
    await waitFor(() => expect(confirmButton()).toBeEnabled());
    const calls = api.previewSikta.mock.calls.length;

    await user.click(confirmButton());

    expect(await screen.findByRole("alert")).toHaveTextContent("intussen gewijzigd");
    await waitFor(() => expect(api.previewSikta.mock.calls.length).toBe(calls + 1));
    expect(onSaved).not.toHaveBeenCalled();
  });

  it("asks for the special colour of a part with code 80", async () => {
    const user = userEvent.setup();
    render(<SiktaConfigurator document={document} onClose={vi.fn()} onSaved={vi.fn()} />);

    await user.click(await screen.findByRole("radio", { name: "Hinge: optie 80" }));
    await user.selectOptions(await screen.findByLabelText("Kleursoort Hinge"), "RAL");
    await user.type(screen.getByLabelText("Kleurcode Hinge"), "9010");
    await user.selectOptions(screen.getByLabelText("Afwerking Hinge"), "M");
    await user.selectOptions(screen.getByLabelText("Techniek Hinge"), "P");

    await waitFor(() =>
      expect(api.previewSikta.mock.lastCall![1].colors).toEqual({
        hinge: { soort: "RAL", kode: "9010", afwerking: "M", techniek: "P" },
      }),
    );
  });

  it("offers the non-finish fields as dropdowns", async () => {
    const user = userEvent.setup();
    render(<SiktaConfigurator document={document} onClose={vi.fn()} onSaved={vi.fn()} />);

    await user.selectOptions(await screen.findByRole("combobox", { name: "Bevestiging" }), "M10");

    await waitFor(() => expect(api.previewSikta.mock.lastCall![1].choice).toMatchObject({ montage: "M10" }));
    expect(screen.queryByRole("combobox", { name: "IP-waarde" })).not.toBeInTheDocument();
  });

  it("stays open on a click outside the popup", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(<SiktaConfigurator document={document} onClose={onClose} onSaved={vi.fn()} />);
    await screen.findByRole("radio", { name: "Hinge: optie 01" });

    await user.click(window.document.querySelector('[data-slot="dialog-overlay"]')!);
    expect(onClose).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Annuleren" }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("undoes the last choice", async () => {
    const user = userEvent.setup();
    render(<SiktaConfigurator document={document} onClose={vi.fn()} onSaved={vi.fn()} />);
    await chooseHingeAndCoat(user);

    await user.click(screen.getByRole("button", { name: "Ongedaan maken" }));

    expect(screen.getByRole("radio", { name: "Coat: optie 01" })).not.toBeChecked();
    expect(screen.getByRole("radio", { name: "Hinge: optie 01" })).toBeChecked();
  });

  it("reopens an existing spot line with its choices and the lines it replaces", async () => {
    api.getSiktaConfiguration.mockResolvedValue({
      lijnnr: 30, artnr: "S50M.TEST", maatwerkArtikel: false, aantal: 3, korting: 5,
      choice: { type: "S50M", hinge: "05", coat: "01" }, colors: {}, kleurTbd: false, onbekendeLijnen: ["X.1"],
    });
    api.previewSikta.mockImplementation((_doc, input: SiktaInput) =>
      Promise.resolve(preview(input, { teVerwijderen: [{ lijnnr: 40, artnr: "DRV" }] })),
    );
    render(<SiktaConfigurator document={{ type: "bon", bonnr: 7 }} lijnnr={30} onClose={vi.fn()} onSaved={vi.fn()} />);

    expect(await screen.findByText("Vervangt ook: lijn 40 (DRV).")).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Hinge: optie 05" })).toBeChecked();
    expect(screen.getByText(/niet herkend en worden vervangen: X\.1/)).toBeInTheDocument();
    expect(screen.getByLabelText("Aantal")).toHaveValue("3");
    expect(api.previewSikta.mock.lastCall![1]).toMatchObject({ lijnnr: 30, aantal: 3, korting: 5 });
    const summary = screen.getByRole("region", { name: "Voorstel" });
    expect(within(summary).getByText("Sikta testspot")).toBeInTheDocument();
  });
});
