export type SiktaPart = "coat" | "skirt" | "body" | "hinge";
export type SiktaMount = "inb" | "smb" | "m10";
/** `t`: "m" anodised metal, "t" textured paint. */
export type SiktaSurface = { c: string; t: "m" | "t"; brut?: boolean; grey?: boolean };
/** `null` hides the part (coat/skirt) or keeps the previous finish (hinge). */
export type SiktaLook = {
  mount: SiktaMount;
  body: SiktaSurface;
  hinge: SiktaSurface | null;
  coat: SiktaSurface | null;
  skirt: SiktaSurface | null;
};
export type SiktaScene = {
  paint: (look: SiktaLook) => void;
  view: (index: number) => void;
  setTilted: (tilted: boolean) => void;
  dispose: () => void;
};
