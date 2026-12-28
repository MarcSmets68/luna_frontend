import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getGebruikers } from "@/lib/api-client";
import GebruikersRoute from "../page";

vi.mock("@/lib/api-client", () => ({ getGebruikers: vi.fn() }));
vi.mock("@/components/layout/app-shell", () => ({ AppShell: ({ children }: { children: ReactNode }) => children }));

describe("/systeem/gebruikers", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("laadt de gebruikerslijst ook in productie", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.mocked(getGebruikers).mockResolvedValueOnce([]);
    render(await GebruikersRoute());
    expect(getGebruikers).toHaveBeenCalled();
    expect(screen.getByRole("heading", { name: "Gebruikers" })).toBeInTheDocument();
    expect(screen.getByText("Er zijn geen gebruikers.")).toBeInTheDocument();
  });

  it("onderscheidt een API-fout van een lege lijst", async () => {
    vi.mocked(getGebruikers).mockRejectedValueOnce(new Error("Backend offline"));
    render(await GebruikersRoute());
    expect(screen.getByRole("heading", { name: "API Niet Bereikbaar" })).toBeInTheDocument();
    expect(screen.queryByText("Er zijn geen gebruikers.")).not.toBeInTheDocument();
  });
});
