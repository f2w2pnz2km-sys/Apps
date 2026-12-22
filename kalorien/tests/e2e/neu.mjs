// End-to-End: Kalorienbereich, letzte Mahlzeit, Zielgewicht, Wiegungen, Barcode anlegen, Bericht
// Start: npm run build && node tests/e2e/neu.mjs
import { join } from 'node:path'
import { AUSGABE, chromium, einstellungen, fehlerAnzahl, neueSeite, pruefe, server, start, tabelle, testdaten, URL } from './hilfen.mjs'

const stop = await server()
const browser = await chromium.launch()
const shot = (p, name) => p.screenshot({ path: join(AUSGABE, `neu-${name}.png`) })
const warte = (p, ms = 350) => p.waitForTimeout(ms)
const tab = async (p, name) => { await p.getByRole('button', { name, exact: true }).last().click(); await warte(p, 500) }

/** Eintrag heute, damit Ring und letzte Mahlzeit etwas zu tun haben */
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

  // Letzte Mahlzeit: nur klein am Rand, ohne den Ring zu berühren
  const pause = p.locator('.essen-pause')
  const pb = await pause.boundingBox(), rb = await p.locator('.bilanz-karte .ring').boundingBox()
  pruefe(/min/.test(await pause.innerText()) && pb.height <= 20 && pb.width <= 95 && (pb.x >= rb.x + rb.width * 0.8 || pb.y + pb.height <= rb.y), `${name}: Zeit seit Essen klein am Rand (${Math.round(pb.width)}×${Math.round(pb.height)} px)`)

  // Kalorienbereich
  const ring = () => p.locator('.bilanz-karte').innerText()
  pruefe(/2\.100\s*kcal noch essen/.test(await ring()) && /Gegessen\s*700/.test(await ring()) && /Max\. noch\s*2\.500/.test(await ring()) && /2\.800–3\.200/.test(await ring()), `${name}: Ring zeigt noch 2.100 bis höchstens 2.500, Bereich darunter`)
  pruefe(!(await wertend(p)), `${name}: Heute unter dem Bereich ohne Wertung`)
  await shot(p, `${name}-heute`)
  await nachtragen(p, 1999); await p.reload(); await warte(p, 900) // 2.699: nur 101 fehlen
  pruefe(/2\.699\s*passt für heute/.test(await ring()) && !/101|noch/.test(await ring()), `${name}: Knapp davor = passt, kein Rest`)
  await shot(p, `${name}-knapp`)
  await nachtragen(p, 400); await p.reload(); await warte(p, 900) // 3.099
  pruefe(/3\.099\s*geschafft/.test(await ring()) && !/101|noch/.test(await ring()) && await p.getByText('Stark, genau in deinem Bereich').count() === 1, `${name}: 3.099 kcal = geschafft, kein Rest`)
  await p.getByRole('button', { name: /^Trinken: 250 ml/ }).click(); await warte(p, 900)
  const tr = await p.locator('.trink-zeile').evaluate((e) => ({ t: e.innerText, a: e.querySelector('.balken-fuell').getBoundingClientRect().width / e.querySelector('.balken-bahn').getBoundingClientRect().width, z: +e.querySelector('[role=meter]').ariaValueMax }))
  pruefe(/0,25/.test(tr.t) && Math.abs(tr.a - 250 / tr.z) < 0.02 && await p.getByRole('dialog').count() === 0, `${name}: Wasser in der Ring-Karte, + trägt ein Glas ein`)
  await shot(p, `${name}-imbereich`)
  await nachtragen(p, 700); await p.reload(); await warte(p, 900)
  pruefe(!(await wertend(p)) && await p.locator('.ring-fg.ueber').count() === 0, `${name}: 3.799 kcal ohne Warnfarbe und ohne „drüber“`)
  await shot(p, `${name}-viel`)
  await p.locator('.bilanz-karte').click(); await warte(p, 500); await shot(p, `${name}-naehrstoffe`)
  pruefe(await p.getByRole('dialog').getByText(/Bereich 2\.800–3\.200/).count() === 1, `${name}: Nährstoff-Blatt zeigt Bereich`)
  await p.getByRole('dialog').getByLabel('Schließen').click(); await warte(p, 500)

  // Ziele
  await tab(p, 'Ziele')
  await p.getByLabel('Dein Zielgewicht').fill('80'); await warte(p)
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

const wiegung = (p, vorTagen, kg) => p.evaluate(async ([v, kg]) => {
  const req = indexedDB.open('snapkcal'); await new Promise((r) => (req.onsuccess = r))
  const tx = req.result.transaction('gewicht', 'readwrite'), d = new Date(); d.setDate(d.getDate() - v)
  tx.objectStore('gewicht').clear(); tx.objectStore('gewicht').put({ datum: d.toLocaleDateString('sv'), kg })
  await new Promise((r) => (tx.oncomplete = r)); req.result.close()
}, [vorTagen, kg])

/** Zielgewicht mit einer Wiegung (auch bei „Halten“), Wiege-Erinnerung auf „Heute“ und als Kalender-Datei */
async function wiegen() {
  const { ctx, p } = await neueSeite(browser, { acceptDownloads: true })
  p.setDefaultTimeout(6000)
  await start(p); await wiegung(p, 7, 85)
  await p.goto(`${URL}#profil=m,180,85,1995-05-05,1.55,halten`); await p.reload(); await warte(p, 900)
  pruefe(await p.getByRole('heading', { name: 'Heute wiegen' }).count() === 1, 'Wiege-Tag: Karte auf „Heute“')
  await shot(p, 'wiege-tag')
  await p.getByLabel('Heutiges Gewicht in kg').fill('84,6'); await p.getByRole('button', { name: 'Eintragen', exact: true }).click(); await warte(p, 600)
  pruefe((await tabelle(p, 'gewicht')).some((x) => x.kg === 84.6) && (await einstellungen(p)).gewicht_kg === 84.6, 'Gewicht direkt auf „Heute“ eingetragen')
  pruefe(await p.getByRole('heading', { name: 'Heute wiegen' }).count() === 0, 'Danach ist die Karte weg')
  await wiegung(p, 0, 84.6)
  await tab(p, 'Ziele')
  await p.getByLabel('Dein Zielgewicht').fill('80'); await warte(p, 1200)
  pruefe((await einstellungen(p)).zielgewicht_kg === 80 && await p.getByText(/nur ein Beispiel/).count() === 1, 'Zielgewicht mit nur einer Wiegung und Ziel „Halten“')
  const auf = (n) => p.locator('.klapp > .lzeile', { hasText: n }).click()
  pruefe(await p.getByLabel(/^Geburtsdatum/).count() === 0 && await p.getByText('180 cm').count() === 1, 'Ziele: Körperdaten sind zugeklappt, Werte sichtbar')
  await shot(p, 'ziele-neu')
  await auf('Sport & Alltag'); await shot(p, 'ziele-sport')
  await p.locator('.klapp .option').nth(3).click()
  await tab(p, 'Heute') // sofort weg: Änderung darf nicht verloren gehen
  await warte(p, 500); const pal = (await einstellungen(p)).aktivitaet
  pruefe(pal !== 1.55 && pal > 1, `Ziele: Aktivität gespeichert, auch bei schnellem Verlassen (${pal})`)
  await tab(p, 'Ziele'); await auf('Körperdaten'); await warte(p)
  const breiten = await p.evaluate(() => ['Größe', 'Geburtsdatum'].map((n) => { const r = [...document.querySelectorAll('.klapp .feld')].find((l) => l.innerText.startsWith(n)).querySelector('input').getBoundingClientRect(); return [Math.round(r.left), Math.round(r.width), Math.round(r.height)] }))
  pruefe(breiten[0][0] === breiten[1][0] && breiten[0][1] === breiten[1][1] && Math.abs(breiten[0][2] - breiten[1][2]) <= 2, `Ziele: Geburtsdatum so breit wie Größe ${JSON.stringify(breiten)}`)
  await auf('Tagesziele'); await auf('Dein Bedarf'); await auf('Ans Wiegen'); await warte(p)
  pruefe(!(await ueberlauf(p)), 'Ziele: alles aufgeklappt ohne Überlauf')
  await p.screenshot({ path: join(AUSGABE, 'neu-ziele-auf.png'), fullPage: true })
  const [dl] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'In den Kalender' }).click()])
  pruefe(dl.suggestedFilename() === 'snapkcal-wiegen.ics', 'Kalender-Datei fürs Wiegen')
  await p.getByLabel('Dein Zielgewicht').scrollIntoViewIfNeeded(); await shot(p, 'zielgewicht')
  // Am Abend davor (Uhr auf 18:00 stellen)
  await wiegung(p, 6, 84.6)
  const abend = new Date(); abend.setHours(18, 0)
  await p.clock.setFixedTime(abend); await p.reload(); await p.waitForTimeout(900)
  pruefe(await p.getByText('Morgen früh bitte wiegen').count() === 1, 'Abends davor: „Morgen früh bitte wiegen“')
  pruefe(!p.konsole.length, `Wiegen: keine Konsolenfehler ${p.konsole.join(' | ')}`)
  await ctx.close()
}

/** Finger-Ereignisse von Hand: zweiter Finger, abgebrochene Geste */
const geste = (p, x, y, dx, ende) => p.evaluate(async ({ x, y, dx, ende }) => {
  const z = document.elementFromPoint(x, y)
  const t = (id, cx) => new Touch({ identifier: id, target: z, clientX: cx, clientY: y })
  const f = (typ, l) => z.dispatchEvent(new TouchEvent(typ, { bubbles: true, cancelable: true, touches: l, changedTouches: l }))
  f('touchstart', [t(1, x)])
  for (let i = 1; i <= 6; i++) { f('touchmove', [t(1, x + (dx * i) / 6)]); await new Promise((r) => setTimeout(r, 16)) }
  if (ende === 'zwei') { f('touchstart', [t(1, x + dx), t(2, x)]); f('touchend', []) } else f(ende, [])
  await new Promise((r) => setTimeout(r, 900))
}, { x, y, dx, ende })

async function gestenUndBalken() {
  const { ctx, p } = await neueSeite(browser)
  p.setDefaultTimeout(6000)
  await start(p); await testdaten(p, 9, 3); await heuteEssen(p); await p.reload(); await warte(p, 900)
  const titel = () => p.locator('.tag-titel h1').innerText()
  const versatz = (sel) => p.locator(sel).first().evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).m41)
  await geste(p, 200, 300, 180, 'touchcancel')
  pruefe(await titel() === 'Heute' && Math.abs(await versatz('.wisch-flaeche')) < 1, 'Abgebrochene Geste wechselt den Tag nicht')
  await geste(p, 200, 300, 180, 'zwei')
  pruefe(await titel() === 'Heute' && Math.abs(await versatz('.wisch-flaeche')) < 1, 'Zweiter Finger: Seite federt zurück')
  await geste(p, 100, 300, 180, 'touchend')
  pruefe(await titel() === 'Gestern' && Math.abs(await versatz('.wisch-flaeche')) < 1, 'Normales Wischen wechselt den Tag und steht gerade')
  await geste(p, 300, 300, -180, 'touchend')
  pruefe(await titel() === 'Heute', 'Und wieder zurück')
  // Zeile: Löschen ohne kurzes Aufblitzen
  const z = p.locator('.wisch-zeile', { hasText: 'Nudeln' }); await z.evaluate((e) => e.scrollIntoView({ block: 'center' })); await warte(p)
  const b = await z.boundingBox()
  await geste(p, b.x + 250, b.y + 30, -120, 'touchcancel')
  pruefe(await z.count() === 1 && Math.abs(await versatz('.wisch-zeile .eintrag')) < 1, 'Zeile: abgebrochenes Wischen löscht nicht')
  await p.evaluate(() => {
    window.blitz = 0
    const lauf = () => { const e = [...document.querySelectorAll('.wisch-zeile')].find((x) => x.textContent.includes('Nudeln'))?.querySelector('.eintrag'); if (e && window.weg && Math.abs(new DOMMatrix(getComputedStyle(e).transform).m41) < 5) window.blitz++; if (e && Math.abs(new DOMMatrix(getComputedStyle(e).transform).m41) > 250) window.weg = true; requestAnimationFrame(lauf) }
    lauf()
  })
  await geste(p, b.x + 250, b.y + 30, -200, 'touchend')
  pruefe(await z.count() === 0 && await p.evaluate(() => window.weg && !window.blitz), 'Gelöschte Zeile blitzt nicht nochmal auf')
  await p.getByRole('button', { name: 'Rückgängig' }).click(); await warte(p, 900)
  // Balken und Ring gegen die Zahlen
  await p.evaluate(() => scrollTo(0, 0))
  const falsch = await p.evaluate(() => [...document.querySelectorAll('.makros > div')].flatMap((d) => {
    const m = d.querySelector('[role=meter]'), soll = Math.min(1, m.ariaValueNow / m.ariaValueMax)
    const ist = m.firstElementChild.getBoundingClientRect().width / m.getBoundingClientRect().width
    return Math.abs(soll - ist) > 0.02 ? [`${m.ariaLabel} ${soll} ${ist}`] : []
  }))
  pruefe(!falsch.length, `Makro-Balken stimmen ${falsch.join(', ')}`)
  const ring = await p.locator('.ring-fg').evaluate((r) => parseFloat(getComputedStyle(r).strokeDasharray) / (2 * Math.PI * 74))
  pruefe(Math.abs(ring - 700 / 2800) < 0.01, `Ring stimmt (${(ring * 100).toFixed(1)} %)`)
  await p.locator('.bilanz-karte').click(); await warte(p, 1000)
  const mikro = await p.evaluate(() => {
    const zahl = (t) => parseFloat(t.replace(/\./g, '').replace(',', '.'))
    return [...document.querySelectorAll('.blatt .mikro-zeile')].flatMap((d) => {
      const n = d.querySelector('.mikro-wert').innerText.match(/[\d.,]+/g).map(zahl), bahn = d.querySelector('.balken-bahn')
      const ziel = n.at(-1), soll = Math.min(1, n[0] / ziel), ist = bahn.firstElementChild.getBoundingClientRect().width / bahn.getBoundingClientRect().width
      return Math.abs(soll - ist) > 0.04 ? [`${d.innerText.replace(/\n/g, ' ')} soll ${soll.toFixed(2)} ist ${ist.toFixed(2)}`] : []
    })
  })
  pruefe(!mikro.length, `Nährstoff-Balken stimmen ${mikro.slice(0, 4).join(' | ')}`)
  await geste(p, 200, 60, 0, 'touchcancel')
  await p.getByRole('dialog').getByLabel('Schließen').click(); await warte(p, 500)
  await p.getByRole('button', { name: /^Glas Wasser, 250 ml/ }).click(); await warte(p, 500)
  pruefe(await p.locator('.wasser-glaeser .voll').count() === 1, 'Ein Glas = ein Strich')
  await tab(p, 'Verlauf')
  const saeulen = await p.locator('.diagramm').first().evaluate((s) => { const h = [...s.querySelectorAll('rect.balken')].map((r) => +r.getAttribute('height')); return h.at(-1) / h[0] })
  pruefe(Math.abs(saeulen - 700 / 1690) < 0.02, `Säulen im Verlauf stimmen (${saeulen.toFixed(2)})`)
  pruefe(!p.konsole.length, `Gesten: keine Konsolenfehler ${p.konsole.join(' | ')}`)
  await ctx.close()
}

// Unabhängige Läufe gleichzeitig
const l = await Promise.allSettled([
  fehlerbehebungen(),
  wiegen(),
  gestenUndBalken(),
  lauf('390-dark', {}, true),
  lauf('375-light', { breite: 375, hoehe: 667, schema: 'light' }, false),
  lauf('430-dark', { breite: 430, hoehe: 932 }, false),
])
l.forEach((x) => x.status === 'rejected' && pruefe(false, `Abbruch: ${String(x.reason).slice(0, 700)}`))
await browser.close()
stop()
console.log(`${fehlerAnzahl()} Fehler`)
process.exit(fehlerAnzahl() ? 1 : 0)
