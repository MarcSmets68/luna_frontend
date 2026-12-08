import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import Npp from "../page";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/npp",
}));

describe("Npp page", () => {
  it("renders the NPP menu heading and task tiles", () => {
    render(<Npp />);
    expect(screen.getByRole("heading", { name: "NPP" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Scannen \/ verifiëren/ })).toBeInTheDocument();
  });

  it("renders the shared Topbar (logout button present)", () => {
    render(<Npp />);
    expect(screen.getByRole("button", { name: "Uitloggen" })).toBeInTheDocument();
  });

  it("does not render a sidebar/nav element", () => {
    render(<Npp />);
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
    expect(screen.queryByText("Noma")).not.toBeInTheDocument();
  });

  it("renders the Boxoverzicht tile as a navigable link to /npp/boxoverzicht", () => {
    render(<Npp />);
    const link = screen.getByRole("link", { name: /Boxoverzicht/ });
    expect(link).toBeInTheDocument();
    expect(link).toHaveAttribute("href", "/npp/boxoverzicht");
  });

  it("renders the Scannen / verifiëren tile as a navigable link to /npp/scannen", () => {
    render(<Npp />);
    const link = screen.getByRole("link", { name: /Scannen \/ verifiëren/ });
    expect(link).toBeInTheDocument();
    expect(link).toHaveAttribute("href", "/npp/scannen");
  });

  it("renders the Stockbeweging boeken tile as a navigable link to /npp/stockbeweging", () => {
    render(<Npp />);
    const link = screen.getByRole("link", { name: /Stockbeweging boeken/ });
    expect(link).toBeInTheDocument();
    expect(link).toHaveAttribute("href", "/npp/stockbeweging");
  });

  it("renders the Kwaliteitscontrole tile as a navigable link to /npp/kwaliteitscontrole", () => {
    render(<Npp />);
    const link = screen.getByRole("link", { name: /Kwaliteitscontrole/ });
    expect(link).toBeInTheDocument();
    expect(link).toHaveAttribute("href", "/npp/kwaliteitscontrole");
  });

  it("renders the Planning raadplegen tile as a navigable link to /npp/planning", () => {
    render(<Npp />);
    const link = screen.getByRole("link", { name: /Planning raadplegen/ });
    expect(link).toBeInTheDocument();
    expect(link).toHaveAttribute("href", "/npp/planning");
  });

  it("renders the Reservaties raadplegen tile as a navigable link to /npp/reservaties", () => {
    render(<Npp />);
    const link = screen.getByRole("link", { name: /Reservaties raadplegen/ });
    expect(link).toHaveAttribute("href", "/npp/reservaties");
  });

  it("opens task worklists from the selected department without changing the scan links", async () => {
    render(<Npp />);
    expect(screen.getByRole("link", { name: "Zagen" })).toHaveAttribute("href", "/npp/uitvoering/zagen");
    expect(screen.getByRole("link", { name: "Assemblage" })).toHaveAttribute("href", "/npp/uitvoering/assemblage");
    expect(screen.getByRole("link", { name: "Verpakking" })).toHaveAttribute("href", "/npp/uitvoering/verpakking");
    await userEvent.setup().click(screen.getByRole("tab", { name: "Sikta" }));
    expect(screen.getByRole("link", { name: "Sikta-assemblage" })).toHaveAttribute("href", "/npp/uitvoering/sikta");
    expect(screen.getByRole("link", { name: "FUR-assemblage" })).toHaveAttribute("href", "/npp/uitvoering/fur");
    expect(screen.getByRole("link", { name: /Scannen \/ verifiëren/ })).toHaveAttribute("href", "/npp/scannen");
  });
});
