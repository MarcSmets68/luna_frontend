import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { ApiError } from "@/lib/api/http";
import { getDossier, getDossierConfig, saveDossier } from "@/lib/api/dossiers";
import { DossierForm } from "../dossier-form";
import { PlaatsingDossierTools } from "@/features/plaatsingen/components/plaatsing-dossier-tools";

const navigation = vi.hoisted(() => ({ replace: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => navigation }));
vi.mock("@/lib/api/dossiers", () => ({ saveDossier: vi.fn(), getDossier: vi.fn(), getDossierConfig: vi.fn() }));

beforeEach(() => {
  vi.resetAllMocks();
});

describe("deel 4 dossiers", () => {
  it("F01: edits a contact, removes another, and leaves unedited hours omitted", async () => {
    const user = userEvent.setup();
    vi.mocked(saveDossier).mockResolvedValue({ kop: { projectnr: 5 } });
    render(<DossierForm kind="project" nr={5} backHref="/projecten/5" klantContactEnabled={false}
      initial={{ kop: { klnr: 42, timing: true }, version: "v1",
        contacten: [{ lijnnr: 1, naam: "Contact A" }, { lijnnr: 2, naam: "Contact B" }],
        uren: [{ lijnnr: 1, aantal_uren: 2 }] }} />);
    const first = within(screen.getByRole("region", { name: "Contacten regel 1" })).getByRole("textbox", { name: "Naam" });
    await user.type(first, " nieuw");
    await user.click(screen.getByRole("button", { name: "Regel 2 verwijderen" }));
    expect(saveDossier).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Opslaan" }));
    expect(saveDossier).toHaveBeenCalledExactlyOnceWith("project", 5, {
      kop: {}, version: "v1", contacten: [{ lijnnr: 1, naam: "Contact A nieuw" }],
    });
    expect(navigation.replace).toHaveBeenCalledWith("/projecten/5");
    expect(screen.queryByText(/cheque/i)).not.toBeInTheDocument();
  });

  it("F02: a checked category does not satisfy timing; a date does", async () => {
    const user = userEvent.setup();
    vi.mocked(saveDossier).mockResolvedValue({ kop: { projectnr: 5 } });
    render(<DossierForm kind="project" backHref="/projecten" klantContactEnabled={false} initial={{ kop: { klnr: 42, timing: false } }} />);
    await user.click(screen.getByLabelText("Check: inbouw"));
    await user.click(screen.getByRole("button", { name: "Opslaan" }));
    expect(screen.getByRole("alert")).toHaveTextContent("minstens een datum");
    expect(saveDossier).not.toHaveBeenCalled();
    await user.type(screen.getByLabelText("Te bestellen: opbouw"), "2026-12-22");
    await user.click(screen.getByRole("button", { name: "Opslaan" }));
    expect(saveDossier).toHaveBeenCalledExactlyOnceWith("project", undefined, {
      kop: { klnr: 42, timing: false, check_inbouw: true, datum_opbouw: "2026-12-22" }, version: undefined,
    });
  });

  it("F05: reads contact notes with writes off; shows edit only when enabled", async () => {
    vi.mocked(getDossierConfig).mockResolvedValueOnce({ writesEnabled: false, geenTimingDefault: true, klantContactEnabled: false });
    vi.mocked(getDossier).mockResolvedValue({ kop: { contact: "2026-12-09" }, notities: [{ lijnnr: 1000, datum: "2026-12-09", id: "TEST", opm: "Gebeld" }] });
    const first = render(<PlaatsingDossierTools planr={7} />);
    expect(await screen.findByText("Gebeld")).toBeInTheDocument();
    expect(screen.getByRole("note")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Bewerken" })).not.toBeInTheDocument();
    first.unmount();

    vi.mocked(getDossierConfig).mockResolvedValue({ writesEnabled: true, geenTimingDefault: true, klantContactEnabled: false });
    render(<PlaatsingDossierTools planr={7} backHref="/plaatsingen?page=2" />);
    expect(await screen.findByRole("link", { name: "Bewerken" })).toHaveAttribute("href", "/plaatsingen/7/bewerken?returnTo=%2Fplaatsingen%3Fpage%3D2");
  });

  it.each([["", "Niet ingevuld (opgeslagen)"], ["Regie", "Regie (opgeslagen)"]])(
    "allows a note-only save with retained placement method %j",
    async (plaatsing, label) => {
      const user = userEvent.setup();
      vi.mocked(saveDossier).mockResolvedValue({ kop: { planr: 7 } });
      render(<DossierForm kind="plaatsing" nr={7} backHref="/plaatsingen/7" klantContactEnabled={false}
        initial={{ kop: { klnr: 42, plaatsing }, version: "v1" }} />);
      const way = screen.getByRole("combobox", { name: "Plaatsingswijze" });
      expect(way).toHaveValue(plaatsing);
      await user.selectOptions(way, "Gratis");
      await user.selectOptions(way, within(way).getByRole("option", { name: label }));
      await user.click(screen.getByRole("button", { name: "Notitie toevoegen" }));
      await user.type(screen.getByLabelText("Notitie"), "Planning bevestigd");
      await user.click(screen.getByRole("button", { name: "Opslaan" }));
      expect(saveDossier).toHaveBeenCalledExactlyOnceWith("plaatsing", 7, {
        kop: {}, version: "v1", notities: [{ opm: "Planning bevestigd" }],
      });
    },
  );

  it("F05/F08: explicitly clears notes, uses the current token, and retains the draft on conflict", async () => {
    const user = userEvent.setup();
    vi.mocked(saveDossier).mockRejectedValue(new ApiError(409, "Dossier is gewijzigd."));
    render(<DossierForm kind="plaatsing" nr={7} backHref="/plaatsingen/7" klantContactEnabled={false} initial={{
      kop: { klnr: 42, plaatsing: "Gratis", project: "PM1", bonnr: 19 }, version: "v1",
      notities: [{ lijnnr: 1000, opm: "Oud" }],
    }} />);
    await user.click(screen.getByRole("button", { name: "Regel 1 verwijderen" }));
    await user.type(screen.getByLabelText("Werfstraat"), "Werf 1");
    await user.click(screen.getByRole("button", { name: "Opslaan" }));
    expect(saveDossier).toHaveBeenCalledExactlyOnceWith("plaatsing", 7, {
      kop: { ladres: "Werf 1" }, version: "v1", notities: [],
    });
    expect(await screen.findByRole("alert")).toHaveTextContent("Dossier is gewijzigd.");
    expect(screen.getByLabelText("Werfstraat")).toHaveValue("Werf 1");
    expect(navigation.replace).not.toHaveBeenCalled();
  });
});
