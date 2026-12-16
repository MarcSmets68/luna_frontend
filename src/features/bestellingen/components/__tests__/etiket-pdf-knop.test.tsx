import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { EtiketPdfKnop } from "../etiket-pdf-knop";

const { save, doosEtiketPdf } = vi.hoisted(() => {
  const save = vi.fn();
  return { save, doosEtiketPdf: vi.fn(() => ({ save })) };
});
vi.mock("../../lib/etiket-pdf", () => ({ doosEtiketPdf }));
afterEach(() => vi.unstubAllGlobals());

it("downloads the shipment PDF from GET-only source article and order-line context", async () => {
  const artikel = { artnr: "RAW+ %/01", nummer: 12345 };
  const regel = { ordnr: 12, lijnnr: 3, bonnr: 14 };
  const fetch = vi.fn((url: string) => Promise.resolve(Response.json(url.includes("/artikel?") ? artikel : regel)));
  vi.stubGlobal("fetch", fetch);
  render(<EtiketPdfKnop soort="verzending" artnr={artikel.artnr} label="Doosetiket-PDF"
    regel={{ ordnr: 12, lijnnr: 3, aantal: 2, dozen: 1 }} />);
  await userEvent.click(screen.getByRole("button", { name: "Doosetiket-PDF" }));
  await waitFor(() => expect(save).toHaveBeenCalledWith("verzending-etiket-RAW----01.pdf"));
  expect(doosEtiketPdf).toHaveBeenCalledWith(artikel, regel, 2, 1);
  expect(fetch.mock.calls.map(([url]) => url.replace(/^.*(?=\/(?:artikel\?|bestelorder\/))/, ""))).toEqual([
    "/artikel?mode=etiket&artnr=RAW%2B%20%25%2F01", "/bestelorder/12/lijn/3/etiket",
  ]);
  expect(fetch).toHaveBeenNthCalledWith(1, expect.any(String), expect.objectContaining({ method: "GET" }));
  expect(fetch).toHaveBeenNthCalledWith(2, expect.any(String), expect.objectContaining({ method: "GET" }));
});

it("asks for the quantity per box instead of printing the entire receipt on each box", async () => {
  const artikel = { artnr: "BOX", nummer: 12345, dozen: 2 };
  const regel = { ordnr: 12, lijnnr: 3, bonnr: 14 };
  vi.stubGlobal("fetch", vi.fn((url: string) => Promise.resolve(Response.json(url.includes("/artikel?") ? artikel : regel))));
  render(<EtiketPdfKnop soort="ontvangst" artnr={artikel.artnr} label="Ontvangstetiket-PDF"
    regel={{ ordnr: 12, lijnnr: 3, aantal: 5 }} />);
  await userEvent.click(screen.getByRole("button", { name: "Ontvangstetiket-PDF" }));
  const aantal = await screen.findByRole("spinbutton", { name: "Aantal per doos" });
  const bevestigen = screen.getByRole("button", { name: "PDF downloaden" });
  await userEvent.type(aantal, "5");
  expect(bevestigen).toBeDisabled();
  await userEvent.clear(aantal);
  await userEvent.type(aantal, "2.5");
  await userEvent.click(bevestigen);
  expect(doosEtiketPdf).toHaveBeenCalledWith(artikel, regel, 2.5, 2);
  expect(save).toHaveBeenCalledWith("ontvangst-etiket-BOX.pdf");
});
