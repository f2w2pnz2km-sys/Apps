// Leistung mit 5.000 Test-Einträgen: Start, Tag wischen, Suche, Verlauf
import { chromium, neueSeite, pruefe, server, start, wischen, fehlerAnzahl } from './hilfen.mjs'

const stop = await server()
const browser = await chromium.launch()
const { p } = await neueSeite(browser)
// CPU drosseln (≈ iPhone-Mittelklasse gegenüber einem schnellen Rechner)
const cdp = await p.context().newCDPSession(p)
await start(p)
await p.evaluate(async () => {
  const req = indexedDB.open('snapkcal')
  await new Promise((r) => (req.onsuccess = r))
  const db = req.result
  const tx = db.transaction(['eintraege', 'favoriten'], 'readwrite')
  const key = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  const typen = ['Frühstück', 'Mittag', 'Abend', 'Snack', 'Getränk']
  for (let i = 0; i < 5000; i++) {
    const d = new Date(); d.setDate(d.getDate() - Math.floor(i / 7)); d.setHours(7 + (i % 7) * 2)
    tx.objectStore('eintraege').add({ zeitpunkt: d.getTime(), datum: key(d), typ: typen[i % 5], name: `Testessen ${i % 400}`, beschreibung: '', kcal: 100 + (i % 600), eiweiss_g: 10, kohlenhydrate_g: 20, fett_g: 5, quelle: 'manuell', korrigiert: false })
  }
  for (let i = 0; i < 400; i++) tx.objectStore('favoriten').add({ schluessel: `testessen ${i}`, name: `Testessen ${i}`, menge: 200, einheit: 'g', kcal: 300, eiweiss_g: 10, kohlenhydrate_g: 20, fett_g: 5, typ: 'Mittag', anzahl: 1 + (i % 30), zuletzt: Date.now() - i * 1000 })
  await new Promise((r) => (tx.oncomplete = r))
  db.close()
})
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })

const t0 = Date.now()
await p.reload()
await p.locator('.ring').waitFor()
const startMs = Date.now() - t0
pruefe(startMs < 3000, `Start mit 5.000 Einträgen bis „Heute“ sichtbar: ${startMs} ms (4× gedrosselte CPU)`)

const zeiten = []
for (let i = 0; i < 5; i++) {
  const vorher = await p.locator('.tag-titel h1').innerText()
  const t = Date.now()
  await wischen(p, 200, 420, 220, 0, 6)
  await p.waitForFunction((v) => document.querySelector('.tag-titel h1')?.textContent !== v, vorher)
  zeiten.push(Date.now() - t)
}
const schnitt = Math.round(zeiten.reduce((a, b) => a + b, 0) / zeiten.length)
pruefe(schnitt < 1200, `Tag wischen (inkl. 600 ms Testpause und Animation): Ø ${schnitt} ms`)

await p.getByLabel('Essen erfassen').click()
await p.getByLabel('Suchen oder beschreiben').waitFor()
const t2 = Date.now()
await p.getByLabel('Suchen oder beschreiben').fill('Testesen 12') // mit Tippfehler
await p.locator('.ergebnis-name', { hasText: 'Testessen' }).first().waitFor()
const suchMs = Date.now() - t2
pruefe(suchMs < 800, `Suche mit Tippfehler über 400 eigene + Datenbank: ${suchMs} ms`)

await p.goBack()
const t3 = Date.now()
await p.getByRole('button', { name: 'Verlauf', exact: true }).click()
await p.getByRole('button', { name: '3 Mon.' }).click()
await p.locator('.diagramm').first().waitFor()
pruefe(Date.now() - t3 < 1500, `Verlauf 3 Monate: ${Date.now() - t3} ms`)
pruefe(!p.konsole.length, 'Keine Konsolenfehler (Leistung)')
await browser.close()
stop()
process.exit(fehlerAnzahl() ? 1 : 0)
