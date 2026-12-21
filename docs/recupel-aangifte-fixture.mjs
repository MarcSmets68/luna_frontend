import { createServer } from "node:http";

const port = Number(process.env.RECUPEL_FIXTURE_PORT ?? 8091);

createServer((request, response) => {
  const url = new URL(request.url, "http://localhost");
  const send = (status, body) => {
    response.writeHead(status, { "content-type": "application/json" });
    response.end(JSON.stringify(body));
  };
  if (request.method !== "GET") return send(405, { error: { code: 405 } });
  if (url.pathname === "/web/test") return send(200, { databaseConnected: true, readOnly: true });
  if (url.pathname !== "/web/rapportage/recupel-aangifte") return send(404, { error: { code: 404 } });
  if (request.headers["x-auth-token"] !== "fixture") {
    return send(401, { error: { code: 401, message: "Ongeldige sessie." } });
  }
  if (url.searchParams.get("categorie") === "BLOK") {
    return send(200, {
      exactTotaal: false,
      waarschuwingen: ["Voorzetsel niet gevonden voor artikel ONB-1 (document 2280323, regel 1)."],
      munt: null,
      storten: null,
      vorderen: null,
      nettoTeStorten: null,
    });
  }
  const datum = url.searchParams.get("datumVan");
  if (!datum || datum > url.searchParams.get("datumTot")) {
    return send(400, { error: { code: 400, message: "Kies een geldige periode." } });
  }
  return send(200, {
    exactTotaal: true,
    waarschuwingen: [],
    munt: "EUR",
    storten: {
      categorieen: [
        { categorie: "1.1", omschrijving: "Verlichtingstoestellen", regels: 2, aantal: "3.0000000000", recupel: "0.6000000000" },
      ],
      regels: [
        {
          richting: "storten", categorie: "1.1", categorieOmschrijving: "Verlichtingstoestellen",
          artnr: "IMP-100", omschrijving: "LED armatuur", facnr: 2280323, datum, land: "BE",
          creditnota: false, klnr: 42, naam: "Klant BE NV", aantal: "4.0000000000", recupel: "0.8000000000",
        },
        {
          richting: "storten", categorie: "1.1", categorieOmschrijving: "Verlichtingstoestellen",
          artnr: "IMP-100", omschrijving: "LED armatuur", facnr: 2280324, datum, land: "BE",
          creditnota: true, klnr: 42, naam: "Klant BE NV", aantal: "-1.0000000000", recupel: "-0.2000000000",
        },
      ],
      totaal: { regels: 2, aantal: "3.0000000000", recupel: "0.6000000000" },
    },
    vorderen: {
      categorieen: [
        { categorie: "1.1", omschrijving: "Verlichtingstoestellen", regels: 1, aantal: "2.0000000000", recupel: "0.4000000000" },
      ],
      regels: [
        {
          richting: "vorderen", categorie: "1.1", categorieOmschrijving: "Verlichtingstoestellen",
          artnr: "BEL-200", omschrijving: "Inbouwspot", facnr: 2280325, datum, land: "NL",
          creditnota: false, klnr: 99, naam: "Klant NL BV", aantal: "2.0000000000", recupel: "0.4000000000",
        },
      ],
      totaal: { regels: 1, aantal: "2.0000000000", recupel: "0.4000000000" },
    },
    nettoTeStorten: "0.2000000000",
  });
}).listen(port, "127.0.0.1", () => console.log(`Fixture: http://127.0.0.1:${port}/web`));
