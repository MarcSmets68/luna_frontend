import { beforeEach, describe, expect, it, vi } from "vitest";
import { request } from "../http";
import { getInventarisverschillen, getReservaties } from "../rapportage";

vi.mock("../http", () => ({ request: vi.fn() }));
beforeEach(() => vi.clearAllMocks());

describe("Voorraadoverzicht API", () => {
  it("sends a GET with the encoded reservation filters", () => {
    void getReservaties({ artnr: " AB/1 ", groep: " LAMP ", klnr: "42", bonnr: "1001" });
    expect(request).toHaveBeenCalledWith("GET", "/rapportage/reservaties?artnr=AB%2F1&groep=LAMP&klnr=42&bonnr=1001");
  });

  it("preserves decimal thresholds and sends the checked flag", () => {
    void getInventarisverschillen({ artnr: "Witte lamp", groep: "LAMP", minPercAantal: "0", minPercWaarde: "0.125", alleenVerschillen: true });
    expect(request).toHaveBeenCalledWith("GET", "/rapportage/inventarisverschillen?artnr=Witte+lamp&groep=LAMP&minPercAantal=0&minPercWaarde=0.125&alleenVerschillen=true");
  });

  it("omits empty filters and the unchecked flag", () => {
    void getReservaties({ artnr: "  " });
    void getInventarisverschillen({ minPercAantal: "", alleenVerschillen: false });
    expect(request).toHaveBeenNthCalledWith(1, "GET", "/rapportage/reservaties");
    expect(request).toHaveBeenNthCalledWith(2, "GET", "/rapportage/inventarisverschillen");
  });
});
