import { describe, expect, it } from "vitest";
import { mountKind, siktaLook } from "../appearance";
import { isSiktaSpot } from "../is-sikta-spot";

describe("siktaLook", () => {
  it("hides coat and skirt for code 00 and maps heatsink article codes", () => {
    const look = siktaLook({ coat: "00", skirt: "00", hinge: "05", body: "99" }, {}, undefined, "");
    expect(look.coat).toBeNull();
    expect(look.skirt).toBeNull();
    expect(look.hinge).toEqual({ c: "#cfa050", t: "m" });
    expect(look.body.brut).toBe(true);
  });

  it("shows a special colour from the RAL number or the special powder table", () => {
    const colorOptions = {
      soorten: [], afwerkingen: [], technieken: [], specialCustom: [],
      specialPowder: [{ code: "P1", label: "Poeder", hex: "112233" }],
    };
    const look = siktaLook(
      { coat: "80", skirt: "80", hinge: "01", body: "21" },
      {
        coat: { soort: "RAL", kode: "RAL 9005", afwerking: "", techniek: "" },
        skirt: { soort: "SP", kode: "P1", afwerking: "", techniek: "" },
      },
      colorOptions,
      "",
    );
    expect(look.coat?.c).toBe("#0e0e10");
    expect(look.skirt?.c).toBe("#112233");
  });

  it("recognises the mounting from the montage option", () => {
    expect(mountKind("I50", "Inbouwplaatje")).toBe("inb");
    expect(mountKind("SMB", "Opbouwrozet SMB-50")).toBe("smb");
    expect(mountKind("M10", "Enkel M10")).toBe("m10");
  });

  it("takes the model from the chosen type", () => {
    expect(siktaLook({ type: "S40J" }, {}, undefined, "").model).toBe("S40J");
    expect(siktaLook({}, {}, undefined, "").model).toBe("S50M");
  });

  it("opens the opbouw models and not yet the inbouw ones", () => {
    expect(isSiktaSpot("S50M.1702.21050501")).toBe(true);
    expect(isSiktaSpot("S40J.1702.21050501")).toBe(true);
    expect(isSiktaSpot("S35F.1702.21050501")).toBe(false);
    expect(isSiktaSpot("S50MX.1702")).toBe(false);
    expect(isSiktaSpot("S99M.1702")).toBe(false);
  });
});
