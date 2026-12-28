import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { GebruikerItem } from "@/lib/api-client";
import { GebruikersPage } from "../gebruikers-page";

const items: GebruikerItem[] = [
  { kode: "JP", naam: "Jan Peeters", niveau: 3, swControle: true, swProductie: false, swPlanning: true, passief: false },
  { kode: "SK", naam: "Sofie Kerremans", niveau: 2, swControle: false, swProductie: true, swPlanning: false, passief: true },
];

describe("GebruikersPage", () => {
  it("toont de contractkolommen, SW-vlaggen, badges en teller", () => {
    render(<GebruikersPage items={items} />);

    expect(screen.getAllByRole("columnheader").map((cell) => cell.textContent)).toEqual([
      "Kode", "Naam", "Niveau", "Controle", "Productie", "Planning", "Status",
    ]);
    expect(within(screen.getByRole("row", { name: /JP Jan Peeters/ })).getAllByRole("cell").map((cell) => cell.textContent))
      .toEqual(["JP", "Jan Peeters", "3", "Ja", "Nee", "Ja", "Actief"]);
    expect(within(screen.getByRole("row", { name: /SK Sofie Kerremans/ })).getByText("Passief")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("2 van 2 gebruikers");
  });

  it.each([" jp ", "pEEterS"])("zoekt hoofdletterongevoelig op %s", (search) => {
    render(<GebruikersPage items={items} />);
    fireEvent.change(screen.getByRole("searchbox", { name: "Zoek op kode of naam" }), { target: { value: search } });
    expect(screen.getByText("Jan Peeters")).toBeInTheDocument();
    expect(screen.queryByText("Sofie Kerremans")).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("1 van 2 gebruikers");
  });

  it("combineert zoeken met de statusfilter en meldt als niets overeenkomt", () => {
    render(<GebruikersPage items={items} />);
    const status = screen.getByRole("combobox", { name: "Status" });
    fireEvent.change(status, { target: { value: "actief" } });
    expect(screen.getByText("Jan Peeters")).toBeInTheDocument();
    expect(screen.queryByText("Sofie Kerremans")).not.toBeInTheDocument();
    fireEvent.change(status, { target: { value: "passief" } });
    expect(screen.getByText("Sofie Kerremans")).toBeInTheDocument();
    expect(screen.queryByText("Jan Peeters")).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "JP" } });
    expect(screen.getByText("Geen gebruikers gevonden met deze filters.")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("0 van 2 gebruikers");
    fireEvent.change(status, { target: { value: "alle" } });
    expect(screen.getByText("Jan Peeters")).toBeInTheDocument();
  });

  it("toont een afzonderlijke melding bij een lege backendlijst", () => {
    render(<GebruikersPage items={[]} />);
    expect(screen.getByText("Er zijn geen gebruikers.")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});
