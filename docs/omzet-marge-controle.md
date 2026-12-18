# Omzet en marge — offline en MarcTest-controle

De rapportpagina gebruikt `/web/rapportage/omzet-marge` in `MarcSmets68/luna_backend`.

## Lokale fixture

Start `node docs/omzet-marge-fixture.mjs` en in een andere shell `API_BASE_URL=http://127.0.0.1:8089/web npm run dev`. Stel op de frontend-origin de testcookie `luna.auth.token=v1:test:fixture` in (alleen voor de fixture). Open `/rapportage/omzet-marge` en kies een periode. Klantnummer `999` levert een blokkerende waarschuwing. De fixture gebruikt geen echte backend of accounts.

## Alleen op LH-BART, na toestemming voor het herstartslot

1. Controleer dat MarcTest op LunaNew test **4500** staat en zet `LUNA_READ_ONLY=true` plus alle `*_WRITES_ENABLED=false` in zijn startupomgeving. Compileer de backendbranch met `scripts/compile.ps1` (geen CI-dispatch: die herstart MarcTest). Bewaar de bestaande build, start MarcTest met de branchbuild en controleer `GET http://127.0.0.1:8080/web/test` op `databaseConnected:true`. De bestaande `Luna.Web.RapportageHandler: /rapportage`-mapping volstaat; voeg geen nieuwe regel toe.
2. Maak lokaal een nieuwe bewijsmap. Draai de onafhankelijke V12-selectie (alleen NO-LOCK) op LH-BART vanuit PowerShell; kies bijvoorbeeld 1–7 december 2026. Gebruik het schema uit LunaNew, geen imports of DB-wijzigingen. Een lege periode telt niet als bewijs.

   ```powershell
   & "$env:DLC\bin\_progres.exe" -b -p '<backendbranch>\scripts\pilots\52-5-omzet-marge-v12.p' -db LunaNew -H lhdc01 -S 4500 -N TCP -U ABNA -cpinternal UTF-8 -cpstream UTF-8 -param '2026-12-01|2026-12-07|C:\Users\Marc\omzet-marge-proof\v12.json'
   ```

3. Start de frontendbranch via `npx next dev --webpack -p 3025` met `API_BASE_URL=http://127.0.0.1:8080/web` en zonder productie-backend. Gebruik een **al geldig, geautoriseerd MarcTest-testtoken** via de procesomgeving `LUNA_TEST_TOKEN`. Maak voor deze controle geen nieuwe sessie aan: login/logout wijzigen de tokentabel. Druk het token niet af; verwijder het uit de procesomgeving na afloop.
4. Vergelijk de rijaantallen en exacte totalen van de HTTP-respons en browser met V12 en leg de screenshot vast:

   ```powershell
   node docs/omzet-marge-screenshot.mjs 'C:\Program Files\Google\Chrome\Application\chrome.exe' http://127.0.0.1:3025 'C:\Users\Marc\omzet-marge-proof\v12.json' 'C:\Users\Marc\omzet-marge-proof\omzet-marge.png'
   ```

Een blokkerende waarschuwing, lege periode of afwijkende totalen is geen geslaagde livecontrole. Noteer de werkelijke uitkomst en laat writes uitgeschakeld.
