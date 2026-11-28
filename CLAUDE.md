# Morgen – Hinweise für Claude

Morgen-Übersicht als Web-App (GitHub Pages) mit Google-Apps-Script-Backend, aufgebaut wie die Triathlon-App.

## Aufbau
- `index.html` (Styles, Farb-Tokens hell/dunkel), `app.js` (Darstellung), `sw.js` (Offline), `manifest.webmanifest`, `icons/`.
- `apps-script/Code.gs` + `appsscript.json`: eine Aktion `morgen`, liefert `{stand, datum, fehler, schicht, wetter, training, mails, termine, nachrichten}`. Jeder Teil hat einen eigenen try; Fehler landen in `fehler.<teil>`, der Rest wird trotzdem angezeigt.
- Kalender-IDs, Sheet-ID und App-Schlüssel stehen nur in den Skripteigenschaften.

## Regeln
- **Bei jeder Änderung an index.html, app.js oder sw.js die Version erhöhen**: `CACHE` in `sw.js` und `<meta name="app-version">` in `index.html` auf denselben Wert (`mo-vN`).
- Keine Geheimnisse ins Repo (es ist öffentlich): App-Schlüssel und IDs liegen nur in den Skripteigenschaften des Apps Script.
- Keine privaten Termindetails, Namen aus Mails o. Ä. ins Repo schreiben, nur allgemeine Regeln.
- Mails werden mit festen Regeln sortiert (`MAIL` in Code.gs), kein KI-Dienst, kein API-Schlüssel.
- Nach Änderungen an `Code.gs` muss die Web-App in Apps Script neu bereitgestellt werden (Bereitstellung verwalten → Neue Version).

## Design-Entscheidungen
- Grauer Grund, weiße Karten (Radius 20), Farbe sparsam.
- Schicht: immer einheitlich Schiefer (#2B3440), keine Kalenderfarben, damit nichts mit den Sportfarben kollidiert. Kein „nächster Dienst“. Wache aus der Ziffer nach dem Kürzel: 1 Reutlingen, 2 Bad Urach, 3 Münsingen, 4 Engstingen.
- Training: Karte in der Sportfarbe der Triathlon-App (Laufen grün, Rad orange, Schwimmen blau, Kraft lila, Stabi rosa).
- Termine: nur heute, nur noch nicht vorbei, Farbbalken in der Termin-/Kalenderfarbe. Sport- und DRK-Kalender werden hier nicht gezeigt (stehen oben).
- Nachrichten: „Reutlingen & Region“ (GEA) und „Deutschland & Welt“ (tagesschau, ZEIT).
- Wetter: Regen als Uhrzeit („Regen 15–18 Uhr“, „bleibt trocken“) aus den Stundenwerten von Open-Meteo.
- Trainingskarte führt zur Triathlon-App (`#heute`).
- Leere Abschnitte (keine Mails, keine Termine) nur als kleine Zeile, keine ganze Karte.
- Aktualisieren: Pfeil oben rechts oder nach unten ziehen.
- Kein TMS.
