import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { BonlijnPakbonBadge } from "../bonlijn-pakbon-badge";

const getRefs = vi.hoisted(() => vi.fn());
const getPakbon = vi.hoisted(() => vi.fn());
const getPaklijnen = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api-client", () => ({ getBonLijnPakbonnen: getRefs, getPakbon, getPaklijnen }));

describe("BonlijnPakbonBadge", () => {
  it("shows a neutral warning when references cannot load", async () => {
    getRefs.mockRejectedValue(new Error("Offline"));
    render(<BonlijnPakbonBadge bonnr={1} lijnnr={2} />);
    const badge = await screen.findByLabelText("Pakbonnen konden niet geladen worden");
    expect(badge).toHaveTextContent("?");
    expect(badge).toHaveAttribute("title", "Pakbonnen konden niet geladen worden");
  });

  it("renders references", async () => {
    getRefs.mockResolvedValue([{ paknr: 42, afgehaald: false }]);
    render(<BonlijnPakbonBadge bonnr={1} lijnnr={2} />);
    expect(await screen.findByRole("link", { name: "Pakbon 42" })).toHaveAttribute("href", "/pakbonnen/42");
  });

  it("opens pick from the customer order and retains a return link", async () => {
    getRefs.mockResolvedValue([{ paknr: 42, afgehaald: false }]);
    getPakbon.mockResolvedValue({ validatie: false, facnr: 0, afgehaald: false });
    getPaklijnen.mockResolvedValue([{ teLeveren: 1, bonnr: 1, blijnnr: 2 }]);
    render(<BonlijnPakbonBadge bonnr={1} lijnnr={2} pickEnabled />);
    expect(await screen.findByRole("link", { name: "Pakbon 42 · Pick" })).toHaveAttribute(
      "href", "/pakbonnen/42?pick=1&returnTo=%2Forders%2F1",
    );
  });

  it.each([{ validatie: true }, { facnr: 12 }, { afgehaald: true }])("keeps a plain pakbon link for status %j", async (status) => {
    getRefs.mockResolvedValue([{ paknr: 42, afgehaald: false }]);
    getPakbon.mockResolvedValue({ validatie: false, facnr: 0, afgehaald: false, ...status });
    render(<BonlijnPakbonBadge bonnr={1} lijnnr={2} pickEnabled />);
    expect(await screen.findByRole("link", { name: "Pakbon 42" })).toHaveAttribute("href", "/pakbonnen/42");
  });

  it("renders nothing for empty references", async () => {
    getRefs.mockResolvedValue([]);
    const { container } = render(<BonlijnPakbonBadge bonnr={1} lijnnr={2} />);
    await vi.waitFor(() => expect(getRefs).toHaveResolved());
    expect(container).toBeEmptyDOMElement();
  });
});
