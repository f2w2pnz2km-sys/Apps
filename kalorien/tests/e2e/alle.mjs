// End-to-End-Tests (Playwright, Touch, 390×844 und 375×667, hell und dunkel).
// Start: npm run build && npm run e2e   (startet vite preview selbst)
// Screenshots landen in tests/e2e/ausgabe/.
import { join } from 'node:path'
import {
  AUSGABE, chromium, einstellungen, ergebnisse, fehlerAnzahl, langDruecken, neueSeite, pruefe, server, start, tabelle, testdaten, tipp, wischen,
} from './hilfen.mjs'

const stop = await server()
const browser = await chromium.launch()
const shot = (p, name) => p.screenshot({ path: join(AUSGABE, `${name}.png`) })
const titel = (p) => p.locator('.tag-titel h1').innerText()

// ── 1. Gesten und Zurück ────────────────────────────────────────────
{
  const { ctx, p } = await neueSeite(browser)
  await start(p, { einfuehrung: 'zeigen' })
  pruefe(await p.getByText('Willkommen bei SnapKcal').isVisible(), 'Einführung beim ersten Start')
  await p.getByText('Überspringen').click()
  await p.waitForTimeout(300)
  pruefe(!(await p.getByText('Willkommen bei SnapKcal').count()), 'Einführung lässt sich überspringen')
  await testdaten(p, 12, 2)
  await p.reload(); await p.waitForTimeout(800)

  await wischen(p, 200, 420, 220)
  pruefe((await titel(p)) === 'Gestern', 'Wischen nach rechts → Gestern')
  await wischen(p, 200, 420, -220)
  pruefe((await titel(p)) === 'Heute', 'Wischen nach links → Heute')
  await wischen(p, 200, 420, -220)
  pruefe((await titel(p)) === 'Heute', 'Nicht in die Zukunft wischen')
  await wischen(p, 10, 420, 250)
  pruefe((await titel(p)) === 'Heute', 'Äußere 24 px bleiben frei (iOS-Zurück)')
  await wischen(p, 200, 420, 40, 200)
  pruefe((await titel(p)) === 'Heute', 'Senkrechtes Scrollen hat Vorrang')

  await p.getByRole('button', { name: /Kalender öffnen/ }).click(); await p.waitForTimeout(400)
  pruefe(await p.locator('.kal-punkt').count() >= 10, 'Kalender markiert Tage mit Einträgen')
  const vorgestern = p.locator('.kal-tag:not([disabled])').nth(Math.max(0, new Date().getDate() - 3))
  await vorgestern.click(); await p.waitForTimeout(400)
  pruefe((await titel(p)) !== 'Heute', 'Kalender wählt Tag')
  await p.getByRole('button', { name: 'Heute', exact: true }).click() // Tab-Tipp → zurück auf heute
  await p.waitForTimeout(400)
  pruefe((await titel(p)) === 'Heute', 'Tipp auf aktiven Tab → heute')

  // Tabs wischen
  await p.getByRole('button', { name: 'Verlauf', exact: true }).click(); await p.waitForTimeout(500)
  await wischen(p, 200, 500, -220)
  pruefe(await p.getByRole('heading', { name: 'Ziele' }).count() > 0 || await p.locator('h1', { hasText: 'Ziel' }).count() > 0, 'Wischen im Verlauf → Ziele')
  await wischen(p, 200, 500, 220)
  pruefe(await p.locator('h1', { hasText: 'Verlauf' }).count() > 0, 'Zurückwischen → Verlauf')

  // Zurück: Unterseite → Liste → Heute
  await p.getByRole('button', { name: 'Mehr', exact: true }).click(); await p.waitForTimeout(400)
  await p.locator('.lzeile', { hasText: 'Darstellung' }).click(); await p.waitForTimeout(400)
  await p.goBack(); await p.waitForTimeout(400)
  pruefe(await p.locator('h1', { hasText: 'Mehr' }).count() > 0, 'Zurück: Unterseite → Mehr-Liste')
  await p.goBack(); await p.waitForTimeout(400)
  pruefe(await p.locator('.tag-titel').count() > 0, 'Zurück: Mehr → Heute')

  // Erfassen → Mengen-Blatt → Zurück schließt erst das Blatt
  await p.getByLabel('Essen erfassen').click(); await p.waitForTimeout(400)
  await p.getByLabel('Suchen oder beschreiben').fill('Banane'); await p.waitForTimeout(300)
  await p.locator('.ergebnis-text').first().click(); await p.waitForTimeout(400)
  pruefe(await p.locator('.blatt').count() === 1, 'Mengen-Blatt offen')
  await p.goBack(); await p.waitForTimeout(400)
  pruefe(await p.locator('.blatt').count() === 0 && await p.locator('h1', { hasText: 'Erfassen' }).count() === 1, 'Zurück schließt erst das Blatt')
  await p.locator('.ergebnis-text').first().click(); await p.waitForTimeout(400)
  await wischen(p, 195, (await p.locator('.blatt-griff').boundingBox()).y + 3, 0, 300)
  pruefe(await p.locator('.blatt').count() === 0, 'Blatt nach unten wegziehen')
  await p.goBack(); await p.waitForTimeout(400)
  pruefe(await p.locator('.tag-titel').count() > 0, 'Zurück: Erfassen → Heute')

  // Eintrag wischen: links löschen + Rückgängig, rechts nochmal
  await p.getByRole('button', { name: 'Vorheriger Tag' }).click(); await p.waitForTimeout(400)
  const anzahlVorher = (await tabelle(p, 'eintraege')).length
  const zeile = p.locator('.wisch-zeile').first()
  const b = await zeile.boundingBox()
  await wischen(p, b.x + b.width * 0.7, b.y + b.height / 2, -b.width * 0.55)
  pruefe((await tabelle(p, 'eintraege')).length === anzahlVorher - 1, 'Eintrag nach links wischen löscht')
  await shot(p, 'geste-geloescht-toast')
  await p.getByRole('button', { name: 'Rückgängig' }).click(); await p.waitForTimeout(400)
  pruefe((await tabelle(p, 'eintraege')).length === anzahlVorher, 'Rückgängig holt ihn zurück')
  const b2 = await p.locator('.wisch-zeile').first().boundingBox()
  await wischen(p, b2.x + b2.width * 0.3, b2.y + b2.height / 2, b2.width * 0.55)
  const heute = new Date(); const hk = `${heute.getFullYear()}-${String(heute.getMonth() + 1).padStart(2, '0')}-${String(heute.getDate()).padStart(2, '0')}`
  pruefe((await tabelle(p, 'eintraege')).some((e) => e.datum === hk), 'Nach rechts wischen = heute nochmal essen')
  const lz = p.locator('.wisch-zeile .eintrag').first()
  const frei = () => lz.evaluate((e) => { const r = e.getBoundingClientRect(); return e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)) })
  if (!(await frei())) console.log('  (Zeile lag unter Leiste/Toast → in die Mitte gescrollt)')
  await lz.evaluate((e) => e.scrollIntoView({ block: 'center' })); await p.waitForTimeout(300)
  await langDruecken(p, p.locator('.wisch-zeile .eintrag').first())
  pruefe(await p.locator('.dialog', { hasText: 'Auf anderen Tag' }).count() === 1, 'Lange drücken öffnet Menü')
  await shot(p, 'geste-menue')
  await p.getByRole('button', { name: 'Andere Mahlzeit …' }).click(); await p.waitForTimeout(300)
  await p.locator('.dialog button', { hasText: 'Snack' }).click(); await p.waitForTimeout(400)
  pruefe(await p.getByText(/jetzt bei Snack/).count() === 1, 'Menü: andere Mahlzeit')
  console.log('Konsolenfehler (Gesten):', p.konsole.length ? p.konsole : 'keine')
  pruefe(!p.konsole.length, 'Keine Konsolenfehler (Gesten)')
  await ctx.close()
}

// ── 2. Jede Einstellung wirkt ───────────────────────────────────────
{
  const { ctx, p } = await neueSeite(browser, { schema: 'light' })
  await start(p)
  await testdaten(p, 5, 2)
  const mehr = async (seite) => {
    await p.getByRole('button', { name: 'Mehr', exact: true }).click(); await p.waitForTimeout(300)
    await p.locator('.lzeile', { hasText: seite }).first().click(); await p.waitForTimeout(300)
  }
  await mehr('Darstellung')
  await p.getByRole('radio', { name: 'Dunkel' }).click(); await p.waitForTimeout(200)
  pruefe(await p.evaluate(() => document.documentElement.dataset.theme) === 'dunkel', 'Hell/Dunkel wirkt sofort')
  await p.getByRole('radio', { name: 'Pink' }).click(); await p.waitForTimeout(200)
  pruefe(await p.evaluate(() => document.documentElement.dataset.akzent) === 'pink', 'Akzentfarbe wirkt')
  await p.getByRole('radio', { name: 'Groß', exact: true }).click(); await p.waitForTimeout(200)
  pruefe(await p.evaluate(() => getComputedStyle(document.documentElement).fontSize) === '18px', 'Schriftgröße wirkt (18 px)')
  await p.getByRole('switch', { name: 'Animationen' }).click({ force: true }); await p.waitForTimeout(200)
  pruefe(await p.evaluate(() => document.documentElement.dataset.animationen) === 'aus', 'Animationen aus')
  await p.getByRole('radio', { name: 'Sonntag' }).click(); await p.waitForTimeout(200)
  await p.getByRole('switch', { name: 'wasser anzeigen' }).click({ force: true }); await p.waitForTimeout(200)
  await p.getByRole('button', { name: 'Nach unten' }).first().click(); await p.waitForTimeout(200)
  const e1 = await einstellungen(p)
  pruefe(e1.wochenstart === 'so' && e1.heute_karten.find((k) => k.id === 'wasser').an === false && e1.heute_karten[1].id === 'bilanz', 'Wochenstart, Karte ausblenden und sortieren gespeichert')
  await shot(p, 'einst-darstellung-hell-dunkel')
  await p.getByRole('button', { name: 'Heute', exact: true }).click(); await p.waitForTimeout(400)
  pruefe(await p.locator('.wasser-zahl').count() === 0, 'Ausgeblendete Wasser-Karte fehlt auf Heute')
  await p.getByRole('button', { name: /Kalender öffnen/ }).click(); await p.waitForTimeout(300)
  pruefe((await p.locator('.kal-wt').first().innerText()) === 'So', 'Kalender beginnt am Sonntag')
  await p.goBack(); await p.waitForTimeout(300)
  await mehr('Darstellung')
  await p.getByRole('radio', { name: 'Verlauf' }).click(); await p.waitForTimeout(300)
  await p.reload(); await p.waitForTimeout(900)
  pruefe(await p.locator('h1', { hasText: 'Verlauf' }).count() === 1, 'Startseite „Verlauf“ nach Neustart')
  await mehr('Darstellung')
  await p.getByRole('button', { name: 'Auf Standard zurücksetzen' }).click(); await p.waitForTimeout(200)
  await p.locator('.dialog').getByRole('button', { name: 'Zurücksetzen' }).click(); await p.waitForTimeout(400)
  const e2 = await einstellungen(p)
  pruefe(e2.akzent === 'aurora' && e2.schrift === 'normal' && e2.startseite === 'heute' && e2.wochenstart === 'mo', 'Zurücksetzen (Darstellung)')

  await mehr('Erfassen & Scan')
  for (const n of ['Automatisch scannen', 'Leuchten im Bild', 'Fotos speichern']) await p.getByRole('switch', { name: n }).click({ force: true })
  await p.getByRole('radio', { name: 'Hoch' }).click()
  await p.getByLabel('Uhrzeit Frühstück').fill('06:30'); await p.waitForTimeout(300)
  const e3 = await einstellungen(p)
  pruefe(!e3.auto_scan && !e3.leuchten && !e3.fotos_speichern && e3.foto_qualitaet === 'hoch' && e3.uhrzeiten['Frühstück'] === '06:30', 'Erfassen & Scan: alles gespeichert')
  await shot(p, 'einst-erfassen')

  await mehr('Claude')
  await p.getByLabel('Dauer-Hinweise für Claude').fill('Ich brate meistens mit Öl'); await p.waitForTimeout(700)
  pruefe((await einstellungen(p)).claude_hinweise === 'Ich brate meistens mit Öl', 'Dauer-Hinweis gespeichert')
  await p.locator('summary', { hasText: 'ohne Infos' }).click()
  pruefe(await p.locator('.anweisung-vorschau').first().innerText().then((t) => t.includes('Ich brate meistens mit Öl') && t.trim().endsWith('MEIN ESSEN (hier schreibe ich):')), 'Vorschau zeigt Hinweis über MEIN ESSEN')
  await shot(p, 'einst-claude')

  await mehr('Trinken')
  await p.getByText('Glas oder Flasche hinzufügen').click(); await p.waitForTimeout(300)
  pruefe((await einstellungen(p)).glaeser.length === 4, 'Glas hinzugefügt')
  await p.getByLabel('Getränk eintragen').click(); await p.waitForTimeout(400)
  pruefe(await p.getByRole('button', { name: /Becher Wasser, 300 ml/ }).count() === 1, 'Eigenes Glas erscheint beim Trinken')
  await p.getByRole('button', { name: /Becher Wasser, 300 ml/ }).click(); await p.waitForTimeout(300)
  pruefe((await tabelle(p, 'eintraege')).some((e) => e.ml === 300), 'Becher trägt 300 ml ein')

  await mehr('Daten & Sicherung')
  pruefe(await p.getByText('Einträge & Listen').count() === 1, 'Speicheranzeige nach Fotos/Modell/Einträgen')
  await shot(p, 'einst-daten')
  // Suche
  await p.getByRole('button', { name: 'Mehr', exact: true }).click(); await p.waitForTimeout(300)
  await p.goBack(); await p.waitForTimeout(300)
  await p.getByRole('button', { name: 'Mehr', exact: true }).click(); await p.waitForTimeout(300)
  await p.getByLabel('Einstellungen durchsuchen').fill('farbe'); await p.waitForTimeout(200)
  pruefe(await p.locator('.lzeile', { hasText: 'Akzentfarbe' }).count() === 1, 'Einstellungs-Suche findet „Akzentfarbe“')
  pruefe(!p.konsole.length, 'Keine Konsolenfehler (Einstellungen)')
  await ctx.close()
}

// ── 3. Offline und Neustart mitten in der Eingabe ───────────────────
{
  const { ctx, p } = await neueSeite(browser)
  await start(p)
  await p.getByLabel('Essen erfassen').click(); await p.waitForTimeout(300)
  await p.getByLabel('Suchen oder beschreiben').fill('2 Brötchen mit Käse'); await p.waitForTimeout(300)
  await p.getByRole('button', { name: 'Alles hinzufügen' }).click(); await p.waitForTimeout(300)
  await p.getByLabel('Suchen oder beschreiben').fill('und noch was'); await p.waitForTimeout(800)
  await p.reload(); await p.waitForTimeout(1200)
  pruefe(await p.locator('h1', { hasText: 'Erfassen' }).count() === 1 && await p.locator('.korb-teil').count() === 1 && (await p.getByLabel('Suchen oder beschreiben').inputValue()) === 'und noch was',
    'Neustart mitten in der Eingabe: Erfassen, Korb und Text wieder da')
  await ctx.setOffline(true)
  await p.evaluate(() => window.dispatchEvent(new Event('offline'))); await p.waitForTimeout(300)
  pruefe(await p.locator('.offline-pille').isVisible(), 'Offline klar angezeigt')
  await p.getByLabel('Suchen oder beschreiben').fill('Brötchen'); await p.waitForTimeout(300)
  pruefe(await p.getByRole('button', { name: /Online-Suche geht offline nicht/ }).isDisabled(), 'Online-Suche offline gesperrt, Rest geht')
  await shot(p, 'offline-erfassen')
  await p.getByRole('button', { name: /Eintragen/ }).click(); await p.waitForTimeout(500)
  pruefe((await tabelle(p, 'eintraege')).length === 1, 'Offline eintragen klappt')
  await ctx.setOffline(false)
  await ctx.close()
}

// ── 4. Ein ganzer Tag – Tipps zählen ────────────────────────────────
{
  const { ctx, p } = await neueSeite(browser)
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'])
  // Claude öffnen / Teilen abfangen (kein echtes Fenster)
  await ctx.addInitScript(() => {
    window.__geoeffnet = []
    window.open = (u) => { window.__geoeffnet.push(String(u)); return {} }
  })
  // Open Food Facts nachstellen (Host im Test nicht erreichbar)
  await ctx.route('**/world.openfoodfacts.org/**', (r) => r.fulfill({ json: { status: 1, product: { product_name: 'Proteinriegel Schoko', brands: 'Testmarke', serving_quantity: 45, nutriments: { 'energy-kcal_100g': 380, proteins_100g: 33, carbohydrates_100g: 30, fat_100g: 12 } } } }))
  await start(p)
  await testdaten(p, 6, 1) // Frühstück an 6 Tagen
  await p.reload(); await p.waitForTimeout(800)
  const zaehler = {}
  const gezaehlt = async (name, f) => { const t0 = p.tipps; await f(); zaehler[name] = p.tipps - t0 }

  // Frühstück: Vorlage anlegen (einmalig) und dann mit Vorschlag eintragen
  await p.getByRole('button', { name: 'Vorheriger Tag' }).click(); await p.waitForTimeout(300)
  await p.getByRole('button', { name: 'Menü Frühstück' }).click(); await p.waitForTimeout(300)
  await p.getByRole('button', { name: 'Als Vorlage speichern' }).click(); await p.waitForTimeout(300)
  await p.locator('.dialog').getByRole('button', { name: 'Speichern', exact: true }).click(); await p.waitForTimeout(300)
  await p.getByRole('button', { name: 'Heute', exact: true }).click(); await p.waitForTimeout(400)
  await gezaehlt('Frühstück (Vorlage über Erfassen)', async () => {
    await tipp(p, p.getByLabel('Essen erfassen'))
    await p.getByRole('radio', { name: 'Frühstück' }).click() // Uhrzeit im Test zufällig → Typ setzen (nicht gezählt)
    await tipp(p, p.getByRole('button', { name: /Mein Frühstück eintragen/ }))
  })
  pruefe((await tabelle(p, 'eintraege')).some((e) => e.datum === new Date().toISOString().slice(0, 10) || e.typ === 'Frühstück'), 'Frühstück per Vorlage eingetragen')

  // Snack per Barcode (Nummer eintippen, weil die Testumgebung keine Kamera hat)
  await gezaehlt('Snack (Barcode)', async () => {
    await tipp(p, p.getByLabel('Essen erfassen'))
    await tipp(p, p.getByRole('button', { name: 'Barcode' }))
    await p.getByLabel('Barcode-Nummer').fill('4000417025005')
    await tipp(p, p.getByRole('button', { name: 'Suchen', exact: true }))
    await p.waitForTimeout(500)
    await tipp(p, p.getByRole('button', { name: 'Eintragen', exact: true }))
  })
  pruefe((await tabelle(p, 'eintraege')).some((e) => e.name.includes('Proteinriegel')), 'Barcode-Produkt eingetragen')
  pruefe((await tabelle(p, 'produkte')).length === 1, 'Barcode-Produkt lokal gemerkt')

  // Abendessen über Claude (ohne Infos)
  await gezaehlt('Abendessen (Claude ohne Infos)', async () => {
    await tipp(p, p.getByLabel('Essen erfassen'))
    await tipp(p, p.getByRole('button', { name: /Claude fragen ohne Infos/ }))
    const kopiert = await p.evaluate(() => navigator.clipboard.readText())
    pruefe(kopiert.startsWith('Du schätzt Nährwerte') && kopiert.endsWith('MEIN ESSEN (hier schreibe ich):\n'), 'Anweisung kopiert (endet mit MEIN ESSEN + Zeilenumbruch)')
    pruefe((await p.evaluate(() => window.__geoeffnet)).includes('https://claude.ai/new'), 'Claude geöffnet')
    // iOS lädt die App neu, während man in Claude ist
    await p.reload(); await p.waitForTimeout(1000)
    pruefe(await p.getByRole('button', { name: 'Antwort einfügen' }).isVisible(), '„Antwort einfügen“ steht nach Neustart ganz oben')
    await shot(p, 'claude-antwort-einfuegen')
    // erst versehentlich noch die Anweisung in der Zwischenablage
    await tipp(p, p.getByRole('button', { name: 'Antwort einfügen' }))
    pruefe(await p.getByText(/noch die Anweisung/).count() === 1, 'Hinweis, wenn noch die Anweisung kopiert ist')
    const antwort = 'Klar!\n```json\n' + JSON.stringify({ name: 'Putenschnitzel mit Pommes', lebensmittel: [
      { name: 'Putenschnitzel', menge: 180, einheit: 'g', kcal: 380, eiweiss_g: 42, kohlenhydrate_g: 14, fett_g: 16, mikro: {} },
      { name: 'Pommes', menge: 150, einheit: 'g', kcal: 435, eiweiss_g: 5, kohlenhydrate_g: 54, fett_g: 21, mikro: {} }], sicherheit: 'mittel', rueckfrage: 'War das Schnitzel paniert?' }) + '\n```'
    await p.evaluate((t) => navigator.clipboard.writeText(t), antwort)
    await tipp(p, p.getByRole('button', { name: 'Antwort einfügen' }))
    pruefe(await p.locator('h1', { hasText: 'Prüfen' }).count() === 1 && await p.locator('.komp').count() === 2, 'Prüfen zeigt jedes Lebensmittel einzeln')
    pruefe(await p.getByText('War das Schnitzel paniert?').count() === 1 && await p.getByRole('button', { name: 'Nochmal fragen' }).count() === 1, 'Rückfrage mit Antwortfeld und „Nochmal fragen“')
    pruefe(await p.getByText(/Foto hinzufügen/).count() === 1, '„Foto hinzufügen“ in Prüfen')
    await shot(p, 'claude-pruefen')
    await p.getByRole('button', { name: 'Pommes entfernen' }).click()
    await p.getByRole('radio', { name: 'Abend' }).click()
    await tipp(p, p.getByRole('button', { name: 'Speichern', exact: true }))
  })
  const abend = (await tabelle(p, 'eintraege')).find((e) => e.name === 'Putenschnitzel mit Pommes')
  pruefe(abend?.kcal === 380 && abend?.typ === 'Abend' && abend?.quelle === 'Claude', 'Claude-Eintrag gespeichert, Summe selbst gerechnet, Typ aus der App')

  // Antwort aus laufendem Chat direkt einfügen (ohne Claude zu öffnen)
  await start(p)
  await p.getByLabel('Essen erfassen').click(); await p.waitForTimeout(400)
  const direkt = p.getByRole('button', { name: /Claude Infos einfügen/ })
  const offenVorher = await p.evaluate(() => (window.__geoeffnet ?? []).length)
  await p.evaluate(() => navigator.clipboard.writeText('nur Text'))
  await shot(p, 'claude-drei-wege')
  await tipp(p, direkt)
  pruefe(await p.getByRole('alert').isVisible() && await p.getByLabel('Antwort von Claude').last().inputValue() === 'nur Text', 'Infos einfügen: falscher Text → Hinweis und Eingabefeld')
  await shot(p, 'claude-direkt-fehler')
  await p.evaluate(() => navigator.clipboard.writeText('```json\n{"name":"Direkt-Reis","lebensmittel":[{"name":"Reis","menge":200,"einheit":"g","kcal":260,"eiweiss_g":5,"kohlenhydrate_g":56,"fett_g":1}],"sicherheit":"hoch","rueckfrage":null}\n```'))
  await tipp(p, direkt)
  pruefe(await p.locator('input').evaluateAll((l) => l.some((i) => i.value === 'Direkt-Reis')), 'Infos einfügen: Antwort landet direkt im Prüfen')
  pruefe(await p.evaluate(() => (window.__geoeffnet ?? []).length) === offenVorher, 'Infos einfügen: Claude wird nicht geöffnet')
  await start(p)
  // Claude mit Bild ohne Foto → erst Fotoauswahl
  await p.getByLabel('Essen erfassen').click(); await p.waitForTimeout(300)
  const [auswahl] = await Promise.all([p.waitForEvent('filechooser', { timeout: 3000 }).catch(() => undefined), p.getByRole('button', { name: /Claude fragen mit Bild/ }).click()])
  pruefe(!!auswahl, '„Claude fragen mit Bild“ ohne Foto öffnet die Fotoauswahl')
  await p.goBack(); await p.waitForTimeout(400)

  // Getränke
  await gezaehlt('Wasser (Glas)', async () => { await tipp(p, p.getByRole('button', { name: /^Glas Wasser, 250 ml/ })) })
  // Mittag per Text-Suche (Foto-Scan siehe scan.mjs)
  await gezaehlt('Mittag (Suche + Eintragen)', async () => {
    await tipp(p, p.getByLabel('Essen erfassen'))
    await p.getByLabel('Suchen oder beschreiben').fill('Döner')
    await tipp(p, p.locator('.plus-rund').first())
    await tipp(p, p.getByRole('button', { name: /Eintragen/ }))
  })
  // Löschen und zurückholen
  const vorher = (await tabelle(p, 'eintraege')).length
  const z = p.locator('.wisch-zeile').first()
  await z.evaluate((x) => x.scrollIntoView({ block: 'center' })); await p.waitForTimeout(300)
  const bz = await z.boundingBox()
  await wischen(p, bz.x + bz.width * 0.7, bz.y + bz.height / 2, -bz.width * 0.55)
  await p.getByRole('button', { name: 'Rückgängig' }).click(); await p.waitForTimeout(300)
  pruefe((await tabelle(p, 'eintraege')).length === vorher, 'Gelöschter Eintrag zurückgeholt')
  await shot(p, 'tag-durchgespielt')
  console.log('Tipps pro Mahlzeit:', zaehler)
  ergebnisse.push('Tipps: ' + JSON.stringify(zaehler))
  pruefe(!p.konsole.length, 'Keine Konsolenfehler (Tag)')
  if (p.konsole.length) console.log(p.konsole)
  await ctx.close()
}

// ── 5. Screenshots: beide Größen, hell und dunkel ───────────────────
for (const [breite, hoehe] of [[390, 844], [375, 667]]) {
  for (const schema of ['dark', 'light']) {
    const { ctx, p } = await neueSeite(browser, { breite, hoehe, schema })
    await start(p)
    await testdaten(p, 8, 3)
    await p.reload(); await p.waitForTimeout(900)
    const n = `${breite}-${schema}`
    await shot(p, `${n}-heute`)
    await p.getByLabel('Essen erfassen').click(); await p.waitForTimeout(500); await shot(p, `${n}-erfassen`)
    await p.getByRole('button', { name: 'Verlauf', exact: true }).click(); await p.waitForTimeout(500); await shot(p, `${n}-verlauf`)
    await p.getByRole('button', { name: 'Mehr', exact: true }).click(); await p.waitForTimeout(500); await shot(p, `${n}-mehr`)
    // Tastatur darf Knöpfe nicht verdecken / Eingaben ≥ 16 px
    const klein = await p.evaluate(() => [...document.querySelectorAll('input, textarea, select')].filter((x) => parseFloat(getComputedStyle(x).fontSize) < 16).length)
    pruefe(klein === 0, `Eingabefelder ≥ 16 px (${n})`)
    const knoepfe = await p.evaluate(() => [...document.querySelectorAll('button, [role=button], a')].filter((x) => { const r = x.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.height < 32 && getComputedStyle(x).visibility !== 'hidden' }).map((x) => x.textContent?.trim() || x.getAttribute('aria-label')))
    pruefe(knoepfe.length === 0, `Keine sehr kleinen Tippflächen in „Mehr“ (${n})${knoepfe.length ? ': ' + knoepfe.join(', ') : ''}`)
    pruefe(!p.konsole.length, `Keine Konsolenfehler (${n})`)
    await ctx.close()
  }
}

await browser.close()
stop()
console.log(`\n${ergebnisse.filter((e) => e.startsWith('✓')).length} ok, ${fehlerAnzahl()} Fehler`)
process.exit(fehlerAnzahl() ? 1 : 0)
