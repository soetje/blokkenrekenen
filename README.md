# BlokkenRekenen

BlokkenRekenen is een Nederlandstalig rekenspel voor kinderen. Je speelt het in de browser.

- **Live website:** https://soetje.github.io/blokkenrekenen/

## Spelstanden

- **Splitsen** — maak getallen met blokken van 10, reken met twee bakjes, zoek kaartjes die samen een getal maken en zoek een ontbrekend deel. Bij de bakjes verschijnen willekeurig opdrachten over samenvoegen, twee gelijke groepjes of eerlijk verdelen.
- **Onthouden** — herken hoeveelheden op één, twee of drie dobbelstenen, afhankelijk van het niveau en zonder tijdsdruk
- **Patronen** — maak een rij vormen af
- **Zoek de schat** — bedenk een route om obstakels naar een schat
- **Winkeltje** — betaal een voorwerp precies met munten en een briefje
- **Vul aan** — vul het ontbrekende getal in
- **Plus & Min** — met plaatjes en hulpmiddelen bij niveau 1
- **Keer** — met plaatjes bij niveau 1
- **Delen** — oefen deelsommen, met een verdeelhulp bij niveau 1
- **Blokken Bouwen** — oefen met blokken en getallen

Kies één niveau voor alle spellen: ⭐ tot 20, ⭐⭐ tot 50 of ⭐⭐⭐ tot 100. Dit is geen leeftijds- of beheersingsmeting; sommige spellen gebruiken kleinere aantallen of passen een andere moeilijkheid aan. Na een goed antwoord bepaalt de speler zelf wanneer de volgende som verschijnt. Er is geen puntentelling. Eerder opgeslagen punten blijven op het apparaat bewaard, maar worden niet getoond of bijgewerkt. Geluid en voorlezen zijn optioneel.

Voorlezen gebruikt een Nederlandse stem van het apparaat of de browser, bij voorkeur Nederlands uit Nederland. Als er geen Nederlandse stem beschikbaar is, verschijnt een melding; installeer dan een Nederlandse stem op het apparaat en probeer opnieuw. De beschikbaarheid en eventuele internetbehoefte hangen af van de gekozen stem en browser.

Voor de volledige werking van alle spelstanden, opdrachten en controles, zie [SPELUITLEG.md](./SPELUITLEG.md).

## Lokaal starten

Er is geen buildstap of pakketinstallatie nodig. Serveer de projectmap via een lokale webserver, bijvoorbeeld met Python:

```powershell
py -m http.server 8000
```

Open daarna http://localhost:8000 in je browser. Een lokale webserver is nodig om de service worker en de offline ondersteuning te testen.

## Offline spelen

De service worker bewaart de websitebestanden voor gebruik wanneer je tijdelijk offline bent. Een internetverbinding is nodig voor de eerste keer laden en voor lettertypen die extern worden opgehaald.

## Projectbestanden

- `WERKBLADEN_VOORBEELDEN.md` — opdrachtkaarten en werkjes bij spellen, geschikt om aan te passen voor 5-8 jaar
- `REQUIREMENTS.md` — didactische uitgangspunten en beoordelingscriteria voor spelkeuzes
- `index.html` — pagina en interface
- `style.css` — opmaak en responsive ontwerp
- `app.js` — spelregels, bediening en voortgang
- `sw.js` — offline cache en bijwerken van webbestanden
