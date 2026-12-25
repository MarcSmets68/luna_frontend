/** Spot main lines of the SIKTA families the web configurator supports. */
export function isSiktaSpot(artnr: string): boolean {
  return artnr.startsWith("S50M.");
}
