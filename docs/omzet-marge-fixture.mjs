import { createServer } from "node:http";

const amounts = { aantal: "2.0000000000", omzet: "37.1250000000", kost: "20.2468000000", marge: "16.8782000000" };
const port = Number(process.env.OMZET_FIXTURE_PORT ?? 8089);

createServer((request, response) => {
  const url = new URL(request.url, "http://localhost");
  const send = (status, body) => {
    response.writeHead(status, { "content-type": "application/json" });
    response.end(JSON.stringify(body));
  };
  if (request.method !== "GET") return send(405, { error: { code: 405 } });
  if (url.pathname === "/web/test") return send(200, { databaseConnected: true, readOnly: true });
  if (url.pathname !== "/web/rapportage/omzet-marge") return send(404, { error: { code: 404 } });
  if (request.headers["x-auth-token"] !== "fixture")
    return send(401, { error: { code: 401, message: "Ongeldige sessie." } });
  if (url.searchParams.get("klnr") === "999") return send(200, {
    exactTotaal: false, waarschuwingen: ["Onbekende bronwaarde voor omzet of kost (document 1234567, regel 1)."],
    totalen: null, regels: [], munt: null,
  });
  const datum = url.searchParams.get("datumVan");
  if (!datum || datum > url.searchParams.get("datumTot"))
    return send(400, { error: { code: 400, message: "Kies een geldige periode." } });
  return send(200, {
    exactTotaal: true, waarschuwingen: [], munt: "EUR",
    totalen: { ...amounts, margePct: "83.3623091056" },
    regels: [{
      ...amounts, margePct: url.searchParams.get("margeOpAankoop") ? "83.3623091056" : "45.4631649832",
      facnr: 1234567, lijnnr: 1, datum, creditnota: false, klnr: 42,
      naam: "Voorbeeld BV", vrtgw: "A1", artnr: "ARM-1", omschrijving: "Witte armatuur", groep: "LAMP",
    }],
  });
}).listen(port, "127.0.0.1", () => console.log(`Fixture: http://127.0.0.1:${port}/web`));
