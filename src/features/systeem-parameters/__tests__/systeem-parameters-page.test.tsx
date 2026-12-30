import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, updateSysteemParameters } from "@/lib/api-client";
import { confirmNavigation, UNSAVED_CHANGES_MESSAGE } from "@/lib/unsaved-changes";
import { SysteemParametersPage } from "../components/systeem-parameters-page";
import type { SysteemParameters } from "../types";

vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/api-client")>(),
  updateSysteemParameters: vi.fn(),
}));

const parameters: SysteemParameters = {
  canWrite: true,
  groepen: [
    {
      key: "bedrijfsgegevens", label: "Bedrijfsgegevens",
      velden: [
        { name: "telefoon", label: "Telefoon", type: "string", maxLength: 30, readOnly: false },
        { name: "admin", label: "Beheerders", type: "string", readOnly: true },
      ],
    },
    {
      key: "tarieven", label: "Tarieven en termijnen",
      velden: [
        { name: "dagen_lever", label: "Dagen levering", type: "integer", readOnly: false },
        { name: "uurloon", label: "Uurloon", type: "decimal", readOnly: true },
      ],
    },
    {
      key: "communicatie", label: "Communicatie",
      velden: [{ name: "mailkop", label: "Mailkop", type: "string", multiline: true, maxLength: 1000, readOnly: true }],
    },
    {
      key: "vlaggen", label: "Actieve opties en vlaggen",
      velden: [
        { name: "swLijnen", label: "Lege lijnen overnemen", type: "boolean", readOnly: false },
        { name: "swNummering", label: "Nummering met jaartal", type: "boolean", readOnly: true },
      ],
    },
  ],
  waarden: { telefoon: "0000", admin: null, dagen_lever: 5, uurloon: 12.5, mailkop: "Regel 1\nRegel 2", swLijnen: true, swNummering: null },
};

function change(name: string, value: string) {
  fireEvent.change(screen.getByLabelText(name), { target: { value } });
}

describe("SysteemParametersPage", () => {
  beforeEach(() => vi.resetAllMocks());

  it("renders groups, input kinds and the API's read-only fields", () => {
    render(<SysteemParametersPage initialParameters={parameters} />);
    expect(within(screen.getByRole("navigation", { name: "Parametergroepen" })).getByRole("link", { name: "Communicatie" }))
      .toHaveAttribute("href", "#systeem-parameters-communicatie");
    expect(screen.getByRole("heading", { name: "Bedrijfsgegevens" })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Telefoon" })).toHaveAttribute("maxlength", "30");
    expect(screen.getByRole("textbox", { name: "Beheerders" })).toBeDisabled();
    expect(screen.getByRole("textbox", { name: "Beheerders" })).toHaveValue("");
    expect(screen.getByRole("spinbutton", { name: "Dagen levering" })).toHaveAttribute("step", "1");
    expect(screen.getByRole("spinbutton", { name: "Uurloon" })).toHaveValue(12.5);
    expect(screen.getByRole("textbox", { name: "Mailkop" }).tagName).toBe("TEXTAREA");
    expect(screen.getByRole("textbox", { name: "Mailkop" })).toHaveValue("Regel 1\nRegel 2");
    expect(screen.getByRole("textbox", { name: "Mailkop" })).toBeDisabled();
    expect(screen.getByRole("checkbox", { name: "Lege lijnen overnemen" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Nummering met jaartal" })).toHaveAttribute("aria-checked", "mixed");
    expect(screen.getAllByText("Alleen-lezen")).toHaveLength(4);
    expect(screen.getByRole("button", { name: "Opslaan" })).toBeDisabled();
  });

  it("filters across groups by label and exact backend field name, including empty results", () => {
    render(<SysteemParametersPage initialParameters={parameters} />);
    change("Zoek parameters", "  LEGE LIJNEN  ");
    expect(screen.getByRole("checkbox", { name: "Lege lijnen overnemen" })).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "Telefoon" })).not.toBeInTheDocument();
    change("Zoek parameters", "dagen_lever");
    expect(screen.getByRole("spinbutton", { name: "Dagen levering" })).toBeInTheDocument();
    change("Zoek parameters", "geen-fictief-resultaat");
    expect(screen.getByRole("status")).toHaveTextContent("Geen systeemparameters gevonden.");
    expect(screen.queryByRole("navigation", { name: "Parametergroepen" })).not.toBeInTheDocument();
  });

  it("does not save hidden edits when Enter is pressed in search", async () => {
    const user = userEvent.setup();
    render(<SysteemParametersPage initialParameters={parameters} />);
    change("Telefoon", "0001");
    const search = screen.getByRole("searchbox", { name: "Zoek parameters" });
    await user.type(search, "mailkop");
    expect(screen.queryByRole("textbox", { name: "Telefoon" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Opslaan" })).toBeEnabled();
    await user.keyboard("{Enter}");
    expect(updateSysteemParameters).not.toHaveBeenCalled();
  });

  it("sends only real changes, even across filtered sections, and uses the saved response", async () => {
    let resolveSave!: (value: SysteemParameters) => void;
    const save = new Promise<SysteemParameters>((resolve) => { resolveSave = resolve; });
    vi.mocked(updateSysteemParameters).mockReturnValue(save);
    render(<SysteemParametersPage initialParameters={parameters} />);
    change("Telefoon", "0001");
    change("Telefoon", "0000");
    change("Beheerders", "NIET-OPSLAAN");
    change("Dagen levering", "9");
    fireEvent.click(screen.getByRole("checkbox", { name: "Lege lijnen overnemen" }));
    change("Zoek parameters", "mailkop");
    fireEvent.click(screen.getByRole("button", { name: "Opslaan" }));
    expect(updateSysteemParameters).toHaveBeenCalledExactlyOnceWith({ dagen_lever: 9, swLijnen: false });
    expect(screen.getByRole("button", { name: "Opslaan…" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Annuleren" })).toBeDisabled();

    resolveSave({ ...parameters, waarden: { ...parameters.waarden, dagen_lever: 9, swLijnen: false, telefoon: "0002" } });
    expect(await screen.findByRole("status")).toHaveTextContent("Systeemparameters opgeslagen.");
    change("Zoek parameters", "");
    expect(screen.getByRole("textbox", { name: "Telefoon" })).toHaveValue("0002");
    expect(screen.getByRole("spinbutton", { name: "Dagen levering" })).toHaveValue(9);
    expect(screen.getByRole("button", { name: "Opslaan" })).toBeDisabled();
  });

  it("warns before leaving with unsaved edits and stops warning after saving or canceling", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    vi.mocked(updateSysteemParameters).mockResolvedValue({
      ...parameters, waarden: { ...parameters.waarden, telefoon: "0001" },
    });
    try {
      render(<SysteemParametersPage initialParameters={parameters} />);
      expect(confirmNavigation()).toBe(true);
      expect(confirm).not.toHaveBeenCalled();
      change("Telefoon", "0001");
      expect(confirmNavigation()).toBe(false);
      expect(confirm).toHaveBeenCalledWith(UNSAVED_CHANGES_MESSAGE);
      fireEvent.click(screen.getByRole("button", { name: "Opslaan" }));
      expect(await screen.findByRole("status")).toHaveTextContent("Systeemparameters opgeslagen.");
      expect(confirmNavigation()).toBe(true);
      change("Dagen levering", "");
      expect(confirmNavigation()).toBe(false);
      fireEvent.click(screen.getByRole("button", { name: "Annuleren" }));
      expect(confirmNavigation()).toBe(true);
      expect(confirm).toHaveBeenCalledTimes(2);
    } finally {
      confirm.mockRestore();
    }
  });

  it("disables previously editable inputs and hides save actions if canWrite is false", () => {
    render(<SysteemParametersPage initialParameters={{ ...parameters, canWrite: false }} />);
    expect(screen.getByRole("textbox", { name: "Telefoon" })).toBeDisabled();
    expect(screen.getByRole("checkbox", { name: "Lege lijnen overnemen" })).toHaveAttribute("aria-disabled", "true");
    expect(screen.queryByRole("button", { name: "Opslaan" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Annuleren" })).not.toBeInTheDocument();
    expect(updateSysteemParameters).not.toHaveBeenCalled();
  });

  it("does not send a cleared numeric value and can cancel all edits", () => {
    render(<SysteemParametersPage initialParameters={parameters} />);
    change("Dagen levering", "");
    fireEvent.click(screen.getByRole("button", { name: "Opslaan" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Dagen levering: geef een geheel getal op.");
    expect(updateSysteemParameters).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Annuleren" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByRole("spinbutton", { name: "Dagen levering" })).toHaveValue(5);
    expect(screen.getByRole("button", { name: "Opslaan" })).toBeDisabled();
  });

  it.each([
    [400, "Onbekende referentie voor dit veld."],
    [403, "Deze omgeving is alleen-lezen."],
    [409, "De systeemparameters worden elders gewijzigd."],
  ])("shows the API error %s and retains edits", async (status, message) => {
    vi.mocked(updateSysteemParameters).mockRejectedValue(new ApiError(status, "Ongeldig verzoek", message));
    render(<SysteemParametersPage initialParameters={parameters} />);
    change("Telefoon", "0001");
    fireEvent.click(screen.getByRole("button", { name: "Opslaan" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(screen.getByRole("textbox", { name: "Telefoon" })).toHaveValue("0001");
    await waitFor(() => expect(screen.getByRole("button", { name: "Opslaan" })).toBeEnabled());
  });
});
