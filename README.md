# Apps

## SnapKcal – Kalorien-Tracker (`kalorien/`)

Ernährungstagebuch als PWA: Foto machen, kurz beschreiben, KI schätzt kcal und Makros, du prüfst und speicherst.
Alle Daten bleiben lokal auf dem Handy (IndexedDB).

- Live: https://f2w2pnz2km-sys.github.io/Apps/kalorien/ (großes A!)
- Lokal starten: `cd kalorien && npm install && npm run dev`

### Stand (MVP, Roadmap-Schritte 1–3)

| Bereich | Status |
|---|---|
| PWA, installierbar, offline | fertig |
| Heute: kcal-Ring, Makro-Balken, Wasser (+250 ml), Einträge als Foto-Kacheln | fertig |
| Erfassen: Kamera/Galerie, Text, Mahlzeit-Typ, ml-Schnellwahl bei Getränken | fertig |
| Prüfen: editierbare Werte, Portion ½×–2×, Zeitpunkt nachtragen | fertig |
| Bearbeiten/Löschen, Verlauf pro Tag, Tagesziele | fertig |
| CSV-Export, alle Daten löschen | fertig |
| KI-Schätzung über Cloudflare Worker (`kalorien-proxy/`) | Code fertig, Deploy durch dich |
| Favoriten, Barcode, Wochen-Diagramm | v1.1 |

Fotos werden vor dem Speichern/Upload auf max. 1024 px verkleinert und neu kodiert – dabei fallen EXIF/GPS-Daten weg.

## KI-Proxy (`kalorien-proxy/`)

Kleiner Cloudflare Worker, der den Anthropic-API-Schlüssel geheim hält. Der Schlüssel kommt **nie** ins Repo.

```bash
cd kalorien-proxy
npm install
npx wrangler login
npx wrangler secret put ANTHROPIC_API_KEY   # Schlüssel aus console.anthropic.com
npx wrangler secret put APP_TOKEN           # frei gewähltes Passwort für die App
npx wrangler deploy
```

Danach in der App unter **Einstellungen → KI-Schätzung** die Worker-URL und das App-Token eintragen.

Optional Tageslimit (Kostenbremse): KV-Namespace anlegen (`npx wrangler kv namespace create LIMIT`) und in `wrangler.toml` einkommentieren. `TAGESLIMIT` dort anpassen.

## GitHub Pages einmalig aktivieren

Repo → Settings → Pages → Source: **GitHub Actions**. Danach baut jeder Push auf `main` die Seite neu.
