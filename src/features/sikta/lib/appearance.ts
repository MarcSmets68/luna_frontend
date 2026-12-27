import type { SiktaColor, SiktaColorOptions } from "@/lib/api/sikta";
import { DEFAULT_MODEL } from "./models";
import type { SiktaLook, SiktaMount, SiktaSurface } from "./scene-types";

/** Screen approximation of the V12 finish codes, from Marc's S50M example. */
const FINISHES: Record<string, SiktaSurface> = {
  "01": { c: "#232222", t: "m" },
  "02": { c: "#e8e5de", t: "t" },
  "03": { c: "#141313", t: "t" },
  "04": { c: "#87888c", t: "m" },
  "05": { c: "#cfa050", t: "m" },
  "06": { c: "#7a4f32", t: "m" },
  "07": { c: "#8d857b", t: "m" },
};

/** Heatsink article codes. */
const BODIES: Record<string, SiktaSurface> = {
  "99": { c: "#d2d1ce", t: "m", brut: true },
  "21": FINISHES["01"],
  "30": { ...FINISHES["04"], grey: true },
};

const RAL: Record<string, string> = {
  "9010": "#f1ede1", "9016": "#f1f0ea", "9005": "#0e0e10", "7016": "#383e42",
  "7039": "#6c6960", "1019": "#a08f79", "8019": "#403a3a", "3009": "#6d342d",
  "8004": "#8e402a", "6003": "#50533c", "5008": "#263843", "1032": "#e2a300",
};

const UNKNOWN: SiktaSurface = { c: "#9a8f7c", t: "t" };

export const SIKTA_SETS = [
  { name: "Zwart met goud", coat: "01", skirt: "05", hinge: "01" },
  { name: "Volledig wit", coat: "02", skirt: "02", hinge: "02" },
  { name: "Wit met brons", coat: "02", skirt: "06", hinge: "06" },
  { name: "Titanium", coat: "07", skirt: "07", hinge: "07" },
  { name: "Zonder coat", coat: "00", skirt: "04", hinge: "04" },
];

function customColor(color: SiktaColor | undefined, options: SiktaColorOptions | undefined): SiktaSurface {
  let hex: string | undefined;
  if (color?.soort === "SP") {
    hex = options?.specialPowder.find((item) => item.code === color.kode)?.hex;
    if (hex && !hex.startsWith("#")) hex = `#${hex}`;
  } else {
    hex = RAL[color?.kode?.match(/\d{4}/)?.[0] ?? ""];
  }
  return hex && /^#[0-9a-f]{6}$/i.test(hex) ? { c: hex, t: "t" } : UNKNOWN;
}

export function finishSurface(part: "body" | "hinge" | "coat" | "skirt", code: string): SiktaSurface {
  return (part === "body" ? BODIES[code] : FINISHES[code]) ?? UNKNOWN;
}

export function mountKind(code: string, label = ""): SiktaMount {
  if (/inbouw/i.test(label)) return "inb";
  if (/opbouw|rozet|smb/i.test(`${code} ${label}`)) return "smb";
  return "m10";
}

export function siktaLook(
  choice: Record<string, string>,
  colors: Partial<Record<"hinge" | "skirt" | "coat", SiktaColor>>,
  colorOptions: SiktaColorOptions | undefined,
  mountLabel: string,
): SiktaLook {
  const part = (key: "hinge" | "skirt" | "coat"): SiktaSurface | null => {
    const code = choice[key] ?? "";
    if (code === "00") return null;
    if (code === "80") return customColor(colors[key], colorOptions);
    return finishSurface(key, code);
  };
  return {
    model: choice.type || DEFAULT_MODEL,
    mount: mountKind(choice.montage ?? "", mountLabel),
    body: finishSurface("body", choice.body ?? ""),
    hinge: part("hinge"),
    coat: part("coat"),
    skirt: part("skirt"),
  };
}
