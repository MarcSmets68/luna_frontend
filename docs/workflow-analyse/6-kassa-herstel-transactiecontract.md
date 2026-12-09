# Legacy Status- en Transactiecontract — 6: Kassa en herstel

**Status:** Alleen-lezen bronanalyse; geen applicatie-, schema- of DB-wijzigingen. LunaNew **4500** alleen als fixtureplan (§8); **poort 3500 niet gebruikt en nooit gebruiken**. Geen opdracht tot herbouw.\
**Scope (6):** kassaverkoop, afhalen tegen order, betaling, ticketuitvoer en conversie naar factuur; zelfstandig herstelrapport, herstellingsbon en leverancier-RMA. Ontvangst, voorraad, pick, pakbon en factuur alleen als raakvlak met stukken 2B/3B/5.\
**Bronnen:** [LunaV12-bronarchief](https://app.devin.ai/attachments/840f0a3f-c15f-46c6-a080-2c0f2ed138e5/lunav12-src.zip), incl. `Databases/LunaNew.df`; [broninventaris](https://app.devin.ai/attachments/31d034db-77bd-4541-842c-587f1b12022b/inventory.md):25,51,104 (werkpakket 4D, hier stuk 6); [DB-blokkadelijst](https://app.devin.ai/attachments/97714c85-f2f5-452d-ae4e-11ecc2739599/db-blocked-bugs-lunav12.md); [stuk 5 als format](https://app.devin.ai/attachments/ddead4e4-865b-4129-8815-055d5ae5cafb/5-inventaris-hertelling-artikelbeheer-transactiecontract.md); backend `MarcSmets68/luna_backend` main `1f69de1`, frontend development `feaa482`. V12-paden zijn relatief aan `LunaV12/`, behalve de schemadump.\
**Doelgroep:** PASOE-, frontend- en Luna Testteam. **[FEIT]** = bronbewijs, niet live bevestigd. **[ERP-ADVIES]** = ontvangen doelbeeld, geen V12-gedrag of bouwgoedkeuring. **[GAP — akkoord Marc]** = business- of datamodelbesluit nodig. **[OPEN VRAAG]** = niet vastgesteld. **[AANNAME]** = werkhypothese, geen vastgesteld gegeven.

---

## 1. Globale coexistentieregels & `syspara`-vlaggen

**[FEIT]** Drie afzonderlijke sleutelruimten: `kas(kasnr)` en `kaslijn(kasnr,lijnnr)`; `herstel(rapnr)`; `bon_herstel(bonnr)` bij `bon.type = "HERSTELLING"`. Die laatste gebruikt geen eigen documentnummer; `bon_herstel.rapnr` wijst in deze workflow naar **`afkeur.rapnr`**, niet naar `herstel.rapnr` (`Bon.w:11639–11674,17048–17073`). `herstelstatus(stempel)` is een aparte stamgegevenstabel (`LunaNew.df:6709–6722,9487–9567,9615–9954`). `kas.facnr` en de `faclijn`-bronvelden zijn applicatiekoppelingen; een sleutel alleen bewijst geen geldige relatie of afgeronde facturatie.

**[FEIT] Gebruikssignalen per traject.** Datums hieronder zijn ZIP-entrydatums, geen uitroldatums of transactiedatums. Het archief bevat geen rijdump. Een hoogste sleutel is geen recordaantal en kan door verwijdering, handmatige nummering of import afwijken van de laatste transactiedatum.

| Traject | Laatste menu-/bronsignaal in het archief | Laatste records: wat wel en niet afleidbaar is | Voorlopig besluit |
| --- | --- | --- | --- |
| Kassa | Kantoor: `Menu.w` (2026-08-20):510–516,1090–1098,1469–1475,2613–2618,3297–3302,3418–3423 → Kasticket (`Kas.w`, 2026-07-17), Aanmaken ticket, overzicht (`Lijst/LstKas2.w`, 2024-08-13), conversie (`KasFac.w`, 2025-10-31). `MenuTest.w` heeft dezelfde routes. **Bij profiel Lichthuis staan submenu en knop uit** (§1.1). | `Kas.w:2023–2027,2331–2334`: opent hoogste `kasnr`, nieuwe datum `TODAY`; `KasFac.w:1010–1015`: optionele datums, alleen `facnr = 0`, geen vaste jaardrempel. De regelcommentaren “12/09/2019 ticket 471” bij prijsaanroepen zijn onderhoudsbewijs, geen laatste verkoop. Geen telling, maximum of laatste conversie uit bron. | Niet actief **via dit Lichthuis-menu**; ander profiel, ingang, vestiging of historische boekingen onbevestigd. Geen writes plannen tot Marc bevestigt. |
| Los herstelrapport | `Menu.w:492–493,1048–1056,2466–2471,3385–3390`: Herstellingsrapport → `Herstel.w` (2026-07-17), Overzicht herstellingen → `Lijst/LstHerstel2.w` (2022-08-04). Eerste uitvoer via `Lijst/LstHerstel.w` (2025-10-31). | `Herstel.w:1325–1332,1578–1579,1060`: hoogste `rapnr` bij start, intake en afsluiting standaard `TODAY`; geen vaste jaardrempel of laatste datum. Het overzicht kan niet als gebruiksbewijs dienen: het bevraagt `offerte` (§3). | Route aanwezig, actief gebruik niet vastgesteld; afzonderlijk laten bevestigen. |
| Herstellingsbon / RMA | Kantoor: `Menu.w:1005–1013,3396–3401,5302–5312` → `Bon.w` (2026-12-04) en `Zoek/WijzBon2.w` (2026-07-17), plus ontvangst in `Instock*.w` (2026-07-17). NPP-menu (2026-11-16): Herstellingen meldt alleen “Button nog niet actief” (`NPP/Menu2.w:437–445`). | Ticket 583 documenteert actieve **logica**, geen echt dossier; `Conversie/Conversie-herstelling.p:1–28` (2021-01-18) toont historische conversielogica en kan lege statusdatums verklaren, niet hoeveel dossiers zijn geconverteerd. `Zoek/WijzBon2.w:929–975` heeft standaard “ALLES BEHALVE HERSTELD”, geen datumcutoff. `Bon.w:15119–15134` gebruikt nummergrens 5.000.000 voor weborders, geen jaartal. Geen laatste dossier of beweging uit bron. | Meer kantoorprocesintegraties dan bij los rapport, maar geen bewijs van feitelijk gebruik. NPP-knop is geen alternatief. |

### 1.1 `syspara`-vlaggen die 6-gedrag sturen

| Instelling | V12-effect |
| --- | --- |
| `klant` | `Menu.w:4735` laadt `Include/Menu.i:70`; bij `cKlant = "Lichthuis"` maakt `Menu.w:4936–4944` het kassasubmenu ongevoelig en verbergt/deactiveert het `B-KAS`. In `Kas.w:1036–1040,2000–2014` kiest profiel Reigel `ImportScanner3.p("N")`, anders `ImportScanner.p("N")`; Recupel is lokaal initieel aan. |
| `part-klantnr` | Voorstel klant voor verzamelfactuur; klantkeuze blijft nodig (`KasFac.w:650–662,884–896,455–471`). |
| `PDFprinter`, `briefhoofdprinter`, `PDFdir`, `swAfdruk`, `DefAfdruk`, logo's | Uitvoer-/omgevingsdefaults in `KasFac.w:650–662,730–856`; geen bewijs van betaling of activering. |
| `herstellingdir` | Pad voor rapportklassement; opent Verkenner met `herstel.klassementmap` (`Herstel.w:865–875,1320–1324)). Geen bewijs van een documentaudit. |
| `herstelstatus` (geen `syspara`) | Stamdata: `stempel,volgnr,swVast,swMagazijn,swTerPlaatse,controletijd`; kantooronderhoud via `Menu.w:2477–2483` → `Update/UpdStatus.w:47,602–640`. Statuskeuzes op locatie/volgnummer in `Bon.w:18300–18333`; opvolging gebruikt termijnen (`Zoek/WijzBon2.w:468–500,550–605`). |

### 1.2 Verplichte PASOE-transactieregels (afwijking van V12-locks)

1. Alleen voor een goedgekeurde schrijfactie: korte expliciete `DO TRANSACTION`, vaste lockvolgorde, `EXCLUSIVE-LOCK NO-WAIT NO-ERROR` en `LOCKED` vóór `AVAILABLE` → **409**; herlees bron, status en hoeveelheden onder lock (`luna_backend/docs/coexistentie.md`). Geen dialoog, print, mail of bestandsschrijfwerk in de DB-transactie.
2. Behoud de bestaande sleutels en nummerreeksen; de dump heeft geen sequences en de hieronder geciteerde allocators lezen meestal het laatste record **NO-LOCK**, niet onder een gedeelde allocatorlock. Unieke-indexconflict mag geen halve transactie nalaten. Herlees na onbekende commit; geen automatische herhaling van een boeking.
3. Ticket/orderreservering/voorraad/log horen per bevestigde verkoop bij elkaar; factuurkoppelingen en regels per gekozen verzameling; herstelstatus en expliciete voorraadboeking alleen samen waar die boeking zakelijk hoort. Lees-only uitvoer mag niet ongemerkt boeken. Behandel onbekende statussen en oude records als zodanig; niet uit UI-labels afleiden.

## 2. Transactiecontract per 6-actie

### Actie 6-1 — Kasticket samenstellen, opslaan en afdrukken

**Bron:** `Kas.w:138–145,803–828,1028–1079,1470–1499,1879–1953,2306–2334,2428–2810,2926–2947,3081–3187`; `Lijst/LstKas.p:53–128`; `Lijst/LstKas1.w`.

#### Precondities & selectiefilters

- **[FEIT]** Artikelkeuze, scan/import of vrije regel naar `tmpkaslijn`; prijsselectie, actieprijs, korting, BTW, Recupel en eventuele samenstellingsregels zijn invoerpaden, nog geen `kas`-write. Bevestiging vereist een vertegenwoordiger en minstens één tempregel. Nieuw ticket stelt `TODAY` en sessiegebruiker voor; `betaald` begint onwaar. Voor het artikelpad kunnen stock/uitverkoop en toonzaal relevant zijn.

#### Nummering & locks

- **[FEIT]** `FIND LAST kas NO-LOCK` + 1, anders 1. `pHernummerKaslijn` rangschikt tempregels met stappen van 5000. Artikelwijziging met exclusieve lock; per artikel `FIND LAST artlog NO-LOCK` + 1, anders 1. Geen web-409-contract in V12.

#### Geschreven records & exacte velden

- **[FEIT]** `kas`: `kasnr,datum,vrtgw,u-ref,facnr,betaald`. `kaslijn`: `kasnr,lijnnr,artnr,omschr,aantal,vprijs,recupel,korting,bedrag,totaal-recupel,bedrag-recupel,btw-kode,aprijs,datum,bonnr,blijnnr,u-ref,magazijn,kolomtitel,infolijn,uitverkoop`. Kostfallback via `aprijsI` als de regelkost nul is. Voor beschikbaar stockartikel: `winkel -= aantal` als `toonzaal`, anders `aantal -= kaslijn.aantal`. Bij `uitverkoop` en `winkel <= 0` vervalt de uitverkoopvlag.
- **[FEIT]** `artlog`: `artnr,lijnnr,datum=TODAY,uur,omschr,kllev=0,naam="KASSAVERKOOP",beweging="K",aprijs,munt,koers,id,docnr="KAS"+STRING(kasnr,"999,9999"),aantal=-kaslijn.aantal,stock=aantal+gereserveerd+winkel+x-aantal,opm` (leeg of `GEMENGD`). Koers uit `munt`, fallback 1.
- **[FEIT]** Opslaan roept `LstKas.p(kasnr,FALSE)` aan voor `n-bedrag,recupel-bedrag,b-bedrag,tot-btw` en BTW-arrays `btwkode,btwtekst,btwbasis,btwbedrag`; deze rekenen per regel afgeronde netto- en Recupelbedragen, daarna BTW per code. Pas daarna kiest het OK-pad de ticketafdruk `LstKas1.w`; geen betaaltransactie bij afdruk.

### Actie 6-2 — Afhalen via bestaande bon

**Bron:** `Kas.w:1138–1157,2676–2763,2818–2889`.

#### Precondities & selectiefilters

- **[FEIT]** Klantkeuze en `SelBon1.w` leveren volgens de caller gekozen bonregels in `h-lijn` (de aangeroepen selector zit niet in het archief, dus zijn interne filters zijn niet vastgesteld); `overnemen-bon` maakt tempregels met `bonnr,blijnnr,verwerk=TRUE`. Actieprijs kan prijs en korting overschrijven; dit verandert nog geen reservering.

#### Nummering & locks

- **[FEIT]** Zelfde ticket als 6-1; bij verwerken lookup op `(bonnr,blijnnr)`, dan exclusieve locks op bonlijn, artikelen (incl. relevante BOM-niveaus) en bon. Tempvlag `verwerk` wordt uitgezet; geen duurzaam verzoek-ID.

#### Geschreven records & exacte velden

- **[FEIT]** `w-aftrek = MIN(kaslijn.aantal, bonlijn.te-leveren)`; `w-reserv = bonlijn.gereserv` als verkoopaantal groter is dan de reservatie, **anders `bonlijn.te-leveren`**. Verlaag `bonlijn.te-leveren,gereserv`; zet `bonlijn.stempel = "D"` bij op of onder nul (saldo naar nul), anders `"B"`. Verlaag `artikel.besteld-kl,gereserveerd`; geef `w-reserv` terug aan `winkel` of `aantal`, waarna 6-1 de verkochte hoeveelheid afboekt. Bij gemengd artikel vermindert `pbesteld-kl` op componenten, maximaal twee niveaus volgens `artlijn.aantal,swVast` en parentfactor (`Kas.w:2726–2741)).
- **[FEIT]** Herleid `bon.stempel` naar `D/B`, maar de werkelijke zoekopdracht in V12 voor resterende leverregels is niet op de huidige bon begrensd (§3). Geen mutatie van `gereserv-bevestigd` in dit blok.

### Actie 6-3 — Betalen, corrigeren, verwijderen en overzicht

**Bron:** `Kas.w:1087–1133,1283–1358,1562–1569,1615–1651,2446–2495`; `Update/MaakDocument.w:315–330`; `Lijst/LstKas2.w:467–533`.

#### Precondities & selectiefilters

- **[FEIT]** Bestaand ticket en `check-gebruik`; bevestiging voor betaalvlag en hard-delete. Overzicht filtert op datum en betaald/onbetaald. “Aanmaken ticket” is een afzonderlijk handmatig nummerpad; alleen controle dat het nummer nog niet bestaat.

#### Nummering & locks

- **[FEIT]** Bestaand nummer blijft; betaalvlag via exclusieve lock op `kas`. Correctie draait oude regels terug, verwijdert ze en schrijft de tempregels opnieuw; delete houdt een ticketlock bij bevestiging en vraagt per regel of stock moet worden teruggezet.

#### Geschreven records & exacte velden

- **[FEIT]** Betaalactie toggelt uitsluitend `kas.betaald` (ABL-korte veldnaam `kas.betaal`); geen afzonderlijke afhaalvlag of betalingstransactie. Bij wijziging: herstel de actuele toonzaal-/gewone bucket en schrijf per stockregel een positieve `A`-log met referentie `KAS…` en `opm=ANNULATIE[ GEMENGD]`; verwijder oude `kaslijn` en post de nieuwe set. Delete kan dezelfde log maken, maar zet voorraad dan altijd terug in `artikel.aantal`, ongeacht toonzaal; verwijdert daarna `kaslijn` en `kas`. Beide compensatiepaden reconstrueren de bronorder/reservering niet. Handmatige aanmaak schrijft alleen `kas.kasnr`. Overzicht is uitvoer, geen betaal- of afsluitboeking.

### Actie 6-4 — Kassaverkoop overzetten naar verzamelfactuur

**Bron:** `KasFac.w:455–483,650–662,712–856,905–1042`; `Lijst/LstFac.p:310–399`; stuk 3B voor verdere factuurstatussen.

#### Precondities & selectiefilters

- **[FEIT]** Kies factuurklant, optioneel inclusieve van-/totdatum; preview selecteert `kas.facnr = 0`, met `tmp-kas.verwerking = TRUE` initieel. Geen filter op `betaald` of op aanwezige regels in deze query. Alleen aangevinkte tickets worden verwerkt; zonder aangevinkte tickets maakt `maak-fac` niets aan, de caller gaat wel door naar `druk-fac`.

#### Nummering & locks

- **[FEIT]** Eén factuur voor de selectie, `FIND LAST factuur NO-LOCK` + 1 of 1; bron op `kasnr` exclusief gelockt, maar `facnr = 0` wordt na preview niet opnieuw getest. Factuurlijnen vanaf 1000, stap 1000. Daarna afzonderlijke uitvoerroutine.

#### Geschreven records & exacte velden

- **[FEIT]** `factuur`: `facnr,stempel="O",datum=TODAY,klnr,naam,naam1,adres,postnr,stad,vperiode,btw-nr,taal,land,btw-reg,munt,tekst,opm,vrtgw`; `n-bedrag,recupel-bedrag,b-bedrag` starten op nul. Per ticket `kas.facnr = ws-facnr`. Per regel `faclijn.facnr,lijnnr,artnr,omschr,aantal,korting,aprijs,vprijs,btw-kode,stempel="O",type="K",paknr=kasnr,plijnnr=kaslijn.lijnnr,datum=TODAY,klnr,kolomtitel`. `paknr` is hier **geen** pakbon-ID. Voor Belgische klant: `recupel = artikel.recupel` bij beschikbaar artikel met `afzonderlijk`, anders ticketwaarde; buiten BE nul. Rond `bedrag,totaal-recupel,bedrag-recupel` apart af. Geen voorraadwrite of overdracht van `kas.betaald` in `maak-fac`.
- **[FEIT]** `druk-fac` roept `LstFac.p(...,TRUE,...)` vóór uitvoer aan; deze berekent factuurtotalen, vervaldatum, voorschot en BTW-arrays, en kan `O → V` en `klant.to-boekhouding=TRUE` schrijven. Uitvoer kan scherm, print/PDF of mail zijn. Omzetreconciliatie met een dagontvangstenboek is niet aangetoond.

### Actie 6-5 — Los herstelrapport registreren, uitgeven en annuleren

**Bron:** `Herstel.w:49–53,648–676,906–951,978–990,1080–1110,1353–1398,1533–1634`; `Lijst/LstHerstel.w:421–576`.

#### Precondities & selectiefilters

- **[FEIT]** Kantoorrapport met verplichte klantnaam bij intake-save, artikelkeuze of gegevens op het rapport, wijziging alleen bij `O`. Save start automatisch rapportuitvoer. De uitvoering van `rapport`, niet het openen van het afdrukvenster, zet een beschikbaar `O`-rapport op `V`; ook schermuitvoer loopt door dit blok. Voorraad alleen als zowel `herstel.stock` als beschikbaar `artikel.stock` waar zijn. Annuleren alleen bij `V`.

#### Nummering & locks

- **[FEIT]** `FIND LAST herstel NO-LOCK` + 1 of 1. Wijziging/uitvoer/annulering zoekt rapport exclusief; stockpad zoekt eveneens het artikel exclusief en neemt voor het journaal per artikel de laatste regel + 1 of 1. Herdruk vanuit andere status voert de `O → V`-boeking niet opnieuw uit.

#### Geschreven records & exacte velden

- **[FEIT]** `herstel`: `rapnr,datum,klnr,naam,land,benaming,artnr,omschr,lot,lev-datum,klassementmap,verzendnota,aantal,stock,probleem,actie,actie-opm,maatregelen,nummer,opgesteld,goedgekeurd,datum-afsluiting,afsluit-opm,stempel`. Initieel `O`. Eerste uitvoer schrijft `V`; indien stockpad: `artikel.aantal -= herstel.aantal`. Annuleren `V → O` voegt hetzelfde aantal toe aan `artikel.aantal` indien de **huidige** voorwaarden gelden.
- **[FEIT]** `artlog`: `artnr,lijnnr,datum=TODAY,uur,omschr,kllev=herstel.klnr,naam,beweging="V"/"A",aprijs,munt,koers,id,docnr="HER"+STRING(rapnr,"999,9999"),aantal=-herstel.aantal bij V, +herstel.aantal bij A,stock=aantal+gereserveerd+winkel,opm` (leeg/`GEMENGD` bij uitvoer, `ANNULATIE[ GEMENGD]` bij annulering). Anders dan kassa zonder `x-aantal`.

### Actie 6-6 — Los herstelrapport sluiten, heropenen of verwijderen

**Bron:** `Herstel.w:764–803,1002–1063,1640–1665`; `Lijst/LstHerstel2.w:529–561`.

#### Precondities & selectiefilters

- **[FEIT]** Beschikbaar rapport en gebruikscontrole; sluitknop biedt heropenen bij `D`, anders afsluiten (dus niet alleen `V`). Hard-delete alleen voor `O` of `D` na bevestiging.

#### Nummering & locks

- **[FEIT]** Geen nieuw nummer; exclusieve lock op het bestaande rapport, onder meer vóór verwijderbevestiging.

#### Geschreven records & exacte velden

- **[FEIT]** Sluiten: `datum-afsluiting` (UI-default `TODAY`), `afsluit-opm`, `stempel="D"`. Heropenen: `stempel="V",datum-afsluiting=?`; laat `afsluit-opm` staan. Delete verwijdert `herstel` zonder voorraadcompensatie of verwijdering van `artlog`. Geen onderdelenreservatie, klantfactuur of RMA-koppeling in deze acties.

### Actie 6-7 — Herstellingsbon, werkvoorbereiding en leverancier-RMA

**Bron:** `Bon.w:101–103,6211–6241,11628–11674,13108–13121,13627–13769,15117–15172,17048–17073,18300–18333`; `Zoek/WijzBon2.w:511–519,661–688,929–975`; `Instock.w:2924–2954`, `Instock2.w:3571–3595`; `Picklist.w:1372–1376`, `SelFac.w:686–712`.

#### Precondities & selectiefilters

- **[FEIT]** `bon.type = "HERSTELLING"`; standaard `ZELF/MAGAZIJN/ONTVANGST`, bestek/garantie/prio uit. Statuskeuzes per locatie. Werkoverzicht join op `bonnr` met typefilter; filters op stempel, technieker, artikel en prefix. Dubbelklik opent de bon; inline schrijft het overzicht twee datums, geen algemene statusmachine. V12-pick-/factuurselecties kunnen een herstellingsbon zonder `HERSTELD` weigeren.

#### Nummering & locks

- **[FEIT]** Nummer uit de normale bonreeks (kantoor start 1, weborderreeks start 5.000.001). `bon_herstel` heeft dezelfde primaire sleutel. Normale save schrijft header en bonlijnen, zoekt bestaande subrecord exclusief; geen eigen `rapnr` voor de bon. Bij nieuw leveranciersafkeurrapport `FIND LAST afkeur NO-LOCK` + 1 of 1 en exclusieve update van de koppeling.

#### Geschreven records & exacte velden

- **[FEIT]** `bon_herstel`: `bonnr,artnr,omschr,probleem,facnr,fac-datum,ordnr,lev-dat,ref-lev,levnr,herstelling,locatie,stempel,datum,bestek-kosten,max-kosten,bestek,garantie,prior,herstel-datum,herstel-locatie-datum,technieker,opm-techn,rapnr`. Bij lege lijst zet V12 een tempregel `* HERSTELLING *` met `aantal=te-leveren=1` voor normale bonregel-save. Inline update schrijft `herstel-datum` of `herstel-locatie-datum`; deze zijn niet de statusdatum.
- **[FEIT]** Bij wijziging van de status is `datum=TODAY`. In de bestaande-bon-save kan een artikelregel `ONTVANGST/DIAGNOSE → OND.BESTELD` veroorzaken. Bij minstens één open materiële artikelregel (geen subtotalen, kolomtitels of infolijnen) en alle zulke regels `gereserv = te-leveren`: `IN HERSTELLING` met `datum=TODAY`. In `Bon.w` bewaakt een check de oude status `IN HERSTELLING/HERSTELD`; het geciteerde ontvangstblok heeft die statuscheck niet. Dit is een reserveringstrigger, geen bewijs van werkstart.
- **[FEIT]** Leverancierafkeur schrijft `afkeur.rapnr,bonnr,datum,stempel="O",levnr,artnr,omschr,probleem,actie-opm,lev-datum,verzendnota,klnr,opgesteld,aantal,ordnr,lijnnr` en waar beschikbaar leveranciersnaam/contact/land; schrijft daarna `bon_herstel.rapnr = afkeur.rapnr` en opent Afkeur. Niet gelijk aan een automatisch outbound-transport of voorraadboeking.

## 3. Legacy-bugs & quirks in 6 (niet blind kopiëren!)

### 3.1 Kernstuk

| Bronbewijs | Wat niet overnemen |
| --- | --- |
| `Kas.w:2695–2703,2751–2759`: reservatieaftrek neemt in de else-tak `te-leveren`, niet verkoopaantal; hoofdstatus zoekt een willekeurige open `bonlijn` zonder `bonnr`. | Geen overreservering of status beïnvloed door een andere bon; test gedeeltelijk afhalen met `te-leveren > gereserv > verkoopaantal` en een tweede bon met open saldo. |
| `Kas.w:1303–1351,2452–2495,2771–2807`: keuze zonder compensatie bij delete, bij compensatie altijd gewone bucket; wijziging boekt terug naar huidige toonzaalkeuze. Geen factuurguard in actiecode. | Geen hard-delete of herschrijven na factuur; geen stockretour zonder bewezen originele bucket en compensatieregels voor order en log. |
| `Lijst/LstKas.p:16–19,68–96,110–127`: arrays van twee, maar `btwctr < 3` laat poging tot derde index toe; totalen komen pas nadat de regels en voorraad zijn opgeslagen. `Kas.w:2844–2849,2868–2871` rekent het overnamebedrag uit oorspronkelijke `h-lijn`-prijs/korting na actieprijswijziging. | Valideer de volledige set en berekening vóór boeking. Geen derde code of uiteenlopende ticket- en factuurtotalen accepteren. |
| `KasFac.w:911–954,973–987,1010–1026`: geen hercheck van conversie, geen betaaltransfer en het huidige artikel kan Recupel opnieuw bepalen. `Lijst/LstKas2.w:489–519` bouwt datum-/betaalfilters zonder aangetoonde uitsluiting op `facnr`. | Tweede conversie van dezelfde ticketset blokkeren; geen aanname dat het overzicht een gereconcilieerd dagboek is. |
| `Lijst/LstHerstel.w:431–484`: rapport op scherm/print/mail triggert `O → V` vóór uitvoer; `Herstel.w:1353–1398` compenseert afgaand op actuele artikel-/rapportvlaggen. | Scheid read-only uitvoer van fysieke handoff; compenseer alleen een bewezen boeking. |
| `Lijst/LstHerstel2.w:529–561` toont en filtert `offerte`, niet `herstel`. `Herstel.w:1015–1061,1646–1649`: ook `O` kan dicht; opnieuw openen wordt altijd `V`. | Geen offertegegevens als herstelhistoriek; niet aannemen dat heropenen eerdere toestand of een voorraadboeking bewijst. |

### 3.2 Vervolgstukken

- **[FEIT]** Bij ontvangst kan de automatische overgang eerdere herstelstatus overschrijven (`Instock.w:2928–2950`); `bon_herstel.datum` houdt de laatste geschreven statusdatum bij, geen historiek. `HERSTELD` is in beschreven selecties een vrijgavevoorwaarde, geen bewijs van afhaling, facturatie of afsluiting.
- **[GAP — akkoord Marc]** Geen V12-stamstatus of rapportuitvoer als nieuwe auditbron gebruiken. Stel toegestane overgangen, voorraadmoment en factuurcorrecties vast vóór enige schrijfpilot.

## 4. Samenvattende statusovergangen (6)

| Object | V12-trigger | Overgang / betekenis |
| --- | --- | --- |
| `kas` | Ticket-save of betaaldknop | `betaald = FALSE ↔ TRUE` los van `facnr`. Geen apart afhaal- of kasafsluitveld. |
| `kas` → `factuur` | Verzamelselectie en factuuruitvoer | `facnr = 0 → nieuw facnr`; factuur `O → V` via bereken-/uitvoerpad. Geen tweede voorraadboeking. |
| `bon(lijn)` via kassa | Afhalen op gekoppelde artikelregel | Lijn `B` bij rest, `D` bij geen rest; header probeert dezelfde afleiding, met onbegrensde legacy-lookup. |
| `herstel` | Save, eerste rapportuitvoer, annuleren | Nieuw `O`; `O → V`; `V → O` bij annulering. Voorwaardelijke voorraad-`V/A` apart controleren. |
| `herstel` | Sluiten/heropenen/delete | Niet-`D → D`; `D → V`; `O/D → verwijderd` mogelijk zonder logcompensatie. |
| `bon_herstel` | Intake, statuskeuze, save/ontvangst | `ONTVANGST` initieel; `DIAGNOSE` selecteerbaar volgens stamdata; onderdelen kunnen naar `OND.BESTELD`, volledige reservatie naar `IN HERSTELLING`. `HERSTELD` geeft beschreven vervolgselecties vrij. Geen volledige transitiegraaf uit vaste bronwaarden afleiden. |

## 5. Matrix: DB-geblokkeerde items per 6-actie

| Item | Acties | Gevolg / grens |
| --- | --- | --- |
| DB-01 — auth | Alle webacties | Bestaande productierandvoorwaarde voor publieke toegang; geen POS- of RMA-uitzondering. |
| DB-02 — tekenset | 6-1, 6-3, 6-5–7 | Beschrijvingen, probleem/diagnose, RMA- en goedkeuringstekst zijn gevoelig. Geen stille vervanging van bewijs of bedragtekst door `?`. |
| DB-03 — duurzame idempotentie, oorspronkelijk inkoop | 6-1–4, 6-7 | Analoge beperking, geen nieuw vastgesteld DB-03-incident: geen algemene request-ID-tabel; `kas.facnr` onder lock beschermt herconversie van dezelfde tickets, geen algemene replaygarantie. |
| DB-04 — BOM-reservering | 6-2, 6-7 | `bonlijn.gereserv-bevestigd` bestaat, maar componenten delen alleen `artikel.pbesteld-kl`. Geen scheiding pending/bevestigd voor componenten. |
| DB-08 — indexering | 6-3–4, 6-7 | Analoge metingsvraag voor historische selectie: geen datumindex op `kas`; `bon_herstel` heeft wel datum- en statusindex, `herstel` datum- en afsluitdatumindex. Geen nieuwe prestatiecijfers. |
| DB-09 — audit/workflow | 6-3, 6-5–7 | Geen gebleken algemene status-, betalings-, custody- of goedkeuringshistoriek; een huidige stempel, bronreferentie en `artlog` zijn geen audittrail. |
| DB-10/11 — sleutels, relaties, breedtes | 6-1–7 | Allocatie via hoogste sleutel; geen DB-sequence. Relaties zijn applicatieconventies: bronregels/bon, ticket/factuur, bon/afkeur en `artlog.opm` zijn geen getypeerde audit- of FK-relaties. |
| DB-12 — BTW en creditnota | 6-1, 6-4, 6-7 | BTW-arrays van twee, ook bij `kas`; in factuurflow creditnota via bestaand type/contract, niet door een ticket negatief te herschrijven. |

## 6. Gap-analyse t.o.v. huidig `MarcSmets68/luna_backend`

| Onderdeel | Aanwezig op main `1f69de1` / frontend `feaa482` | Rest / grens |
| --- | --- | --- |
| Kassa | Geen overeenkomstige kassa-handler/BE of Bruno-flow gevonden. `FactuurHandler`, `FactuurBE` en `PakbonFactuurBE` zijn reguliere facturatie; geen broncontract voor `faclijn.type="K"` gevonden. | **[GAP — akkoord Marc]** Alleen archief onderzoeken tenzij actief gebruik is bevestigd. Stuk 3B en voorraadbouwstenen zijn geen kassa-/dagafsluitcontract. |
| Los herstelrapport | Geen zelfstandige handler/BE/Bruno-flow gevonden voor `herstel.rapnr` met `O/V/D` en `HER`-log. | **[GAP — akkoord Marc]** Alleen toevoegen bij bevestigd gebruik; niet hergebruiken als alias voor `bon_herstel`. |
| Herstellingsbon | `BonHandler.cls:511–524,810–845,929–936`: GET/POST/PUT `/web/bon/{bonnr}/herstel`, POST `diagnose`, `bestellen`, `hersteld`. `BonHerstelBE.cls:82–93,158–300` beperkt tot type HERSTELLING, heeft statusguards en auto-overgang. Bruno: `bruno/Bon/Herstel/`, `bruno/Bon/HerstellingAutoTransition*.bru`. Frontend: `src/lib/api/orders.ts:497–557`, `bon-detail-page.tsx:790` en `herstel-detail-panel.tsx` / `herstel-status-actions.tsx`. | **[GAP — akkoord Marc]** Inventaris “Missing” is achterhaald voor deze deelstroom. Statusmethodes schrijven de stempel zonder V12-statusdatum; auto-overgang alleen uit `OND.BESTELD`, vergelijkt alle bonlijnen zonder eis van minstens één relevante open lijn. Roepers in `BonLijnBE.cls:456–467` en `BonLijnReserveringBE.cls:114`, niet in het nieuwe bevestigingspad (`BonLijnReserveringBevestigingBE.cls:30`). Geen pariteit of live werking bewezen; bepaal eerst doelstatus “klaar voor herstelling”. |
| Uitvoer en RMA | Bestaande bon-/pakbon-/facturatiepaden zijn raakvlakken, geen aangetoonde custody-, RMA- of fiscale archiefstroom. | **[GAP — akkoord Marc]** Geen nieuw los menu voor wat in klant-/orderdetail thuishoort; aparte configuratie en lees-/schrijfscope per traject. |

## 7. Open vragen & aannames

### 7.1 ERP Analist — bouwdoel naast V12 (`[ERP-ADVIES]`)

Onderstaande zeven antwoorden zijn ontvangen. Ze zijn sectordoelbeeld, niet bewezen gebruik, V12-pariteit, juridische toets of toestemming tot implementatie. De vergelijking met legacy staat per antwoord apart.

1. **[ERP-ADVIES] Balieverkoop en kascontrole.** Alleen aparte kassa voor walk-in B2C cash-and-carry zonder factuur op naam, via het `dagontvangstenboek`; B2B, projecten en verkopen op naam via normale order/factuur. Bij actieve kassa: opeenvolgende ticketnummers, splitsing contant/kaart-Bancontact/Payconiq/voucher met terminalreferenties, dagelijkse Z-afsluiting per kassa en expliciete `kasverschil`-boeking met reden en goedkeuring door manager.\
   **[GAP — akkoord Marc]** `kas` heeft geen aangetoonde register-, betaalmethode-, terminal-, Z-close- of verschilregistratie; `betaald` is een toggle. Handmatig nummer en hard-delete ondergraven een aantoonbaar sluitende reeks. De B2C/B2B-routering, kasboek en beheersmaatregelen zijn niet aangetoond.
2. **[ERP-ADVIES] Conversie naar factuur.** Koppel ieder ticket aan `facnr`, markeer het als gefactureerd en haal omzet, BTW en Recupel uit de dagontvangsten (of boek tegen). Neem de ontvangen betaling op de factuur over als al voldaan. Voeg nooit opnieuw Recupel toe en wijzig geen bronticket na conversie; corrigeer uitsluitend met creditnota die naar `facnr` verwijst.\
   **[GAP — akkoord Marc]** `kas.facnr` en bronregels bestaan; uitsluiting/reversal in dagontvangsten, betaaloverdracht, onveranderlijkheid en afgedwongen creditroute niet. V12 herberekent Recupel deels op actuele artikeldata en hercontroleert de conversiestatus niet onder lock. Reconcilieer met stuk 3B en accountant vóór vrijgave.
3. **[ERP-ADVIES] Balie- en toonzaalvoorraad.** Consumeer `gereserveerd` bij reservatieafhaling, trek toonzaalverkoop uit afzonderlijke toonzaalvoorraad, en boek bij samengestelde armaturen óf de samengestelde SKU óf gepickte BOM-onderdelen, nooit beide. Blokkeer overpick en negatieve voorraad standaard; uitzondering alleen via supervisor met verplichte reden en natelling.\
   **[GAP — akkoord Marc]** `artikel.winkel` is de bestaande bucket op vlag `toonzaal`, geen extra numeriek veld. V12 geeft reservatie terug en boekt vervolgens af, kan te veel reservatie afboeken, muteert BOM-pending en kan gemengde verkoop uitsplitsen; geen bewezen garantie van óf/óf. Verwijdercompensatie kan verkeerde bucket treffen. Overpick-/negatiefguard, reden, supervisor en natelling zijn niet in dit contract aangetoond.
4. **[ERP-ADVIES] Rapport, bon en bewaring.** Gebruik `herstel` voor intake, garantiecontrole, diagnose en leverancier-RMA; koppel een herstellingsbon voor onderdelen, arbeid, omruil of factureerbaar werk. Klantbezit blijft custody tegen voorraadwaarde nul, nooit eigen stock; externe leverancier-RMA krijgt aparte custody-status. Eigen voorraad beweegt bij fysieke uitgifte, retour van ongebruikte onderdelen of ontvangst van een vervanging.\
   **[GAP — akkoord Marc]** Geen getypeerde koppeling tussen los rapport en bon, geen eigendoms-/custody-ledger of fysieke handoffstatus. `bon_herstel.rapnr` wijst naar leverancierafkeur; losse rapportuitvoer/annulering kan zelf eigen voorraad boeken. Koppel en boek niet op basis van gelijk nummer, afdruk of status alleen.
5. **[ERP-ADVIES] Bewijs en uitzonderingen.** Klant/contact, artikel plus originele `bonnr`/`facnr` of serienummer, foutomschrijving en intakefoto's/staat; schriftelijk akkoord vóór werk buiten garantie; leverancier-RMA-nummer en tracking bij verzending. Ter plaatse geen fysieke custody-intake, wel ondertekende werkbon en issue uit bestelwagen/magazijn. Onherstelbaar: vastgelegde toestemming voor Recupel-afvoer of teruggave in huidige staat.\
   **[GAP — akkoord Marc]** Bestaande klant-/artikel-/factuur-/leveranciersvelden, garantie, bestek, opmerkingen en klassement helpen, maar aantoonbare verplichte oorspronkelijke document-/serienummercontrole, foto/staat, getekend akkoord, getypeerde RMA-tracking, werkbonbewijs, bestelwagenuitgifte en toestemming voor afvoer/retour zijn niet vastgesteld in deze tabellen en acties. Vrije tekst vervangt geen formeel bewijs.
6. **[ERP-ADVIES] Levenscyclus en compensaties.** Ontvangen → diagnose → wacht op akkoord of onderdelen/RMA → klaar voor herstelling → in herstelling → klaar voor afhaling → afgehaald → afgesloten; plus onherstelbaar/geannuleerd. Volledige reservatie betekent alleen klaar voor herstelling; echte werkstart zet in herstelling. Annulering geeft reservaties vrij en boekt ongebruikte uitgegeven onderdelen terug; heropening alleen onder supervisor, met reden en zonder een uitgegeven factuur te wijzigen.\
   **[GAP — akkoord Marc]** `O/V/D` is rapportstatus, niet deze lifecycle. De configureerbare bonstempels vormen geen bewezen complete statusgraaf; V12 en bestaand PASOE kunnen volledige reservatie direct als werkstart labelen. Geen bewezen statusafhankelijke annulering voor reservering én uitgifte, goedgekeurde heropening, redenhistoriek, afhaalbewijs of factuurimmutabiliteit over deze acties.
7. **[ERP-ADVIES] Schema-loos minimum en archief.** Als kassa uit blijft bij Lichthuis: geen kassa-writes; beperk eventuele writes tot herstel en herstellingsbon (intake/status/notities, onderdelen via bestaande bon/pakbon, facturatie via stuk 3). Gebruik bestaande notitie-/referentievelden voor RMA en toestemming tijdens coexistentie. Historische tickets, dagafsluitingen, factuurkoppelingen en herstel-/garantiehistoriek blijven leesbaar en exporteerbaar voor Belgische fiscale en garantiebewaring (advies: 7–10 jaar).\
   **[GAP — akkoord Marc]** Gegevens uit een andere kas-/boekhoudbron kunnen nodig zijn voor dagafsluitingen; hun beschikbaarheid, volledigheid en export zijn niet bewezen. Het oude hersteloverzicht bevraagt offertes en heeft geen geschikt historisch contract. Valideer dossierkoppeling, tekst-/tekenlimieten, toegangsrollen en werkelijke bewaartermijnen met Marc/accountant; schema-loze notitievelden geven geen afgedwongen relatie of audittrail.

### 7.2 Open punten voor Marc

1. **[OPEN VRAAG]** Bevestig: blijft Kassa voor **Lichthuis/Nomaled uitgeschakeld**, uitsluitend met een leesarchief, zodat Nomaled Software Factory stuk 6-writes strikt tot `herstel` en `herstellingsbon` kan beperken? Zo niet: welke vestiging, welk profiel, welke ingang en laatste echte verkoop/conversie?
2. **[OPEN VRAAG]** Wordt het losse rapport én de herstellingsbon gebruikt, of slechts één? Geef per ingang een geanonimiseerde recente sleutel/datum, locatie en rol; geef ook aan waar afkeur/RMA werkelijk wordt opgevolgd.
3. **[OPEN VRAAG]** Welke status is de start van echt werk, welke een afhaalsignaal en welke een afgesloten dossier? Wie mag per locatie overgang, retour, vrijgave, annulering en heropening goedkeuren? Mag de huidige automatische overgang worden beperkt of vervangen?
4. **[OPEN VRAAG]** Waar staan garantie-, klanttoestemmings- en RMA-bewijzen? Is tijdens coexistentie een expliciete menselijke dossiercontrole met bestaande referentievelden voldoende? Hoe is klantbezit fysiek gescheiden van eigen stock?
5. **[OPEN VRAAG] Marc + accountant:** welke historische bronnen, peildata en fiscale/garantietermijn gelden per documenttype? Als conversie nog gebruikt wordt: wie reconcilieert ontvangsten, BTW, Recupel en kredietnota, en welk regelsysteem heeft voorrang?

## 8. Testdata nodig op LunaNew 4500 (alleen voorbereidingsspecificatie)

**[OPEN VRAAG]** `getent ahosts lhdc01` gaf exit 2 en geen adressen. Geen DB-verbinding, query, gevalideerde sleutel of live test. Laat Luna Testteam uitsluitend op **LunaNew test 4500**, lees-only `NO-LOCK`, bestaande geïsoleerde fixtures selecteren. Leg peildatum en herkomst (kopie, import of testdata) vast; gegevens op test bewijzen niet zelfstandig productiegebruik. Expliciet geen productieverzoek. Een latere schrijfproef vereist afzonderlijk akkoord en testmoment.

| Fixture | [OPEN VRAAG] selectiecriterium op 4500 | Verwachte controle voor de latere pilot |
| --- | --- | --- |
| F01 — gebruik kassa | Bevestig `syspara.klant`; tel `kas` totaal, met regels, lege headers, met/zonder `facnr`, betaald/onbetaald, laatste 90/365 dagen. Pak hoogste `kasnr` én recentste bekende `kas.datum`; voor conversie laatste gekoppelde `factuur.datum` en minstens één `faclijn.type="K"` met passende `paknr,plijnnr`. | Rapporteer min/max bekende datum plus onbekende datums afzonderlijk; lege of verweesde rijen apart. Gebruiker/vertegenwoordiger is geen bewezen vestiging of kassa. |
| F02 — gebruik los rapport | Tel `herstel` per `stempel` en laatst 90/365 dagen op `datum` en apart `datum-afsluiting`; hoogste `rapnr`, recentste bekende intake/afsluiting en, via geselecteerde SKU en `HER…`, recente `V/A`-log. | Geen printactiviteit afleiden uit een los `D` of een hoog nummer; rapporteer onbekende datums apart. |
| F03 — gebruik herstellingsbon | Selecteer `bon_herstel` op geïndexeerde `datum` of `stempel`, join `bon` op `bonnr` en check type. Tel totaal/per status/locatie en laatste 90/365 dagen op statusdatum en bonintake afzonderlijk; check ook ontbrekende child/parent, hoogste geldige bonnr en eventuele gekoppelde `afkeur.datum`. | `herstel-datum`/`herstel-locatie-datum` zijn planning, geen activiteitsteller. Rapporteer onbekende datums en weesrijen apart; kruischeck recente voorbeelden met Marc. |
| F04 — kassa/voorraad | Gewone en toonzaal-SKU met beide buckets, stock/non-stock, uitverkoop, samengestelde SKU, negatieve/te grote hoeveelheid en dubbele update. | Juiste bucket en logteken; geen dubbele parent/parts-boeking; uitverkoop, afwijzing en compensatie onder concurrerende lock. |
| F05 — afhalen op bon | Gedeeltelijk en volledig afhalen; `te-leveren > gereserv > verkoopaantal`, andere bon met rest, afhaaloverschrijding, BOM en bevestigde reservatie. | Alleen bronbon wijzigt; saldo/reserve per regel en bucket; geen verkeerde headerstatus of onverklaarde BOM-mutatie. |
| F06 — kasconversie | Twee tickets met en één zonder betaling, leeg ticket, één al gekoppeld; BE/niet-BE, Recupel gewijzigd sinds verkoop en één/twee/drie BTW-codes; simuleer tweede verzoek voor dezelfde selectie. | Bronlinks, geldige regels en totalen; geen tweede factuur, voorraadboeking of dubbele Recupel/BTW. Betaal- en dagjournaalcontrole blijft afhankelijk van akkoord en beschikbare bron. |
| F07 — afzonderlijk rapport | `O/V/D`, stockvlag aan/uit, artikel ontbreekt, toonzaal en extern aantal; eerste uitvoer, herdruk, sluit/heropen en annulering. | Check `HER`-logs versus daadwerkelijke overgang; nieuwe preview zonder writes; bewijs dat geen voorraad beweegt voor klantbezit of door puur printen. |
| F08 — herstellingsbon / afkeur | Magazijn/ter plaatse, geen artikelregels, alleen tekst, gedeeltelijke/volledige reservatie, oudere `HERSTELD`, order-/factuurbron en leverancierafkeur. | Onderscheid planning/werkstart, geen statusregressie, correcte `afkeur`-link, bestaande pick-/factuurguard; test zowel bestaande als bevestigde reserveringsroute. |
| F09 — archief en coexistentie | Representatieve historische ticket-factuurlink, los rapport, bon, afkeur, ontbrekende referentie en incompatibele tekens; bestaande sleutel en verwacht statusconflict. | Leesarchief/export niet muterend; onbekend apart tonen; lock → 409, geen partiële commit of automatische retry bij onbekende uitkomst. |
