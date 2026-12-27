export type SiktaFamily = "op" | "tr" | "ra";

export const SIKTA_FAMILIES: { id: SiktaFamily; title: string }[] = [
  { id: "op", title: "Opbouw" },
  { id: "tr", title: "Inbouw trimless" },
  { id: "ra", title: "Inbouw met rand" },
];

/** Every Sikta model the 3D viewer can draw. `size` is the diameter of the opbouw spot. */
export const SIKTA_MODELS: Record<string, { name: string; family: SiktaFamily; size?: 40 | 50; variant?: "M" | "R" | "J" }> = {
  S40M: { name: "Sikta 40 M10", family: "op", size: 40, variant: "M" },
  S40R: { name: "Sikta 40 M10 Round", family: "op", size: 40, variant: "R" },
  S40J: { name: "Sikta 40 NomaJack", family: "op", size: 40, variant: "J" },
  S50M: { name: "Sikta 50 M10", family: "op", size: 50, variant: "M" },
  S50R: { name: "Sikta 50 M10 Round", family: "op", size: 50, variant: "R" },
  S50J: { name: "Sikta 50 NomaJack", family: "op", size: 50, variant: "J" },
  S35F: { name: "Sikta 35 Fix", family: "tr" },
  S60F: { name: "Sikta 60 Fix", family: "tr" },
  S60T: { name: "Sikta 60 Tilt", family: "tr" },
  S80F: { name: "Sikta 80 Fix", family: "tr" },
  S80T: { name: "Sikta 80 Tilt", family: "tr" },
  S45F: { name: "Sikta 45 Fix", family: "ra" },
  S75F: { name: "Sikta 75 Fix", family: "ra" },
  S75T: { name: "Sikta 75 Tilt", family: "ra" },
  S95F: { name: "Sikta 95 Fix", family: "ra" },
  S95T: { name: "Sikta 95 Tilt", family: "ra" },
};

export const DEFAULT_MODEL = "S50M";

/**
 * Models the web configurator can order. Keep in sync with `SCOPE_TYPES` in the
 * backend's SiktaBE.cls: the inbouw models are only drawn, not yet orderable.
 */
export const ORDERABLE_MODELS = ["S40M", "S40R", "S40J", "S50M", "S50R", "S50J"];

export const isOpbouw = (model: string) => SIKTA_MODELS[model]?.family === "op";
export const isTilt = (model: string) => SIKTA_MODELS[model] !== undefined && model.endsWith("T");

/** Dutch blurb under the model title, as in the design. */
export function modelSpec(model: string): string {
  const m = SIKTA_MODELS[model];
  if (!m) return "";
  if (m.family === "op") {
    const hinge = { M: "M10-hinge", R: "Korte ronde hinge met tige van 15 mm", J: "Korte ronde hinge met tige van 15 mm en NomaJack" }[m.variant!];
    return `${hinge}. Coat Ø ${m.size} mm, kantelbaar tot 90° en 360° draaibaar.`;
  }
  return isTilt(model) ? "Richtbaar tot 30° en 360° draaibaar." : "Vaste spot.";
}
