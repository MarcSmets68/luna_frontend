import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { boekTaakActie, getTaak, getTaken, type TaakDetail } from "@/lib/api/npp-uitvoering";
import { TaakDetailView } from "../taak-detail-view";
import { TakenLijst } from "../taken-lijst";

const { push } = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/lib/api/npp-uitvoering", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/api/npp-uitvoering")>(),
  getTaken: vi.fn(),
  getTaak: vi.fn(),
  boekTaakActie: vi.fn(),
}));

const key = { mode: "verpakking", bonnr: 12345, groepnr: 2, lijnnr: 10 } as const;
const detail: TaakDetail = {
  ...key,
  klant: "Voorbeeld",
  artnr: "LUNA-01",
  omschrijving: "Wandverlichting",
  aantal: 2,
  gereserveerd: 2,
  effectiefGereserveerd: 2,
  levDatum: "2026-12-10",
  status: "open",
  operator: "",
  writesEnabled: true,
  beschikbaar: true,
  onderdelen: [{ lijnnr: 1, configuratie: 3, artnr: "A-01", omschrijving: "Profiel" }],
};

beforeEach(() => vi.resetAllMocks());

describe("NPP uitvoering", () => {
  it("disambiguates a scan before opening an exact bon/groep/regel", async () => {
    const user = userEvent.setup();
    vi.mocked(getTaken).mockResolvedValue({
      items: [detail, { ...detail, groepnr: 3, lijnnr: 20 }],
      writesEnabled: false,
    });
    render(<TakenLijst mode="verpakking" />);
    await screen.findByRole("link", { name: /Bon 12345 · Groep 2 · Regel 10/ });
    const input = screen.getByRole("textbox", { name: "Bon of bon/groep" });
    await user.type(input, "BON001,2345{enter}");
    expect(screen.getByText(/Meerdere taken gevonden/)).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
    await user.clear(input);
    await user.type(input, "12345/3{enter}");
    expect(push).toHaveBeenCalledWith("/npp/uitvoering/verpakking/12345/3/20");
  });

  it("shows the assembly reservation handoff but no action in read-only mode", async () => {
    const task = { ...key, mode: "assemblage" } as const;
    vi.mocked(getTaak).mockResolvedValue({ ...detail, ...task, writesEnabled: false });
    render(<TaakDetailView taak={task} />);
    expect(await screen.findByText(/Alleen lezen/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Start" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Reservaties voor deze bon/ }))
      .toHaveAttribute("href", "/npp/reservaties/12345?groepnr=2&mode=productie");
    expect(boekTaakActie).not.toHaveBeenCalled();
  });

  it.each(["99999", "12345"])("accepts a new scan after %s without manually clearing", async (scan) => {
    const user = userEvent.setup();
    vi.mocked(getTaken).mockResolvedValue({
      items: [detail, { ...detail, groepnr: 3, lijnnr: 20 }],
      writesEnabled: false,
    });
    render(<TakenLijst mode="verpakking" />);
    await screen.findByRole("link", { name: /Bon 12345 · Groep 2 · Regel 10/ });
    const input = screen.getByRole("textbox", { name: "Bon of bon/groep" });
    await user.type(input, `${scan}{enter}`);
    expect(push).not.toHaveBeenCalled();
    await user.keyboard("12345/3{enter}");
    expect(push).toHaveBeenCalledWith("/npp/uitvoering/verpakking/12345/3/20");
  });

  it("displays each returned configuration number next to its part", async () => {
    vi.mocked(getTaak).mockResolvedValue({
      ...detail,
      onderdelen: [
        ...detail.onderdelen,
        { ...detail.onderdelen[0], configuratie: 4 },
        { lijnnr: 2, artnr: "B-02", omschrijving: "Klem", aantal: 2 },
      ],
    });
    render(<TaakDetailView taak={key} />);
    expect(await screen.findByText(/A-01 · Profiel · Configuratie 3/)).toBeInTheDocument();
    expect(screen.getByText(/A-01 · Profiel · Configuratie 4/)).toBeInTheDocument();
    expect(screen.getByText(/B-02 · Klem · Aantal 2/)).not.toHaveTextContent("Configuratie");
  });

  it("uses the server state for start, pause, resume, stop and confirmed finish", async () => {
    const user = userEvent.setup();
    vi.mocked(getTaak).mockResolvedValue(detail);
    vi.mocked(boekTaakActie)
      .mockResolvedValueOnce({ ...detail, status: "actief" })
      .mockResolvedValueOnce({ ...detail, status: "gepauzeerd" })
      .mockResolvedValueOnce({ ...detail, status: "actief" })
      .mockResolvedValueOnce({ ...detail, status: "gestopt" })
      .mockResolvedValueOnce({ ...detail, status: "actief" })
      .mockResolvedValueOnce({ ...detail, status: "afgewerkt", beschikbaar: false });
    render(<TaakDetailView taak={key} />);
    await user.click(await screen.findByRole("button", { name: "Start" }));
    await user.click(await screen.findByRole("button", { name: "Pauze" }));
    await user.click(await screen.findByRole("button", { name: "Hervatten" }));
    await user.click(await screen.findByRole("button", { name: "Stop" }));
    await user.click(await screen.findByRole("button", { name: "Start" }));
    await user.click(await screen.findByRole("button", { name: "Afwerken" }));
    expect(boekTaakActie).toHaveBeenCalledTimes(5);
    await user.type(screen.getByLabelText("Interne magazijnlocatie (optioneel)"), "A-1");
    await user.click(screen.getByRole("button", { name: "Afwerken bevestigen" }));
    expect(await screen.findByText("Status: Afgewerkt")).toBeInTheDocument();
    expect(vi.mocked(boekTaakActie).mock.calls).toEqual([
      [key, "start", undefined], [key, "pauze", undefined], [key, "start", undefined],
      [key, "stop", undefined], [key, "start", undefined], [key, "afwerken", "A-1"],
    ]);
    expect(within(screen.getByRole("region", { name: "Uitvoering" })).queryByRole("button"))
      .not.toBeInTheDocument();
  });

  it.each([false, true])("discards a cancelled location draft (refresh: %s)", async (refresh) => {
    const user = userEvent.setup();
    const active = { ...detail, status: "actief" } as const;
    vi.mocked(getTaak).mockResolvedValue(active);
    vi.mocked(boekTaakActie).mockResolvedValue({ ...active, status: "afgewerkt" });
    render(<TaakDetailView taak={key} />);
    await user.click(await screen.findByRole("button", { name: "Afwerken" }));
    await user.type(screen.getByLabelText("Interne magazijnlocatie (optioneel)"), "R-03");
    await user.click(screen.getByRole("button", { name: "Annuleren" }));
    if (refresh) await user.click(screen.getByRole("button", { name: "Vernieuwen" }));
    await user.click(await screen.findByRole("button", { name: "Afwerken" }));
    expect(screen.getByLabelText("Interne magazijnlocatie (optioneel)")).toHaveValue("");
    await user.click(screen.getByRole("button", { name: "Afwerken bevestigen" }));
    expect(boekTaakActie).toHaveBeenCalledExactlyOnceWith(key, "afwerken", "");
  });

  it.each(["A/B", "ABCDEFGHIJK"])("rejects an invalid finish location %s without posting", async (location) => {
    const user = userEvent.setup();
    vi.mocked(getTaak).mockResolvedValue({ ...detail, status: "actief" });
    vi.mocked(boekTaakActie).mockResolvedValue({ ...detail, status: "afgewerkt" });
    render(<TaakDetailView taak={key} />);
    await user.click(await screen.findByRole("button", { name: "Afwerken" }));
    const input = screen.getByLabelText("Interne magazijnlocatie (optioneel)");
    await user.type(input, location);
    await user.click(screen.getByRole("button", { name: "Afwerken bevestigen" }));
    expect(boekTaakActie).not.toHaveBeenCalled();
    expect(input).toHaveAccessibleDescription(/zonder \/ van maximaal 10 tekens/);
    await user.clear(input);
    await user.type(input, "  A-12345678  ");
    await user.click(screen.getByRole("button", { name: "Afwerken bevestigen" }));
    expect(boekTaakActie).toHaveBeenCalledExactlyOnceWith(key, "afwerken", "A-12345678");
  });

  it("does not retry an uncertain write until the detail is refreshed", async () => {
    const user = userEvent.setup();
    vi.mocked(getTaak).mockResolvedValue(detail);
    vi.mocked(boekTaakActie).mockRejectedValue(new Error("Deze regel is in gebruik."));
    render(<TaakDetailView taak={key} />);
    await user.click(await screen.findByRole("button", { name: "Start" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Vernieuw de taak");
    expect(screen.queryByRole("button", { name: "Start" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Vernieuwen" }));
    expect(await screen.findByRole("button", { name: "Start" })).toBeEnabled();
    expect(boekTaakActie).toHaveBeenCalledTimes(1);
  });

  it("only offers stop for a sawing session left open after QC", async () => {
    const user = userEvent.setup();
    const task = { ...key, mode: "zagen" } as const;
    const stopOnly = { ...detail, ...task, beschikbaar: false, alleenStoppen: true, status: "actief" } as const;
    vi.mocked(getTaak).mockResolvedValue(stopOnly);
    vi.mocked(boekTaakActie).mockResolvedValue({ ...stopOnly, alleenStoppen: false, status: "gestopt" });
    render(<TaakDetailView taak={task} />);
    const stop = await screen.findByRole("button", { name: "Stop" });
    expect(within(screen.getByRole("region", { name: "Uitvoering" })).getAllByRole("button")).toEqual([stop]);
    await user.click(stop);
    expect(boekTaakActie).toHaveBeenCalledWith(task, "stop", undefined);
  });

  it("lists a stop-only sawing task returned by the server", async () => {
    const task = { ...detail, mode: "zagen", beschikbaar: false, alleenStoppen: true } as const;
    vi.mocked(getTaken).mockResolvedValue({ items: [task], writesEnabled: true });
    render(<TakenLijst mode="zagen" />);
    expect(await screen.findByRole("link", { name: /Bon 12345 · Groep 2 · Regel 10/ }))
      .toHaveAttribute("href", "/npp/uitvoering/zagen/12345/2/10");
  });
});
