# Plaatsingen lezen — veldmapping en grenzen

`/plaatsingen` en `/plaatsingen/[planr]` gebruiken uitsluitend de bestaande
`GET /web/plaatsing` en `GET /web/plaatsing/{planr}`. Geen mutaties, nieuwe
backendcontracten of wijzigingen aan de database.

## Contract en bron

Gecontroleerd tegenover `MarcSmets68/luna_backend` (`main`),
`src/Luna/BusinessLogic/PlaatsingBE.cls`, `src/Luna/Web/PlaatsingHandler.cls`
en `bruno/Plaatsing/{List,Get}.bru`. Legacyreferentie: de aangeleverde
`LunaV12\Plaatsing.w`, met name regels 512–515 en 2578–2613.

De lijst retourneert `{ items, page, pageSize, hasMore }`, nieuwste planr eerst.
Filters: `planr` is een prefix, `naam` zoekt zowel de huidige klantnaam als de
opgeslagen adresnaam, `klnr` is exact. Een lege lijst is geen fout. Alleen een
detail-404 betekent niet gevonden; overige fouten lopen via de gedeelde
API-fout- en sessieafhandeling, nooit via een fixture-fallback.

| JSON / scherm | Backendbron en betekenis |
|---|---|
| `planr`, `datum`, `klnr` | `plaatsing.planr`, `.datum`, `.klnr`; datum kan null zijn |
| `klantNaam` | `klant.naam`, met `plaatsing.naam` als fallback |
| `vrtgw`, `vrtgwNaam` | `plaatsing.vrtgw`, naam via `gebruiker.kode` (zie onbekenden) |
| `project` / Projectcode | `plaatsing.project`, **tekstcode**, leeg/null blijft onbekend; geen projectdossierlink |
| `bonnr` / Orderbevestiging | `plaatsing.bonnr`, null bij 0; alleen positieve sleutels krijgen een orderlink |
| `factuur` | `plaatsing.factuur`; ja/nee/onbekend, geen factuurnummer of bewijs van uitgifte |
| `datumAfsluiting` / Status | `plaatsing.datum-afsluiting`; datum aanwezig = Afgesloten, anders Open |
| `naam`, `naam1`, `adres`, `postnr`, `stad` | Adressnapshot op de plaatsing; geen automatische overschrijving vanuit klant |
| `land` | Huidige `klant.land`, leeg als de klant niet gevonden wordt |
| `lnaam`, `lnaam1`, `ladres`, `lpostnr`, `lstad` | Plaatsingsadres op de plaatsing |
| `telefoon`, `gsm`, `gsm2`, `email`, `email2` | Huidige klantgegevens: `tel`, `gsm`, `gsm2`, `email`, `email2` |
| `plaatsingswijze` | `plaatsing.plaatsing`; vrije contracttekst; legacy `--------` wordt als leeg getoond |
| `plaatsingsdatum`, `prijs` | Gelijknamige plaatsingsvelden; null is geen datum/prijs van nul |
| `locatie` | `plaatsing.magazijn` |
| `swVoorbereiding`, `voorbereiding` | `plaatsing.sw_voorbereiding`, `.voorbereiding`; null-vlag wordt als onbekend getoond |
| `swOpvolging`, `opvolging` | `plaatsing.sw_opvolging`, `.opvolging`; null-vlag wordt als onbekend getoond |
| `opm`, `facturatie` | Gelijknamige tekstvelden; geen afgeleide planning of boeking |
| `klassementmap`, `werkbonmap` | Gelijknamige tekstvelden; geen toegang tot netwerkmappen verondersteld |

## Navigatie en expliciete onbekenden

- Klantdossier → plaatsingen met exact `klnr`-filter; plaatsing → klant/order.
- Order → **Plaatsingen van deze klant**: het contract ondersteunt geen
  `bonnr`-filter. De lijst toont het ordernummer per plaatsing; geen filtering
  van slechts één pagina en geen onjuiste claim dat alle plaatsingen bij
  de geopende order horen.
- Filters, pagina, klant en brondossier blijven in de terugweg bewaard via
  `overview-navigation`. Alleen expliciet toegestane lokale routes zijn geldig.
- Legacy zoekt de techniekernaam in **vrtgw**, de bestaande API in
  **gebruiker**. Ook `project` zoekt legacy op in `vrtgw`, niet in een
  projecttabel. Dit PR toont het bestaande API-contract zonder een nieuwe
  betekenis of join te verzinnen; inhoudelijke pariteit moet nog worden bevestigd.
- Legacy gebruikt land `BE` als fallback bij ontbrekende klant; de API geeft
  leeg terug. De frontend verzint geen land.
- Geen plaatsingslijnen, factuurnummers, print/mail, agenda of schrijf-/planacties.

## Proberen en bewijs

Start met de **bevestigde test-PASOE** basis-URL (eindigend op `/web`):
`API_BASE_URL="$LUNA_TEST_API_BASE_URL" npm run dev` en open `/plaatsingen`
na aanmelden. De databasepoort moet vooraf als **4500 (TEST)** bevestigd zijn;
3500 is productie en valt buiten deze opdracht.

Contract- en routetests: `npx vitest run src/lib/api/__tests__/plaatsingen.test.ts src/features/plaatsingen src/lib/__tests__/overview-navigation.test.ts`.
Fixtures staan onder `src/features/plaatsingen/data/mock-plaatsingen.ts`, uitsluitend
voor tests; geen runtime-import door routes. De PR bevat het actuele browserbewijs.
Een lokale fixture demonstreert de echte HTTP-/serverrenderroute, **niet** de
beschikbaarheid, inhoudelijke joinpariteit of volledigheid van echte testdata.
