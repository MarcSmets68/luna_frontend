import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { maakLakorderFixtures } from "../../lakorder-fixtures";
import { brusselseDag, maakLakordersWerklijsten } from "../../lakorder-werklijst";
import { LakorderWerklijst } from "../lakorder-werklijst";

const vandaag = "2026-11-20";

function renderProef() {
  render(<LakorderWerklijst werklijsten={maakLakordersWerklijsten(maakLakorderFixtures(vandaag), vandaag)} />);
}

function zichtbareArtikels() {
  return within(screen.getByRole("tabpanel"))
    .getAllByRole("row").slice(1)
    .map((row) => within(row).getByText(/^DEMO-LAK-/).textContent);
}

describe("Lakorders werklijst", () => {
  it("shows a load error instead of an empty or fixture worklist", () => {
    render(<LakorderWerklijst werklijsten={null} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Lakorders konden niet worden geladen");
    expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
  });

  it("sorts by deadline, then source reference, with unknown deadlines last", () => {
    renderProef();
    expect(zichtbareArtikels()).toEqual(["DEMO-LAK-01", "DEMO-LAK-02", "DEMO-LAK-04", "DEMO-LAK-03"]);
    const onbekend = within(screen.getByRole("row", { name: /DEMO-LAK-03/ })).getAllByRole("cell");
    expect(onbekend[4]).toHaveTextContent("Onbekend");
    expect(onbekend[5]).toHaveTextContent("Onbekend");
    expect(screen.getByText("1002 / 10 / 1")).toBeVisible();
    expect(screen.queryByText("1002 / 10")).not.toBeInTheDocument();
  });

  it("combines all filters without hiding options when there is no match", async () => {
    const user = userEvent.setup();
    renderProef();

    async function kies(filter: string, waarde: string) {
      await user.click(screen.getByRole("combobox", { name: filter }));
      await user.click(await screen.findByRole("option", { name: waarde }));
    }

    await kies("Leverancier", "Voorbeeld Lak");
    await kies("Kleur / techniek / afwerking", "Poederlak · RAL 9005 · Mat");
    await kies("Bronsoort", "Order");
    await kies("Opvolgstatus", "Deels gereserveerd");
    expect(zichtbareArtikels()).toEqual(["DEMO-LAK-04"]);

    await kies("Leverancier", "Voorbeeld Ano");
    expect(screen.getByText("Geen regels voor de gekozen filters.")).toBeVisible();

    await user.click(screen.getByRole("tab", { name: "Besteld, op te volgen" }));
    expect(zichtbareArtikels()).toEqual(["DEMO-LAK-05", "DEMO-LAK-06", "DEMO-LAK-07", "DEMO-LAK-08"]);
    await kies("Opvolgstatus", "Levering te laat");
    expect(zichtbareArtikels()).toEqual(["DEMO-LAK-05"]);

    await user.click(screen.getByRole("tab", { name: "Te bestellen" }));
    expect(screen.getByText("Geen regels voor de gekozen filters.")).toBeVisible();
  });

  it("separates order date from delivery and shows only evidenced external progress", async () => {
    const user = userEvent.setup();
    renderProef();
    await user.click(screen.getByRole("tab", { name: "Besteld, op te volgen" }));
    const rij = (code: string) => within(screen.getByRole("row", { name: new RegExp(code) }));

    expect(rij("DEMO-LAK-05").getByText("Levering te laat")).toBeVisible();
    expect(rij("DEMO-LAK-05").getByText("Bij de lakkerij")).toBeVisible();
    expect(rij("DEMO-LAK-06").getByText("Ontvangst onbekend")).toBeVisible();
    expect(rij("DEMO-LAK-07").getByText("Levering bevestigd")).toBeVisible();
    const cellen = rij("DEMO-LAK-08").getAllByRole("cell");
    expect(cellen[5]).toHaveTextContent("12/11/2026");
    expect(cellen[6]).toHaveTextContent("Niet bevestigd");
    expect(cellen[7]).toHaveTextContent("Onbekend");
    expect(cellen[8]).toHaveTextContent("Niet bevestigd");
    expect(screen.queryByRole("row", { name: /DEMO-LAK-09/ })).not.toBeInTheDocument();
  });

  it("normalizes an impossible date without replacing a known zero", () => {
    const bron = maakLakorderFixtures(vandaag);
    const regel = bron.besteld.teLaat;
    const { besteld } = maakLakordersWerklijsten({
      ...bron,
      besteld: { ongeldigeDatum: { ...regel, beloofdeLeverdatum: "2026-02-30", openSaldo: 0 } },
    }, vandaag);
    expect(besteld[0]).toMatchObject({
      beloofdeLeverdatum: null,
      bestellingsdatum: "2026-11-12",
      openSaldo: 0,
      status: "Niet bevestigd",
    });
  });

  it("previews selected canonical lines by supplier, including selections outside the filter", async () => {
    const user = userEvent.setup();
    renderProef();
    const preview = screen.getByRole("button", { name: "Bestelpreview" });
    expect(preview).toBeDisabled();
    for (const artikel of ["01", "02", "04"]) {
      await user.click(screen.getByRole("checkbox", { name: `Selecteer DEMO-LAK-${artikel}` }));
    }

    const aantal = screen.getByRole("textbox", { name: "Aantal DEMO-LAK-01" });
    await user.clear(aantal);
    await user.type(aantal, "4,25");
    await user.click(screen.getByRole("combobox", { name: "Leverancier" }));
    await user.click(await screen.findByRole("option", { name: "Voorbeeld Ano" }));
    expect(screen.getByText("3 geselecteerd (2 buiten de filters)")).toBeVisible();
    await user.click(preview);

    const dialoog = within(screen.getByRole("dialog", { name: "Bestelpreview per leverancier" }));
    const lak = within(dialoog.getByRole("region", { name: "Voorbeeld Lak" }));
    const ano = within(dialoog.getByRole("region", { name: "Voorbeeld Ano" }));
    expect(lak.getAllByRole("listitem")).toHaveLength(2);
    expect(lak.getByText("4,25")).toBeVisible();
    expect(lak.getByText("DEMO-LAK-01")).toBeVisible();
    expect(lak.getAllByText("Poederlak · RAL 9005 · Mat")).toHaveLength(2);
    expect(lak.getByText("1005 / 10")).toBeVisible();
    expect(ano.getAllByRole("listitem")).toHaveLength(1);
    expect(ano.getByText("1002 / 10 / 1")).toBeVisible();
    expect(ano.getByText("2")).toBeVisible();
    expect(dialoog.getByText("Reservaties:").parentElement).toHaveTextContent("Onbekend");
    expect(dialoog.getByText("Verpakkingsveelvouden:").parentElement).toHaveTextContent("Onbekend");
    expect(dialoog.getAllByRole("button")).toEqual([dialoog.getByRole("button", { name: "Annuleren" })]);
    const annuleren = dialoog.getByRole("button", { name: "Annuleren" });
    annuleren.focus();
    await user.tab({ shift: true });
    expect(dialoog.getByRole("region", { name: "Bestelregels per leverancier" })).toHaveFocus();
    await user.click(dialoog.getByRole("button", { name: "Annuleren" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByText("3 geselecteerd (2 buiten de filters)")).toBeVisible();

    await user.click(screen.getByRole("tab", { name: "Besteld, op te volgen" }));
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Bestelpreview" })).not.toBeInTheDocument();
  });

  it("blocks preview for empty, zero, or excessive quantities instead of adjusting them", async () => {
    const user = userEvent.setup();
    renderProef();
    await user.click(screen.getByRole("checkbox", { name: "Selecteer DEMO-LAK-01" }));
    const aantal = screen.getByRole("textbox", { name: "Aantal DEMO-LAK-01" });
    const preview = screen.getByRole("button", { name: "Bestelpreview" });
    expect(aantal).toHaveValue("6");
    for (const waarde of ["", "0", "6.0000000000000001", "7"]) {
      await user.clear(aantal);
      if (waarde) await user.type(aantal, waarde);
      expect(aantal).toHaveValue(waarde);
      expect(aantal).toHaveAttribute("aria-invalid", "true");
      expect(preview).toBeDisabled();
    }
    await user.click(screen.getByRole("button", { name: "Wis selectie" }));
    expect(screen.queryByRole("textbox", { name: "Aantal DEMO-LAK-01" })).not.toBeInTheDocument();
    expect(preview).toBeDisabled();
  });

  it("shows why incomplete lines cannot be selected without blocking other lines", async () => {
    const user = userEvent.setup();
    const bron = maakLakorderFixtures(vandaag);
    const { profiel, montagering, kap } = bron.teBestellen;
    render(<LakorderWerklijst werklijsten={maakLakordersWerklijsten({
      ...bron,
      teBestellen: {
        ...bron.teBestellen,
        profiel: { ...profiel, leverancier: null },
        montagering: { ...montagering, kleurOnbepaald: true },
        kap: { ...kap, maatBevestigd: false },
        geldig: { ...profiel, artnr: "DEMO-GELDIG" },
      },
    }, vandaag)} />);

    for (const [artikel, reden] of [
      ["01", "Leverancier ontbreekt."],
      ["02", "Kleur / techniek / afwerking onbepaald."],
      ["04", "Vereiste maat niet bevestigd."],
      ["03", "Open saldo onbekend."],
    ]) {
      const keuze = screen.getByRole("checkbox", { name: `Selecteer DEMO-LAK-${artikel}` });
      expect(keuze).toHaveAccessibleDescription(reden);
      await user.click(keuze);
      expect(keuze).not.toBeChecked();
    }
    await user.click(screen.getByRole("checkbox", { name: "Selecteer DEMO-GELDIG" }));
    expect(screen.getByRole("button", { name: "Bestelpreview" })).toBeEnabled();
  });

  it("accepts comma and dot fractions without a leading zero", async () => {
    const user = userEvent.setup();
    renderProef();
    for (const [artikel, waarde] of [["01", ",5"], ["02", ".5"]]) {
      await user.click(screen.getByRole("checkbox", { name: `Selecteer DEMO-LAK-${artikel}` }));
      const aantal = screen.getByRole("textbox", { name: `Aantal DEMO-LAK-${artikel}` });
      await user.clear(aantal);
      await user.type(aantal, waarde);
      expect(aantal).toHaveValue(waarde);
    }
    await user.click(screen.getByRole("button", { name: "Bestelpreview" }));
    const dialoog = within(screen.getByRole("dialog", { name: "Bestelpreview per leverancier" }));
    expect(dialoog.getAllByText("0,5")).toHaveLength(2);
  });

  it("uses the calendar day in Brussels, including the daylight-saving offset", () => {
    expect(brusselseDag(new Date("2026-07-19T22:30:00Z"))).toBe("2026-07-20");
    expect(brusselseDag(new Date("2026-11-19T22:30:00Z"))).toBe("2026-11-19");
  });
});
