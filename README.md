# Morgen

Tagesüberblick fürs iPhone: Schicht, Wetter, Training, Mails, die etwas brauchen, heutige Termine und Nachrichten.
Web-App auf GitHub Pages, die Daten kommen von einem Google Apps Script.

## Einrichten

1. **Apps Script anlegen**: [script.google.com](https://script.google.com) → Neues Projekt „Morgen“.
   `apps-script/Code.gs` einfügen. Unter Projekteinstellungen „appsscript.json im Editor anzeigen“ aktivieren und `apps-script/appsscript.json` einfügen.
2. **Schlüssel und Kalender**: Im Editor `appSchluesselErzeugen` ausführen (Berechtigungen bestätigen). Der Schlüssel steht danach im Protokoll.
   `kalenderAuflisten` ausführen und die IDs der Kalender ablesen.
3. **Skripteigenschaften** (Projekteinstellungen → Skripteigenschaften):
   - `DRK_KALENDER` – ID des Dienstkalenders
   - `SPORT_KALENDER` – ID des Sportkalenders
   - `ALESSIA_KALENDER` – ID oder Name (Standard: „Alessia“)
   - `TRI_SHEET_ID` – ID der Triathlon-Tabelle (Tabs „Plan“ und „Trainings“)
   - optional `GEA_FEED` – eigene RSS-Adresse für Regionalnachrichten
   `testMorgen` ausführen und im Protokoll prüfen, ob alles ankommt.
4. **Bereitstellen**: Bereitstellen → Neue Bereitstellung → Web-App, „Ausführen als: Ich“, „Zugriff: Jeder“. Die `/exec`-Adresse kopieren.
5. **GitHub Pages**: Repo → Settings → Pages → Branch `main`, Ordner `/ (root)`.
6. **iPhone**: Seite in Safari öffnen, Adresse und Schlüssel eintragen, Teilen → „Zum Home-Bildschirm“.

Nach Änderungen an `Code.gs`: Bereitstellung verwalten → Bearbeiten → Neue Version.
