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

  it("disables and labels unavailable NPP actions without disabling real routes", async () => {
    const user = userEvent.setup();
    render(<NppMenu />);
    expect(screen.getByRole("button", { name: "Productie starten / afsluiten — Nog niet beschikbaar" })).toBeDisabled();
    expect(screen.getByRole("link", { name: "Scannen / verifiëren" })).toHaveAttribute("href", "/npp/scannen");
    await user.click(screen.getByRole("tab", { name: "Sikta" }));
    expect(screen.getByRole("button", { name: "Sikta-assemblage — Nog niet beschikbaar" })).toBeDisabled();
    expect(screen.getAllByText("Nog niet beschikbaar")).toHaveLength(2);
  });
});
