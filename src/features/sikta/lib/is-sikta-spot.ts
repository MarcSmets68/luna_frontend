import { ORDERABLE_MODELS } from "./models";

/** Spot main lines of the SIKTA models the web configurator can open. */
export function isSiktaSpot(artnr: string): boolean {
  const dot = artnr.indexOf(".");
  return dot === 4 && ORDERABLE_MODELS.includes(artnr.slice(0, 4));
}
