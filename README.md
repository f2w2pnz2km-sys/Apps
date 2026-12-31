# Apps

## SnapKcal – Kalorien-Tracker (`kalorien/`)

Ernährungstagebuch als PWA: Foto machen, kurz beschreiben, KI schätzt kcal und Makros, du prüfst und speicherst.
Alle Daten bleiben lokal auf dem Handy (IndexedDB).

- Live: https://f2w2pnz2km-sys.github.io/Apps/kalorien/ (großes A!)
- Lokal starten: `cd kalorien && npm install && npm run dev`

| Bereich | Inhalt |
|---|---|
| Heute | Ring mit gegessenen kcal und Kalorienbereich (Standard 2.800–3.200, ohne „drüber/drunter“), Makro-Balken, bis zu 2 Vorschläge passend zur Uhrzeit, Mahlzeiten, Wasser, klein am Ring die Zeit seit der letzten Mahlzeit, am Wiege-Tag eine Karte zum Eintragen. Höchstens ein Hinweis gleichzeitig. Links/rechts wischen = Tag wechseln, Tipp aufs Datum = Kalender, ⋯ = Tag vollständig / Notiz / kopieren |
| Erfassen | Vorschläge („Passt gerade“, Vorlagen), Foto-Scan im Vollbild, Barcode mit Live-Kamera, Suche (verzeiht Tippfehler), **Claude fragen mit Bild** / **ohne Infos** / **Claude Infos einfügen** (kopierten Code direkt übernehmen), Mahlzeit-Korb mit „Eintragen“ (direkt) oder „Prüfen“. Unbekannter Barcode → selbst anlegen und merken |
| Trinken → Alkohol | Alle alkoholischen Getränke mit Vol-%, pur oder selbst gemischt (bis 5 Zutaten): Anteil je Zutat per Schieberegler, Glasgröße, Anzahl, kcal und reiner Alkohol live. Vol-% änderbar, letzte Mischung bleibt gemerkt, Eingabe auch über Claude (`mischen.ts`, `screens/AlkoholBlatt.tsx`) |
| Verlauf | Woche / Monat / 3 Monate, Vergleich zum Zeitraum davor, Gewichtstrend, Nährstoff-Bericht (was fehlt, was ist zu viel), Essmuster, Tage „vollständig“ markieren, Tagesnotiz |
| Ziele | Profil → Grundumsatz (Mifflin-St Jeor) × Aktivität ± Ziel, Zielgewicht mit Datum (geht ab einer Wiegung), Wiege-Erinnerung (Heute + Kalender-Datei), Kalorienbereich, Wochen-Budget, Makros, Wasser, BMI, Gewichtsverlauf, Wiegungen ändern/löschen |
| Mehr | Gruppierte Liste wie die iPhone-Einstellungen mit Suche: Darstellung (Hell/Dunkel, Akzentfarbe, Schrift, Animationen, Startseite, Karten auf „Heute“, Wochenstart), Erfassen & Scan, Claude (Dauer-Hinweise, Vorschau, eigene API), Trinken (Gläser), Erinnerungen, gelernte/eigene Lebensmittel, Vorlagen, Daten & Sicherung, Hilfe |
| Nährstoffe | Karte mit kcal/Makros antippen → Makros + 18 Mikronährstoffe mit Tagesziel (DGE) und „woher kam's“ |
| Extras | Serie (abschaltbar), „Wie am Vortag“, Vorlagen, Mahlzeit/Tag kopieren, echter Verbrauch aus Gewicht + Essen, Profil per Link |

**Gesten** (alle auch als Knopf): Einträge nach links wischen = löschen, nach rechts = heute nochmal essen, lange drücken = Menü.
Blätter nach unten wegziehen. Zurück geht einen Schritt zurück (Blatt → Unterseite → voriger Screen). Alles Löschen ist rückgängig
machbar – außer „Alle Daten löschen“.

**Nichts geht verloren:** Die angefangene Mahlzeit (Korb, Text, Fotos) wird laufend gesichert und nach Neustart, App-Wechsel
oder Update wiederhergestellt. Updates laden nur sofort, wenn gerade nichts offen ist – sonst erscheint „Neue Version · Jetzt laden“.
Offline geht alles außer Online-Suche, Barcode-Abfrage neuer Produkte, Modell-Download und Claude.

### So erkennt die App Essen (kostenlos, alles auf dem Handy)

| Weg | Wie | Genauigkeit | Kosten |
|---|---|---|---|
| **Text** | „2 Brötchen mit Käse, große Cola“ → Lebensmittel, Mengen, Größen werden erkannt und mit der eingebauten Nährwert-Datenbank (~190 Lebensmittel, Richtwerte pro 100 g) gerechnet | gut, wenn Menge angegeben | 0 € |
| **Foto** | MobileCLIP-Bildmodell läuft im Browser in einem Web Worker (einmalig ~100 MB laden), sucht mehrere Lebensmittel im Bild (Ausschnitte + Farb-Regionen) und schätzt die Menge aus der Fläche. Das „Leuchten“ zeigt, wo ein Treffer am ehesten liegt (überlappendes Raster, kein genauer Rahmen) | Menge nur grob geschätzt (ein Foto hat keine Tiefe) | 0 € |
| **Barcode** | Live-Kamera (oder Foto/Nummer) → Open Food Facts; gefundene Produkte werden lokal gemerkt | sehr gut (Herstellerangaben) | 0 € |
| **Gelernt** | Jeder gespeicherte Eintrag wird gemerkt, Korrekturen gelten beim nächsten Mal | so gut wie deine Korrektur | 0 € |
| **Claude mit Bild** | Bis zu 4 Fotos + Infos + Anweisung per Teilen-Menü an die Claude-App, Antwort zurück einfügen | am genauesten | im Abo enthalten |
| **Claude ohne Infos** | Kopiert nur die Anweisung und öffnet Claude – Essen, Erklärung und Bilder gibst du dort ein | am genauesten | im Abo enthalten |
| API (optional) | eigener Cloudflare Worker mit API-Schlüssel (nur für „mit Bild“) | sehr gut | pro Anfrage |

Claude antwortet mit einem Codeblock (`name`, `lebensmittel[]` mit Menge, kcal, Makros, Mikros, `sicherheit`, `rueckfrage`); die Summen rechnet
die App selbst. Das alte Format (eine Mahlzeit mit Summen) bleibt lesbar. Bei mehreren Codeblöcken zählt der letzte gültige.

Code: `kalorien/src/erkennung/` (`lebensmittel.ts` Datenbank, `text.ts` Text-Erkenner, `foto.ts` Download/Modell, `fotoKern.ts` Erkennung + Leuchten,
`fotoWorker.ts`/`scan.ts` Web Worker mit Rückfall, `barcode.ts`), `claudeApp.ts` (Vorlagen + Antwort lesen), `entwurf.ts` (angefangene Mahlzeit).

Bereich und Tagesziel rechnet nur `tagesziel.ts`; `fasten.ts`, `prognose.ts` und `naehrstoffBericht.ts` sind reine Rechenmodule mit Unit-Tests.

### Tests

```bash
cd kalorien
npm test                      # Vitest: Summen, Migration, Sicherung, Claude-Antworten
npm run build && npm run e2e  # Playwright: Gesten, Zurück, Einstellungen, Offline, ganzer Tag, 390×844 / 375×667, hell/dunkel
node tests/e2e/leistung.mjs   # 5.000 Einträge
FOTO=essen.jpg node tests/e2e/scan.mjs   # echter Foto-Scan (lädt das Modell, ~100 MB)
```

Offene Punkte für die nächste Session: [`docs/offen.md`](docs/offen.md).

## Optional: KI-Proxy (`kalorien-proxy/`, kostenpflichtig)

Kleiner Cloudflare Worker, der den Anthropic-API-Schlüssel geheim hält. Der Schlüssel kommt **nie** ins Repo.

```bash
cd kalorien-proxy
npm install
npx wrangler login
npx wrangler secret put ANTHROPIC_API_KEY   # Schlüssel aus console.anthropic.com
npx wrangler secret put APP_TOKEN           # frei gewähltes Passwort für die App
npx wrangler deploy
```

Danach in der App unter **Mehr → Claude → Eigene API** die Worker-URL und das App-Token eintragen. Die API gilt nur für
„Claude fragen mit Bild“ (bis zu 4 Fotos + Dauer-Hinweise), „ohne Infos“ geht immer über die Claude-App.

Optional Tageslimit (Kostenbremse): KV-Namespace anlegen (`npx wrangler kv namespace create LIMIT`) und in `wrangler.toml` einkommentieren. `TAGESLIMIT` dort anpassen.

## GitHub Pages einmalig aktivieren

Repo → Settings → Pages → Source: **GitHub Actions**. Danach baut jeder Push auf `main` die Seite neu.
