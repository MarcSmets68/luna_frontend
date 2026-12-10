import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as pdfModule from "../lib/productie-etiket-pdf";
import {
  genereerProductieEtiketPdf,
  ledEtiketPdf,
  ceEtiketPdf,
  spotCeEtiketPdf,
  qcEtiketPdf,
  siktaEtiketPdf,
  boxEtiketPdf,
  spotBoxEtiketPdf,
  tekeningEtiketPdf,
  preProductieEtiketPdf,
  zaagbonPdf,
  montagebonPdf,
} from "../lib/productie-etiket-pdf";
import { ProductieEtikettenBalk } from "../components/productie-etiketten-balk";
import * as api from "@/lib/api/npp-etiketten";
import type { MontagebonData } from "@/lib/api/npp-etiketten";

const voorbeeldMontagebon: MontagebonData = {
  soort: "montagebon",
  formaat: "A4_LANDSCAPE",
  alleenLezen: true,
  serienummersAlleenLezen: true,
  serienummersAanwezig: true,
  v12Afwijking:
    "Alleen lezen: bestaande serienummers (bon_led.opm) worden ongewijzigd getoond en bij herdruk nooit herberekend; actuele voorraad en reservatie worden live gelezen zonder terugschrijven naar bon_led.",
  bonnr: 123456,
  groepnr: 1,
  barcode: "123456-1",
  profielnummer: "P-01",
  profiel: "NOMALED.P10.ZW",
  profielOmschrijving: "Opbouwprofiel zwart",
  profielKleur: "Zwart",
  subreferentie: "Inkomhal",
  bon: {
    bonnr: 123456,
    klant: "Lichtstudio BV",
    klantnr: 4200,
    referentie: "Project Oost",
    locatie: "MAG-A",
    datum: "10/12/2026",
    levDatum: "18/12/2026",
    vertegenwoordiger: "MS",
    transport: "Eigen vervoer",
    plaatsingWijze: "Opbouw",
    plaatsingPrijs: "Regie",
  },
  samenvatting: {
    aantalProfielen: 2,
    totaleLengte: 4.5,
    aantalCircuits: 1,
    totaalVermogen: 64.8,
  },
  montage: {
    type: "Plafond opbouw",
    orientatie: "0°",
    positieKabel: "Achteraan",
    opmerking: "Kabel 2m links",
    semiMontage: false,
    voedingInProfiel: true,
    waterRepellent: false,
    complexeConfiguratie: true,
  },
  artikels: [
    {
      lijnnr: 10,
      artnr: "NOMALED.P10.ZW",
      omschrijving: "Opbouwprofiel zwart",
      aantal: 2,
      gereserveerd: 2,
      voorraad: 14,
    },
  ],
  afmetingen: [
    {
      lijnnr: 1,
      aantal: 2,
      lengte: 2.25,
      opgeslagenSerienummer: "123456-1-1 / 123456-1-2",
      barcode: "123456-1-1",
    },
  ],
  componenten: [
    {
      sectie: "LED-strip",
      ledLijn: 6,
      lijnnr: 1,
      artnr: "LED.24V.2700K",
      omschrijving: "LED-strip 24V 2700K",
      aantal: 1,
      lengte: 4.5,
      compartiment: "A",
      circuit: 1,
      sturing: "Mono",
      opm: "",
      voorraad: 42,
      gereserveerd: 4.5,
    },
  ],
};

describe("productie-etiket-pdf (action 7-11)", () => {
  it("genereert geldige DYMO 101x54 mm PDFs voor LED, QC, Sikta, Box, Spot-box, Tekening en Préproductie", () => {
    const led = ledEtiketPdf({
      soort: "led",
      formaat: "DYMO_101x54",
      alleenLezen: true,
      bonnr: 123456,
      groepnr: 1,
      klant: "Lichtstudio BV",
      referentie: "Project Oost",
      subreferentie: "Inkomhal",
      profiel: "NOMALED.P10.ZW",
      profieltype: "P10",
      etiketten: [
        {
          volgnr: 1,
          productienummer: "123456-1-1",
          lijnnr: 1,
          lengte: 2.25,
          vermogen: 32.4,
          sturing: "RGBW",
          kleur: "2700K",
          spanning: 24,
          profieltype: "P10",
          opgeslagenSerienummer: "123456-1-1",
        },
        {
          volgnr: 2,
          productienummer: "123456-1-2",
          lijnnr: 1,
          lengte: 2.25,
          vermogen: 32.4,
          sturing: "Mono",
          kleur: "2700K",
          spanning: 24,
          profieltype: "P10",
          opgeslagenSerienummer: "123456-1-2",
        },
      ],
    });
    expect(led.getNumberOfPages()).toBe(2);
    expect(led.output()).toContain("%PDF-");

    const qc = qcEtiketPdf({
      soort: "qc",
      formaat: "DYMO_101x54",
      alleenLezen: true,
      bonnr: 123456,
      groepnr: 1,
      klant: "Lichtstudio BV",
      referentie: "Project Oost",
      subreferentie: "Inkomhal",
      orderTekst: "Order 123456-1",
      profiel: "NOMALED.P10.ZW",
      gebruikerDatum: "MS/20261210",
    });
    expect(qc.getNumberOfPages()).toBe(1);
    expect(qc.output()).toContain("QC");

    const sikta = siktaEtiketPdf({
      soort: "sikta",
      formaat: "DYMO_101x54",
      alleenLezen: true,
      bonnr: 123456,
      groepnr: 2,
      lijnnr: 15,
      artnr: "SIKTA.M1.20.27",
      omschrijving: "Sikta Mini IP20 2700K zwart",
      extraRegels: ["+ Honingraatfilter"],
      aantal: 2,
    });
    expect(sikta.getNumberOfPages()).toBe(2);

    const box = boxEtiketPdf({
      soort: "box",
      formaat: "DYMO_101x54",
      alleenLezen: true,
      bonnr: 123456,
      groepnr: 1,
      klant: "Lichtstudio BV",
      referentie: "Project Oost",
      subreferentie: "Inkomhal",
      bonGroepWeergave: "12,3456 - 001",
      barcode: "B0123456-001",
      labelTekst: "BOXLABEL",
      badgeLetter: "B",
    });
    expect(box.output()).toContain("BOXLABEL");

    const spotBox = spotBoxEtiketPdf({
      soort: "spot-box",
      formaat: "DYMO_101x54",
      alleenLezen: true,
      bonnr: 123456,
      groepnr: 1,
      subgroepnr: 3,
      spotType: "SIKTA",
      klant: "Lichtstudio BV",
      referentie: "Project Oost",
      subreferentie: "Hal",
      bonGroepWeergave: "12,3456 - 003",
      barcode: "S0123456-003",
      labelTekst: "SIKTA BOXLABEL",
      badgeLetter: "S",
      heeftLedProductie: true,
      prodGroep: "PROD 1",
    });
    expect(spotBox.output()).toContain("SIKTA BOXLABEL");

    const tekening = tekeningEtiketPdf({
      soort: "tekening",
      formaat: "DYMO_101x54",
      alleenLezen: true,
      bonnr: 123456,
      groepnr: 1,
      klant: "Lichtstudio BV",
      referentie: "Project Oost",
      subreferentie: "Inkomhal",
      profiel: "NOMALED.P10.ZW",
      bonGroepWeergave: "12,3456 - 001",
      barcode: "T0123456-001",
      labelTekst: "TEKENING",
      badgeLetter: "T",
    });
    expect(tekening.output()).toContain("TEKENING");

    const pre = preProductieEtiketPdf({
      soort: "preproductie",
      formaat: "DYMO_101x54",
      alleenLezen: true,
      bonnr: 123456,
      groepnr: 1,
      aantal: 3,
      klant: "Lichtstudio BV",
      referentie: "Project Oost",
      subreferentie: "Inkomhal",
      profiel: "NOMALED.P10.ZW",
      bonGroepWeergave: "12,3456 - 001",
      barcode: "P0123456-001",
      labelTekst: "PRÉPRODUCTIE",
      badgeLetter: "P",
    });
    expect(pre.getNumberOfPages()).toBe(3);
  });

  it("genereert GoDex 100x10 mm PDFs voor CE en Spot-CE", () => {
    const ce = ceEtiketPdf({
      soort: "ce",
      formaat: "GODEX_100x10",
      alleenLezen: true,
      bonnr: 123456,
      groepnr: 1,
      profiel: "NOMALED.P10.ZW",
      ceLabelActief: true,
      etiketten: [
        {
          volgnr: 1,
          barcode: "123456-1",
          serienummerTekst: "*123456-1-1*",
          datum: "10/12/2026",
          vermogen: 32.4,
          voedingInProfiel: false,
          zonderVoeding: true,
          geenCeGegevens: false,
          kleur: "2700K",
          cri: "90",
          website: "www.NOMALED.be",
        },
      ],
    });
    expect(ce.getNumberOfPages()).toBe(1);
    expect(ce.output()).toContain("www.NOMALED.be");

    const spotCe = spotCeEtiketPdf({
      soort: "spot-ce",
      formaat: "GODEX_100x10",
      alleenLezen: true,
      bonnr: 123456,
      groepnr: 2,
      subgroepnr: 2,
      lijnnr: 15,
      spotType: "SIKTA",
      artnr: "SIKTA.M1.20.80",
      omschrijving: "Sikta TW",
      aantal: 2,
      ip: "IP20",
      cri: "CRI90+",
      lichtkleur: "80",
      vermogen: "6W",
      stroom: "350mA CC",
      vierDraads: true,
      datum: "10/12/2026",
      barcode: "123456-2",
      waarschuwing: "Do not connect under voltage",
      website: "www.nomaled.be",
    });
    expect(spotCe.getNumberOfPages()).toBe(2);
    expect(spotCe.output()).toContain("Do not connect under voltage");
  });

  it("genereert A4 liggende Zaagbon en strikt alleen-lezen Montagebon met V12-afwijkingsmelding", () => {
    const zaag = zaagbonPdf({
      soort: "zaagbon",
      formaat: "A4_LANDSCAPE",
      alleenLezen: true,
      bonnr: 123456,
      groepnr: 1,
      bonGroepWeergave: "12,3456 - 001",
      barcode: "Z0123456 - 001",
      klant: "Lichtstudio BV",
      referentie: "Project Oost",
      subreferentie: "Inkomhal",
      profiel: "NOMALED.P10.ZW",
      profielOmschrijving: "Opbouwprofiel zwart",
      profielKleur: "Zwart",
      complexeConfiguratie: true,
      info: "Verstek 45 graden",
      datum: "10/12/2026",
      regels: [
        {
          type: "Profiel",
          artnr: "NOMALED.P10.ZW",
          omschrijving: "Opbouwprofiel zwart",
          aantal: 2,
          lengte: 4.5,
          voorraad: 14,
          magazijn: "A1",
        },
      ],
      zaagmaten: [{ lijnnr: 1, aantal: 2, lengte: 2.25, opm: "123456-1-1" }],
    });
    expect(zaag.output()).toContain("ZAAGLIJST");

    const montage = montagebonPdf(voorbeeldMontagebon);
    const out = montage.output();
    expect(out).toContain("MONTAGEBON");
    expect(out).toContain("ALLEEN LEZEN");

    const dispatched = genereerProductieEtiketPdf(voorbeeldMontagebon);
    expect(dispatched.bestandsnaam).toBe("montagebon-123456-1.pdf");
  });

  it("ProductieEtikettenBalk haalt montagebon op en toont V12-afwijkingsmelding na PDF-export", async () => {
    const spy = vi.spyOn(api, "getProductieEtiket").mockResolvedValue(voorbeeldMontagebon);
    const saveMock = vi.fn();
    const genSpy = vi.spyOn(pdfModule, "genereerProductieEtiketPdf").mockReturnValue({
      doc: { save: saveMock } as unknown as ReturnType<typeof montagebonPdf>,
      bestandsnaam: "montagebon-123456-1.pdf",
    });
    const user = userEvent.setup();
    render(
      <ProductieEtikettenBalk
        bonnr={123456}
        groepnr={1}
        soorten={["montagebon", "qc"]}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Montagebon" }));

    await waitFor(() => {
      expect(spy).toHaveBeenCalledWith("montagebon", 123456, 1, {
        lijnnr: undefined,
        spotType: undefined,
      });
      expect(saveMock).toHaveBeenCalledWith("montagebon-123456-1.pdf");
      expect(screen.getByRole("status")).toHaveTextContent(/bon_led\.opm/i);
    });
    genSpy.mockRestore();
    spy.mockRestore();
  });
});
