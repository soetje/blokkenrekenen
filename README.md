# BlokkenRekenen

BlokkenRekenen is een Nederlandstalig rekenspel voor kinderen. Speel het in de browser, installeer de website als webapp of gebruik de Android-app.

- **Live website:** https://soetje.github.io/blokkenrekenen/
- **Android-download:** https://github.com/soetje/blokkenrekenen/releases/latest

## Spelstanden

- **Plus & Min**
- **Keer**
- **Delen**
- **Tafels**
- **Maak** — vul het ontbrekende getal in
- **Blokken Bouwen** — oefen met blokken en getallen

Het spel heeft meerdere niveaus, geluid en voorlezen. Verdiende sterren en trofeeën worden in de browser op het apparaat bewaard. Met de verversknop kun je de puntentelling wissen.

## Lokaal starten

Er is geen buildstap of pakketinstallatie nodig. Serveer de projectmap via een lokale webserver, bijvoorbeeld met Python:

```powershell
py -m http.server 8000
```

Open daarna http://localhost:8000 in je browser. Een lokale webserver is nodig om de service worker en de offline ondersteuning te testen.

## Installeren als webapp

Open de live website in een ondersteunde browser en gebruik de optie **Installeer app** of **Voeg toe aan beginscherm**. De service worker bewaart de webapp-bestanden voor gebruik wanneer je tijdelijk offline bent. Een internetverbinding is nodig voor de eerste keer laden en voor lettertypen die extern worden opgehaald.

## Android-app

De Android-app is een kleine WebView-wrapper die de live website opent. De wrapper zelf vereist internet; wijzigingen aan de website worden zichtbaar wanneer de app opnieuw wordt geopend. De Android-app is dus niet hetzelfde als een offline kopie van het spel.

De website vraagt om code `684` voordat de APK-download start. Dit is alleen een eenvoudige gebruikersprompt: de APK staat op een openbare GitHub Release en kan ook rechtstreeks worden gedownload.

### APK bouwen

De GitHub Actions-workflow bouwt de APK. Je kunt:

- De workflow **Android APK** handmatig starten via **Actions → Android APK → Run workflow**. Dit levert een workflow-artifact op, maar maakt geen release.
- Een tag met de naam `android-v*` pushen, bijvoorbeeld `android-v1.0.1`. De workflow bouwt dan de APK en publiceert die als GitHub Release.

De CI-build gebruikt Java 17 en Gradle 8.11.1. APK's zijn debug-ondertekend. Bij installatie van een opnieuw gebouwde wrapper kan het nodig zijn een eerder geïnstalleerde versie eerst te verwijderen.

Meer Android-specifieke informatie staat in [`android/README.md`](android/README.md).

## Projectbestanden

- `index.html` — pagina en interface
- `style.css` — opmaak en responsive ontwerp
- `app.js` — spelregels, bediening en voortgang
- `manifest.json` — instellingen voor installatie als webapp
- `sw.js` — offline cache en bijwerken van webbestanden
- `android/` — Android WebView-project
- `.github/workflows/android-apk.yml` — APK bouwen en publiceren
