// End-to-End: Kalorienbereich, Fasten-Uhr, Zielgewicht, Wiegungen, Barcode anlegen, Bericht
// Start: npm run build && node tests/e2e/neu.mjs
import { join } from 'node:path'
import { AUSGABE, chromium, einstellungen, fehlerAnzahl, neueSeite, pruefe, server, start, tabelle, testdaten, URL } from './hilfen.mjs'

const stop = await server()
const browser = await chromium.launch()
const shot = (p, name) => p.screenshot({ path: join(AUSGABE, `neu-${name}.png`) })
const warte = (p, ms = 350) => p.waitForTimeout(ms)
const tab = async (p, name) => { await p.getByRole('button', { name, exact: true }).last().click(); await warte(p, 500) }

/** Eintrag heute, damit Ring und Fasten-Uhr etwas zu tun haben */
const heuteEssen = (p) => p.evaluate(async () => {
  const req = indexedDB.open('snapkcal'); await new Promise((r) => (req.onsuccess = r))
  const db = req.result, tx = db.transaction(['eintraege', 'gewicht'], 'readwrite')
  const d = new Date(), key = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
  tx.objectStore('eintraege').add({ zeitpunkt: d.getTime() - 1000, datum: key(d), typ: 'Mittag', name: 'Nudeln', beschreibung: '', kcal: 700, eiweiss_g: 20, kohlenhydrate_g: 100, fett_g: 15, quelle: 'manuell', korrigiert: false })
  for (let i = 27; i >= 1; i -= 3) { const g = new Date(); g.setDate(g.getDate() - i); tx.objectStore('gewicht').put({ datum: key(g), kg: 85 + i * 0.08 }) }
  await new Promise((r) => (tx.oncomplete = r)); db.close()
})
const nachtragen = (p, kcal) => p.evaluate(async (kcal) => {
  const req = indexedDB.open('snapkcal'); await new Promise((r) => (req.onsuccess = r))
  const db = req.result, tx = db.transaction('eintraege', 'readwrite'), d = new Date()
  tx.objectStore('eintraege').add({ zeitpunkt: d.getTime() - 500, datum: d.toLocaleDateString('sv'), typ: 'Abend', name: 'Auflauf', beschreibung: '', kcal, eiweiss_g: 90, kohlenhydrate_g: 200, fett_g: 60, quelle: 'manuell', korrigiert: false })
  await new Promise((r) => (tx.oncomplete = r)); db.close()
}, kcal)
/** Nirgends „drüber“, „drunter“, „übrig“ oder „zum Ziel“ */
const wertend = async (p) => (await p.locator('body').innerText()).match(/drüber|drunter|kcal übrig|über dem Ziel|unter dem|zum Ziel/gi)
const ueberlauf = (p) => p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)
const klein = (p) => p.evaluate(() => [...document.querySelectorAll('button')].filter((x) => { const r = x.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.height < 32 }).map((x) => x.textContent?.trim() || x.getAttribute('aria-label')))

async function lauf(name, opt, voll) {
  const { ctx, p } = await neueSeite(browser, opt)
  p.setDefaultTimeout(6000)
  await start(p)
  await testdaten(p, 9, 3); await heuteEssen(p)
  await p.goto(`${URL}#profil=m,180,85,1995-05-05,1.55,abnehmen`); await p.reload(); await warte(p, 900)
  const spaeter = p.getByRole('button', { name: 'Später', exact: true })
  for (let i = 0; i < 3 && (await spaeter.count()); i++) { await spaeter.first().click(); await warte(p, 500) }
  const installWeg = p.getByLabel('Hinweis ausblenden')
  if (await installWeg.count()) { await installWeg.click(); await warte(p) }

  // Fasten-Uhr: ohne Einschalten da, klein
  pruefe(/ohne Essen/.test(await p.locator('.fasten-karte').innerText()), `${name}: Fasten-Uhr läuft von selbst`)
  const hoehe = (await p.locator('.fasten-karte').boundingBox()).height
  pruefe(hoehe <= 64, `${name}: Fasten-Uhr ist klein (${Math.round(hoehe)} px)`)

  // Kalorienbereich
  const ring = () => p.locator('.bilanz-karte').innerText()
  pruefe(/700/.test(await ring()) && /kcal gegessen/.test(await ring()) && /2\.800/.test(await ring()) && /3\.200/.test(await ring()), `${name}: Ring zeigt Gegessen und Bereich`)
  pruefe(!(await wertend(p)), `${name}: Heute unter dem Bereich ohne Wertung`)
  await shot(p, `${name}-heute`)
  await nachtragen(p, 2300); await p.reload(); await warte(p, 900)
  pruefe(/im Bereich/.test(await ring()) && await p.getByText('Stark, genau in deinem Bereich').count() === 1, `${name}: 3.000 kcal = im Bereich`)
  await shot(p, `${name}-imbereich`)
  await nachtragen(p, 700); await p.reload(); await warte(p, 900)
  pruefe(!(await wertend(p)) && await p.locator('.ring-fg.ueber').count() === 0, `${name}: 3.700 kcal ohne Warnfarbe und ohne „drüber“`)
  await shot(p, `${name}-viel`)
  await p.locator('.bilanz-karte').click(); await warte(p, 500); await shot(p, `${name}-naehrstoffe`)
  pruefe(await p.getByRole('dialog').getByText(/Bereich 2\.800–3\.200/).count() === 1, `${name}: Nährstoff-Blatt zeigt Bereich`)
  await p.getByRole('dialog').getByLabel('Schließen').click(); await warte(p, 500)

  // Ziele
  await tab(p, 'Ziele')
  await p.getByLabel(/^Zielgewicht/).fill('80'); await warte(p)
  await warte(p, 1200)
  const e = await einstellungen(p)
  pruefe(e.zielgewicht_kg === 80, `${name}: Zielgewicht gespeichert`)
  await p.screenshot({ path: join(AUSGABE, `neu-${name}-ziele.png`), fullPage: true })
  pruefe(await p.getByText('Bei deinem jetzigen Trend').count() === 1, `${name}: Prognose aus dem Trend`)
  pruefe(!(await ueberlauf(p)), `${name}: Ziele ohne Überlauf`)

  if (voll) {
    await p.locator('.lzeile', { hasText: 'Alle Wiegungen' }).click(); await warte(p, 450)
    const n = (await tabelle(p, 'gewicht')).length
    await shot(p, 'wiegungen')
    await p.getByRole('dialog').locator('.lzeile').first().click(); await warte(p, 450)
    await p.getByLabel('Gewicht (kg)').fill('84,5'); await p.getByRole('button', { name: 'Speichern', exact: true }).last().click(); await warte(p, 1200)
    pruefe((await tabelle(p, 'gewicht')).some((x) => x.kg === 84.5) && (await einstellungen(p)).gewicht_kg === 84.5, 'Wiegung geändert, Profil zieht mit')
    await p.getByRole('dialog').locator('.lzeile').first().click(); await warte(p, 450)
    await p.getByRole('button', { name: 'Löschen', exact: true }).click(); await warte(p, 1200)
    pruefe((await tabelle(p, 'gewicht')).length === n - 1, 'Wiegung gelöscht')
    pruefe((await einstellungen(p)).gewicht_kg === 85.48, 'Profil übernimmt das vorherige Gewicht nach dem Löschen')
    await p.goBack(); await warte(p)
  }

  // Verlauf
  await tab(p, 'Verlauf')
  pruefe(await p.getByRole('heading', { name: 'Nährstoff-Bericht' }).count() === 1 && await p.getByRole('heading', { name: 'Dein Essmuster' }).count() === 1, `${name}: Bericht und Essmuster im Verlauf`)
  await p.screenshot({ path: join(AUSGABE, `neu-${name}-verlauf.png`), fullPage: true })
  pruefe(!(await wertend(p)) && await p.locator('.bereich-band').count() === 1, `${name}: Verlauf mit Bereich statt Bilanz`)
  pruefe(await p.getByText(/Gut dafür/).count() === 0, `${name}: keine Essens-Vorschläge im Bericht`)
  await p.getByRole('heading', { name: 'Nährstoff-Bericht' }).scrollIntoViewIfNeeded(); await shot(p, `${name}-bericht`)
  const k = await klein(p)
  pruefe(!k.length, `${name}: keine kleinen Knöpfe ${k.join(', ')}`)

  if (voll) {
    // Unbekannter Barcode → selbst anlegen → beim zweiten Mal sofort da
    await ctx.route(/openfoodfacts/, (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"status":0}' }))
    const scan = async () => {
      await p.getByLabel('Essen erfassen').click(); await warte(p, 500)
      await p.getByRole('button', { name: /Barcode/ }).first().click(); await warte(p, 500)
      await p.locator('input[inputmode=numeric]').last().fill('4006381333931')
      await p.locator('input[inputmode=numeric]').last().press('Enter'); await warte(p, 700)
    }
    await scan(); await shot(p, 'barcode-unbekannt')
    await p.getByRole('button', { name: /Selbst anlegen/ }).click(); await warte(p, 500)
    await p.getByRole('dialog').locator('input').first().fill('Testriegel')
    await p.getByRole('dialog').getByLabel(/kcal|Kalorien/i).first().fill('1650')
    for (const [l, w] of [[/Eiweiß/, '20'], [/Kohlenhydrate|KH/, '40'], [/^Fett/, '17']]) await p.getByRole('dialog').getByLabel(l).first().fill(w)
    await warte(p); await shot(p, 'barcode-anlegen')
    pruefe(await p.getByText(/kJ-Wert/).count() === 1, 'Warnt, wenn kJ statt kcal eingetippt wurde')
    await p.getByRole('dialog').getByLabel(/kcal|Kalorien/i).first().fill('394')
    await p.getByRole('dialog').getByRole('button', { name: /Speichern/ }).click(); await warte(p, 600)
    pruefe((await tabelle(p, 'produkte')).some((x) => x.code === '4006381333931' && x.lm.name === 'Testriegel'), 'Barcode mit eigenem Lebensmittel verknüpft')
    await p.getByRole('dialog').getByRole('button', { name: /Korb|Hinzufügen|Übernehmen/ }).first().click(); await warte(p, 500)

    await p.locator('.korb').getByRole('button', { name: /Eintragen/ }).click(); await warte(p, 500)
    await scan()
    pruefe(await p.getByRole('dialog').getByText('Testriegel').count() > 0, 'Zweiter Scan findet das eigene Lebensmittel')
  }
  pruefe(!p.konsole.length, `${name}: keine Konsolenfehler ${p.konsole.join(' | ')}`)
  await ctx.close()
}

/** Menge tippen + Anzahl, altes Foto entfernen, Wochen-Budget mit leeren Tagen */
async function fehlerbehebungen() {
  const { ctx, p } = await neueSeite(browser)
  p.setDefaultTimeout(6000)
  await start(p)
  await p.getByLabel('Essen erfassen').click(); await warte(p, 500)
  await p.locator('input[type=search], .suche input, input[placeholder]').first().fill('Skyr'); await warte(p, 600)
  await p.locator('.ergebnis-text').first().click(); await warte(p, 500)
  await p.getByLabel('Menge in g').fill('170'); await p.getByRole('dialog').getByLabel('Mehr', { exact: true }).click(); await warte(p)
  pruefe((await p.getByLabel('Menge in g').inputValue()) === '340', 'Getippte Gramm bleiben bei „Anzahl +“ erhalten')
  await p.evaluate(async () => {
    const req = indexedDB.open('snapkcal'); await new Promise((r) => (req.onsuccess = r))
    const db = req.result
    const c = document.createElement('canvas'); c.width = c.height = 40; c.getContext('2d').fillRect(0, 0, 40, 40)
    const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg'))
    const tx = db.transaction(['eintraege', 'fotos'], 'readwrite'), d = new Date()
    for (const id of [901, 902]) tx.objectStore('fotos').put({ id, blob })
    tx.objectStore('eintraege').add({ zeitpunkt: d.getTime() - 1000, datum: d.toLocaleDateString('sv'), typ: 'Mittag', name: 'Fotoessen', beschreibung: '', fotoId: 901, fotoIds: [901, 902], kcal: 500, eiweiss_g: 20, kohlenhydrate_g: 50, fett_g: 15, quelle: 'manuell', korrigiert: false })
    await new Promise((r) => (tx.oncomplete = r)); db.close()
  })
  await p.goto(URL); await p.reload(); await warte(p, 900)
  await tab(p, 'Heute')
  await p.locator('.eintrag', { hasText: 'Fotoessen' }).click(); await warte(p, 600)
  await p.getByLabel('Foto entfernen').first().click(); await warte(p); await shot(p, 'foto-entfernen')
  pruefe((await tabelle(p, 'fotos')).length === 2, 'Foto bleibt bis zum Speichern erhalten')
  await p.getByRole('button', { name: /Speichern/ }).first().click(); await warte(p, 700)
  const e = (await tabelle(p, 'eintraege')).find((x) => x.name === 'Fotoessen')
  pruefe((await tabelle(p, 'fotos')).length === 1 && e.fotoIds.length === 1 && e.fotoId === 902, 'Einzelnes Foto beim Bearbeiten entfernt')
  pruefe(!p.konsole.length, `Fehlerbehebungen: keine Konsolenfehler ${p.konsole.join(' | ')}`)
  await ctx.close()
}

// Unabhängige Läufe gleichzeitig
const l = await Promise.allSettled([
  fehlerbehebungen(),
  lauf('390-dark', {}, true),
  lauf('375-light', { breite: 375, hoehe: 667, schema: 'light' }, false),
  lauf('430-dark', { breite: 430, hoehe: 932 }, false),
])
l.forEach((x) => x.status === 'rejected' && pruefe(false, `Abbruch: ${String(x.reason).slice(0, 700)}`))
await browser.close()
stop()
console.log(`${fehlerAnzahl()} Fehler`)
process.exit(fehlerAnzahl() ? 1 : 0)
