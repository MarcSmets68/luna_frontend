import { describe, expect, it } from "vitest";
import type { OfferteItem } from "@/lib/api-client";
import { formatBedragKort, statusLabel } from "../format";

describe("formatBedragKort", () => {
  it("formats zero", () => {
    expect(formatBedragKort(0)).toBe("€ 0");
  });

  it("formats a value below 1000 without abbreviation", () => {
    expect(formatBedragKort(999)).toBe("€ 999");
  });

  it("abbreviates a value of exactly 1000 as thousands", () => {
    expect(formatBedragKort(1000)).toBe("€ 1k");
  });

  it("abbreviates a mid-range value as rounded thousands", () => {
    expect(formatBedragKort(43200)).toBe("€ 43k");
  });

  it("abbreviates a large value as rounded thousands", () => {
    expect(formatBedragKort(86400)).toBe("€ 86k");
  });
});

describe("statusLabel", () => {
  const offerte = (fields: Partial<OfferteItem>) =>
    ({ stempel: "O", verkocht: false, verloren: false, passief: false, ...fields }) as OfferteItem;

  it.each([
    ["O", "Open"],
    ["D", "Omgezet naar order"],
    ["B", "Deels omgezet naar order"],
    ["V", "Niet open (V)"],
    ["", "Niet open"],
  ])("maps stempel %j to %s", (stempel, label) => {
    expect(statusLabel(offerte({ stempel }))).toBe(label);
  });

  it("keeps verkocht, verloren and passief ahead of stempel", () => {
    expect(statusLabel(offerte({ stempel: "D", verkocht: true }))).toBe("Verkocht");
    expect(statusLabel(offerte({ stempel: "V", verloren: true }))).toBe("Verloren");
    expect(statusLabel(offerte({ passief: true }))).toBe("Passief");
  });
});
