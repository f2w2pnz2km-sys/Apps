# SnapKcal – offene Punkte

Stand: Branch `claude/runde-app` (PR „Kalorien: runde App“). Die nächste Session macht hier weiter.

## Nicht auf echter Hardware geprüft

Alles wurde nur in Chromium (Playwright, Touch-Emulation, 390×844 und 375×667) getestet – **nicht auf einem echten iPhone**.
Besonders unsicher und zuerst zu prüfen:

1. **Web Worker auf iOS (Punkt 4):** Die Erkennung läuft im Worker. Fällt er aus (Fehler oder 60 s ohne Meldung), merkt sich die
   App das (`localStorage: snapkcal-worker-aus`) und rechnet im Hauptthread. Ob iOS-Safari den Worker mit dem Modell (Speicher!)
   zuverlässig durchhält, ist offen. Zum Zurücksetzen: Schlüssel löschen (z. B. über „Website-Daten“).
2. **Speicher:** Nach dem Download prüft `modellHerunterladen()` das Modell im Hauptthread und gibt es danach frei; gescannt wird im Worker.
   Ob der Speicher auf dem iPhone reicht (Modell ~80 MB + Bild-Ausschnitte), ist ungeprüft.
3. **Barcode-Live-Kamera (Punkt 11):** `getUserMedia` + zxing-wasm sind nur ohne echte Kamera getestet (Nummer eintippen). Auf dem iPhone
   prüfen: Kamera-Erlaubnis, Bildrate, ob `detect(video)` mit dem Ponyfill schnell genug ist.
4. **Teilen-Menü mit mehreren Fotos (Punkt 12a):** `navigator.share({ files, text })` mit 2–4 Bildern – kommt der Text in der Claude-App an?
   Die Anweisung wird vorher zusätzlich in die Zwischenablage kopiert.
5. **Zwischenablage lesen („Antwort einfügen“):** iOS zeigt die „Einsetzen“-Blase. Falls das nicht klappt, gibt es das Textfeld.
6. **Tastatur verdeckt Knöpfe (Punkt 45):** Korb und Scan-Fuß sind `position: fixed`. iOS schiebt den Inhalt normalerweise hoch – nicht geprüft.
7. **Zurück-Geste:** In der Home-Bildschirm-App hat iOS keine Browser-Zurück-Geste. Die History-Logik (`ui/ebenen.ts`) wirkt dort
   nur über die Zurück-Knöpfe in der App; in Safari und auf Android über die System-Geste.
8. **Sicherung über das Teilen-Menü:** In der Home-Bildschirm-App öffnet „Sichern“ jetzt das Teilen-Menü („In Dateien sichern“) statt eines
   Downloads. Bei großen Sicherungen mit Fotos kann iOS das Teilen ablehnen (Tipp zu lange her), dann folgt der normale Download.
9. **Wiege-Erinnerung (`snapkcal-wiegen.ics`):** Ob iOS die Datei aus der Home-Bildschirm-App direkt im Kalender öffnet und beide Hinweise
   (20 Uhr am Vorabend, morgens) übernimmt, ist ungeprüft. Echte Push-Mitteilungen bräuchten einen Server.
10. **Scrollen:** `backdrop-filter` auf Karten wurde entfernt (teuer auf iOS). Der Gewinn ist auf dem iPhone nicht gemessen.

## Teilweise erledigt

- **Punkt 44/45 Feinschliff:** Kontrast wurde nicht gemessen; VoiceOver-Beschriftungen sind an den wichtigsten Stellen ergänzt, aber nicht
  systematisch mit einem Screenreader geprüft. Tippflächen < 32 px werden in „Mehr“ automatisch geprüft, nicht in allen Screens.
- **Foto-Erkennung:** Nur mit **einem** frei nutzbaren Foto (Burger mit Pommes und Bier, Wikimedia Commons, `RedDot_Burger.jpg`)
  mit echtem Modell getestet. Ergebnis: Bier „wahrscheinlich“ und am richtigen Ort leuchtend, Burger/Pommes nur „unsicher“ –
  die Trefferlogik wurde bewusst nicht verändert. Weitere Testfotos (z. B. FoodSeg103) waren aus der Testumgebung nicht ladbar.
- **Leuchten:** Schwellen (`SCHWELLE` in `screens/scan/LeuchtBild.tsx`, `karteAuswerten` in `erkennung/fotoKern.ts`) sind an wenigen
  Bildern eingestellt. Mit mehr Fotos nachjustieren.
- **Entwurf-Fotos in Erfassen** löschen (× am Vorschaubild) hat kein „Rückgängig“ (Foto ist nur noch nicht gespeichert).
- **Lint:** 3 alte Warnungen `set-state-in-effect` (`ui/blobUrl.ts`, `ui/ZahlFeld.tsx`, `screens/Ziele.tsx`) bewusst gelassen.

## Vom Nutzer abgelehnt (nicht wieder vorschlagen)

- Essens-Vorschläge für die restlichen Kalorien („Was passt noch?“, „Gut dafür: …“).
- Anzeige „so viel drüber / drunter“ – stattdessen Kalorienbereich.

## Ideen für später

- Vorlagen direkt in Erfassen anlegen (heute: auf „Heute“ über ⋯ beim Mahlzeit-Kopf).
- Leuchten verfeinern: 5×5-Raster nur dort rechnen, wo das grobe Leuchten schon etwas zeigt (spart Zeit auf dem Handy).
- Tagesende nach Mitternacht einstellbar (Schichtarbeit): Snack um 1 Uhr zählt noch zum Vortag.
- Tage im Voraus planen (heute bewusst keine Zukunft).
- Ziel-Verlauf: Verlauf bewertet alte Tage immer mit dem heutigen Ziel.
- Nährwerttabelle abfotografieren und auslesen.
- Einträge per Drag & Drop zwischen Mahlzeiten verschieben (heute: lange drücken → „Andere Mahlzeit“).
- Karten-Reihenfolge auf „Heute“ per Ziehen statt Pfeilen.
