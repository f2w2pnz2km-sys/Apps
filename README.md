# Apps

## SnapKcal – Kalorien-Tracker (`kalorien/`)

Ernährungstagebuch als PWA: Foto machen, kurz beschreiben, KI schätzt kcal und Makros, du prüfst und speicherst.
Alle Daten bleiben lokal auf dem Handy (IndexedDB).

- Live: https://f2w2pnz2km-sys.github.io/Apps/kalorien/ (großes A!)
- Lokal starten: `cd kalorien && npm install && npm run dev`

| Bereich | Inhalt |
|---|---|
| Heute | Hinweis-Satz, Ring mit übrigen kcal, Makro-Balken, Wasser, Mahlzeiten mit eigenem + |
| Verlauf | 7 / 30 Tage: Balken mit Ziel-Linie, Ø kcal/Eiweiß, Bilanz, Nährstoff-Verteilung, alle Tage |
| Ziele | Profil → Grundumsatz (Mifflin-St Jeor) × Aktivität ± Ziel, Makros, Wasser, BMI, Gewichtsverlauf |
| Mehr | Hell/Dunkel, Kalender-Erinnerungen (.ics), Foto-Modell, gelernte Lebensmittel, Sicherung (JSON), CSV, eigene API |
| Nährstoffe | Karte mit kcal/Makros antippen → Makros + 18 Mikronährstoffe (Ballaststoffe, Zucker, Salz, Mineralstoffe, Vitamine) mit Tagesziel (DGE, nach Geschlecht) und „woher kam's“ |
| Extras | Serie (Tage in Folge), „Wie am Vortag“, „Heute nochmal essen“, größte Kalorienquellen, echter Verbrauch aus Gewicht + Essen, Profil per Link (unter Ziele → „Link kopieren“) |

### So erkennt die App Essen (kostenlos, alles auf dem Handy)

| Weg | Wie | Genauigkeit | Kosten |
|---|---|---|---|
| **Text** | „2 Brötchen mit Käse, große Cola“ → Lebensmittel, Mengen, Größen werden erkannt und mit der eingebauten Nährwert-Datenbank (~190 Lebensmittel, Richtwerte pro 100 g) gerechnet | gut, wenn Menge angegeben | 0 € |
| **Foto** | MobileCLIP-Bildmodell läuft im Browser (einmalig ~100 MB laden), sucht mehrere Lebensmittel im Bild (Ausschnitte + Farb-Regionen) und schätzt die Menge aus der Fläche | Menge nur grob geschätzt (ein Foto hat keine Tiefe) | 0 € |
| **Barcode** | Foto vom Strichcode → Open Food Facts | sehr gut (Herstellerangaben) | 0 € |
| **Gelernt** | Jeder gespeicherte Eintrag wird gemerkt, Korrekturen gelten beim nächsten Mal | so gut wie deine Korrektur | 0 € |
| **Claude-App** | Anfrage + Foto per Teilen-Menü an die Claude-App, Antwort zurück einfügen | am genauesten | im Abo enthalten |
| API (optional) | eigener Cloudflare Worker mit API-Schlüssel | sehr gut | pro Anfrage |

Code: `kalorien/src/erkennung/` (`lebensmittel.ts` Datenbank, `text.ts` Text-Erkenner, `foto.ts` Bilderkennung, `barcode.ts`).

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

Danach in der App unter **Mehr → Erweitert: eigene API** die Worker-URL und das App-Token eintragen.

Optional Tageslimit (Kostenbremse): KV-Namespace anlegen (`npx wrangler kv namespace create LIMIT`) und in `wrangler.toml` einkommentieren. `TAGESLIMIT` dort anpassen.

## GitHub Pages einmalig aktivieren

Repo → Settings → Pages → Source: **GitHub Actions**. Danach baut jeder Push auf `main` die Seite neu.
