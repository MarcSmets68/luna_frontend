import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { NppMenu } from "@/features/npp/components/npp-menu";
import { PlaatsingenReadOnlyNotice } from "../plaatsingen-read-only-notice";

describe("phase one availability labels", () => {
  it("explains that placements are read-only without claiming real records are demos", () => {
    render(<PlaatsingenReadOnlyNotice />);
    const note = screen.getByRole("note");
    expect(within(note).getByText(/Alleen bekijken/)).toBeInTheDocument();
    expect(note).not.toHaveTextContent("Demo");
    expect(note).toHaveTextContent("LunaV12");
  });

  it("links to NPP execution and scanning routes now available", async () => {
    const user = userEvent.setup();
    render(<NppMenu />);
    expect(screen.getByRole("link", { name: "Assemblage" })).toHaveAttribute("href", "/npp/uitvoering/assemblage");
    expect(screen.getByRole("link", { name: "Scannen / verifiëren" })).toHaveAttribute("href", "/npp/scannen");
    await user.click(screen.getByRole("tab", { name: "Sikta" }));
    expect(screen.getByRole("link", { name: "Sikta-assemblage" })).toHaveAttribute("href", "/npp/uitvoering/sikta");
    expect(screen.getByRole("link", { name: "FUR-assemblage" })).toHaveAttribute("href", "/npp/uitvoering/fur");
  });
});
