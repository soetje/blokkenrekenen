# BlokkenRekenen

BlokkenRekenen is een Nederlandstalig rekenspel voor kinderen. Je speelt het in de browser.

- **Live website:** https://soetje.github.io/blokkenrekenen/

## Spelstanden

- **Blokken van 10** — bouw getallen met tientallen en losse blokjes
- **Maak een getal** — zoek kaartjes die samen een doelgetal maken
- **Ontbrekend deel** — vul een bekend deel aan tot het totaal
- **Onthouden** — herken hoeveelheden op één, twee of drie dobbelstenen, afhankelijk van het niveau en zonder tijdsdruk
- **Patronen** — maak een rij vormen af
- **Zoek de schat** — bedenk een route om obstakels naar een schat
- **Winkeltje** — betaal een voorwerp precies met munten en een briefje
- **Vul aan** — vul het ontbrekende getal in bij plus-, min-, keer- en deelsommen
- **Plus & Min** — met plaatjes en hulpmiddelen bij niveau 1
- **Keer** — met plaatjes bij niveau 1
- **Delen** — oefen deelsommen, met een verdeelhulp bij niveau 1

Kies één niveau voor alle spellen: ⭐ tot 20, ⭐⭐ tot 50 of ⭐⭐⭐ tot 100. Dit is geen leeftijds- of beheersingsmeting; sommige spellen gebruiken kleinere aantallen of passen een andere moeilijkheid aan. Na een goed antwoord bepaalt de speler meestal zelf wanneer de volgende opdracht verschijnt; bij Maak een getal volgt na drie gevonden paren automatisch een nieuwe puzzel. Er is geen puntentelling. Eerder opgeslagen punten blijven op het apparaat bewaard, maar worden niet getoond of bijgewerkt. Geluid en voorlezen zijn optioneel.

Voorlezen gebruikt een Nederlandse stem van het apparaat of de browser, bij voorkeur Nederlands uit Nederland. Als er geen Nederlandse stem beschikbaar is, verschijnt een melding; installeer dan een Nederlandse stem op het apparaat en probeer opnieuw. De beschikbaarheid en eventuele internetbehoefte hangen af van de gekozen stem en browser.

Voor de volledige werking van alle spelstanden, opdrachten en controles, zie [SPELUITLEG.md](./SPELUITLEG.md).

## Werkbladen

Open **Werkbladen downloaden**, kies een niveau en download de PDF. Deze keuze staat los van het niveau van het digitale spel. De PDF bevat zwart-witte A4-werkbladen met een naamveld en een uitgewerkt voorbeeld. De opgaven worden op het apparaat gemaakt en wisselen per download; het apparaat onthoudt per niveau een getal om opeenvolgende downloads te laten verschillen.

Winkeltje heeft twee bladen: geld tekenen en geld afstrepen. Delen ontbreekt op niveau 1; het werkblad Blokken Bouwen staat alleen op niveau 1. Getallenbouwer is alleen een werkblad en staat op alle niveaus. Op het patronenblad geven uitgelijnde stippellijnen ruimte voor de ontbrekende vormen.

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
- `werkbladen.js` — opgaven en PDF-opmaak voor de werkbladen
- `vendor/jspdf.umd.min.js` — jsPDF 4.2.1, met licentie in `vendor/jspdf-LICENSE.txt`
- `sw.js` — offline cache en bijwerken van webbestanden
