# CC, factuurgegevens en direct betalen

## Installatie
1. Stop Supply Panel en maak een back-up van de SQLite-database (inclusief eventuele WAL/SHM-bestanden) en .env.
2. Update in WordPress eerst de plugin **Bendemen Supply Panel SSO** naar 1.2.0 met de inhoud van `wordpress-plugin/bendemen-supply-sso/`. Werk ook **Bendemen Supply Bridge** bij naar 1.0.1 met `wordpress-plugin/Bendemen-Supply-Bridge/`. Behoud de bestaande geheime sleutels en plugininstellingen. Invoice Bridge blijft vereist.
3. Trek main op de Supply Panel-server binnen, voer `npm install` en `npm test` uit en start het panel opnieuw. Bestaande orders krijgen automatisch lege CC en geen factuuroverride. De runtime gebruikt SQLite.
4. Controleer `PANEL_PUBLIC_URL` en `WC_SSO_URL` (beide HTTPS), de bestaande `SESSION_SECRET` (minimaal 32 tekens), en `WC_SSO_SECRET` (identiek aan de WordPress SSO-secret). Behoud de bestaande SMTP-, Supply Bridge- en Invoice Bridge-variabelen. Zorg dat HTTPS correct door WordPress wordt herkend en dat de SSO-REST-routes en order-pay pagina niet gecachet worden.

## Gebruik
- Beheer > Orderoverzicht > Supply order aanmaken: voeg optioneel maximaal 20 CC-adressen toe; scheid ze met komma, puntkomma of newline.
- Bij een bestaande bestelling: open het bewerkscherm (productkoppeling) en gebruik de nieuwe CC- en factuurgegevenspanelen. Factuurgegevens wijzigen alleen de specifieke bestelling, niet het klantaccount. Een gekoppelde bestelling wordt direct bijgewerkt via de Supply Bridge; daarna wordt de bestaande Invoice Bridge aangeroepen om de PDF te vernieuwen.
- CC gaat mee in de SMTP-envelope en op de CC-header van de drie bestellingsmailtypes, inclusief factuur en retries. De actuele CC-lijst wordt bij iedere verzendpoging opgehaald. Bij gedeeltelijke SMTP-weigering wordt de hele mail opnieuw geprobeerd, dus eerder geaccepteerde adressen kunnen een duplicaat krijgen. Beveiligingscodes gaan nooit naar CC.
- Bij CC of een afwijkende hoofdontvanger leidt Bekijk bestelling naar het normale beveiligde besteloverzicht; er wordt geen account-loginlink gedeeld. Betaal direct gebruikt een vijf dagen geldige, getekende link uitsluitend voor één order; WordPress maakt geen accountlogin aan en geeft een ordergebonden betaalcookie van 30 minuten. Na verlopen kan de klant de link opnieuw openen zolang de e-maillink geldig is. Na vijf dagen is een nieuwe mail nodig.
- Direct betalen verschijnt niet bij gesloten orders, testmails of ontbrekende SSO-configuratie. De actuele WooCommerce-orderstatus en eigenaar worden voor iedere doorverwijzing gecontroleerd. De bestaande ingelogde SSO-route blijft ongewijzigd.

## Acceptatietest na installatie
Maak een kleine testbestelling voor een testklant aan, met twee eigen testadressen in CC. Controleer dat beide CC-adressen de PDF ontvangen en Mail logs de geadresseerden weergeeft. Wijzig daarna de factuurgegevens; controleer WooCommerce en de nieuwe PDF, en verstuur opnieuw. Open de directe betaallink in een privévenster zonder klantlogin en controleer dat uitsluitend de betaalpagina toegankelijk is. Een betaalprovider kan eigen verplichte velden of authenticatie vereisen. Controleer ook een gewijzigde/verlopen token en een order die al betaald is. Test met de daadwerkelijk geïnstalleerde WooCommerce-versie en betaalprovider voordat je de functie voor klanten gebruikt.
