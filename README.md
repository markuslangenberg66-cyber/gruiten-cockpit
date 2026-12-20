# Gruitener Cockpit

Persönliches Pendlerdashboard für Haan-Gruiten und Düsseldorf. Es gibt keine Jahresdatei, die im Dezember ausgetauscht werden muss.

## Start unter Windows

Die Desktop-Verknüpfung oder `Start Gruitener Cockpit.bat` öffnet [das lokale Cockpit](http://localhost:3000/). Die Startdatei erkennt einen laufenden Server über sein Manifest. Ist Port 3000 durch ein anderes Programm belegt, bleibt dieses Programm geöffnet. Das Serverfenster kann zum Beenden des Cockpits geschlossen werden.

Die aktuelle Installation wurde mit Node.js 24.13 und npm 11 getestet. Bei einer frischen Installation im Projektordner zunächst `npm ci` ausführen. Die Startbefehle nutzen den System-Zertifikatsspeicher von Node.js. Die Schrift Inter wird lokal mitgeliefert.

Die vorhandene Datei `.env.local` bleibt privat. Folgende Einstellungen liest nur der Server.

| Variable | Verwendung |
| --- | --- |
| `TOMTOM_API_KEY` | Fahrzeit, Ausweichroute und Streckenabgleich |
| `TANKERKOENIG_API_KEY` | Spritpreise der Shell-Tankstelle |
| `VRR_TRIP_URL` | Optionaler vollständiger VRR-Endpunkt für `XML_TRIP_REQUEST2`. Lokal wird standardmäßig der VRR OpenService verwendet. |

Ohne Schlüssel bleiben die jeweils anderen Widgets nutzbar. Änderungen an der Konfiguration erfordern einen Neustart des Servers. Der bisherige Entwicklungsstart erlaubt Zugriffe aus dem lokalen Netz. Wegen der persönlichen Pendelstrecke sollte er nur in einem vertrauten Netz laufen. Für ein öffentliches Angebot verweist der [VRR auf den registrierten Produktivzugang](https://www.opendata-oepnv.de/ht/de/api).

## Was beim Jahreswechsel passiert

- Maßgeblich ist `Europe/Berlin`. Um 14 Uhr beginnt die Rückfahrt, um 0 Uhr die Hinfahrt. Nach dem Aufwecken werden Datum, Uhrzeit und Daten neu geprüft.
- Abfuhrtermine sind Kalendertage. Das Fenster umfasst heute bis einschließlich heute plus 14 Tage. Die App prüft die Straße im MyMüll-Verzeichnis täglich. Fehlt das Verzeichnis, erscheint ein Hinweis zum letzten bekannten Bezirk. Widersprüchliche Einträge werden nicht automatisch ausgewählt.
- Der Kalender meldet fehlende Daten für das Folgejahr und verweist auf den [Abfallkalender der Stadt Haan](https://www.haan.de/Abfall-und-Umweltkalender/). Termine werden nicht aus Vorjahreswerten fortgeschrieben.
- Die [NRW-Feiertage](https://recht.nrw.de/lrgv/gesetz/01012000-bekanntmachung-der-neufassung-des-gesetzes-ueber-die-sonn-und-feiertage/) werden aus dem jeweiligen Jahr berechnet. Bei zwei Anlässen am selben Tag bleiben beide sichtbar.
- Fahrtzeiten werden mit UTC-Zeitpunkten berechnet und als deutsche Ortszeit angezeigt. Die Verkehrsauskunft berücksichtigt S8, S28, Umstiege und Ersatzverkehr. Historische JSON-Beispiele im Projektstamm sind keine Datenquelle.
- Die Wetterkarte verwendet [Open-Meteo und CAMS ENSEMBLE](https://open-meteo.com/en/docs/air-quality-api). Pollenwerte sind Modellprognosen für Haan. Ausbleibende Meldungen oder Prognosen werden nicht als Entwarnung interpretiert.

## Betrieb und Prüfung

Auf Vercel laufen die API-Funktionen laut `vercel.json` in Frankfurt (`fra1`). Bei einem Standortwechsel die VRR-Verbindungen in beiden Richtungen und die Abdeckung der Streckenmeldungen auf der Produktionsadresse prüfen.

Die Datenquellen stehen in `src/app/api`, ihre Auswertung in `src/lib/server`. Das Cockpit prüft das Antwortformat jedes Widgets. Anbieteranfragen sind zeitlich begrenzt. Nach einem Verbindungsfehler folgt nach einer Minute ein weiterer Versuch. Ein manueller Neuversuch ist direkt im Widget möglich.

Im sichtbaren Tab aktualisieren sich Bahn und Streckenmeldungen alle 5 Minuten, die Autofahrt alle 10 Minuten, Spritpreise und Nachrichten alle 15 Minuten, Wetter alle 30 Minuten und Abfuhrtermine stündlich. Tages- und Richtungswechsel laden betroffene Daten sofort neu. Aktivierte Browsermeldungen warnen ab 20 Minuten Stau, bei Zugausfall oder mehr als 10 Minuten Verspätung. Sie setzen ein geöffnetes Cockpit voraus. Browser können Hintergrundtabs anhalten.

| Befehl | Ergebnis |
| --- | --- |
| `npm test` | Lokale Tests u. a. für 100 Jahreswechsel, Schaltjahre, Zeitumstellungen, API-Ausfälle und Bezirksänderungen |
| `npm run check` | ESLint, TypeScript, Tests und Produktionsbuild |
| `npm run test:e2e` | Nach dem Build die Oberfläche mit simulierten Antworten in Chrome auf Port 4188 prüfen. Unter Windows kann `PLAYWRIGHT_CHANNEL=msedge` verwendet werden. |
| `npm run check:live` | Einmalig alle sieben Schnittstellen mit echten Anfragen und den lokalen Schlüsseln prüfen. Das verbraucht gegebenenfalls API-Kontingent. |
| `npm start` | Den zuletzt erstellten Produktionsbuild starten |

Die automatisierten Tests benötigen keine API-Schlüssel. Der separate Live-Test prüft den aktuellen Stand. Verfügbarkeit, Datenbestand und Format externer Angebote können sich ändern. Bei einem dauerhaften Ausfall helfen die Zuordnung zum Dienst und die Hinweise im jeweiligen Widget.
