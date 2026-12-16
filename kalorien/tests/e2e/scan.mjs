// Foto-Scan mit echtem Modell (lädt ~100 MB von Hugging Face) und einem echten Essensfoto.
// Start: FOTO=/pfad/zum/foto.jpg node tests/e2e/scan.mjs
// Das Modell bleibt im Profilordner (E2E_PROFIL) zwischengespeichert.
import { join } from 'node:path'
import { AUSGABE, chromium, pruefe, server, URL, fehlerAnzahl } from './hilfen.mjs'

const FOTO = process.env.FOTO
if (!FOTO) { console.log('FOTO=… fehlt – Scan-Test übersprungen'); process.exit(0) }
const stop = await server()
const ctx = await chromium.launchPersistentContext(process.env.E2E_PROFIL ?? join(AUSGABE, 'profil'), {
  viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, colorScheme: 'dark',
})
const p = ctx.pages()[0] ?? await ctx.newPage()
const fehler = []
p.on('pageerror', (e) => fehler.push(e.message))
p.on('console', (m) => { if (m.type() === 'error') fehler.push(m.text()) })
await p.goto(URL)
await p.waitForTimeout(800)
if (await p.getByText('Überspringen').count()) await p.getByText('Überspringen').click()
await p.getByLabel('Essen erfassen').click()
await p.locator('label.weg:has-text("Galerie") input').setInputFiles(FOTO)
await p.locator('.scan').waitFor()
pruefe(true, 'Foto öffnet Vollbild-Scan')
await p.screenshot({ path: join(AUSGABE, 'scan-1-start.png') })
if (await p.getByRole('button', { name: 'Jetzt laden' }).count()) {
  pruefe(true, 'Modell fehlt → Download im selben Screen angeboten')
  await p.getByRole('button', { name: 'Jetzt laden' }).click()
}
await p.locator('.scan-status').waitFor({ timeout: 900_000 })
pruefe(true, 'Scan startet von selbst (nach Download)')
await p.waitForTimeout(1500)
await p.screenshot({ path: join(AUSGABE, 'scan-2-laeuft.png') })
await p.locator('.scan-liste').waitFor({ timeout: 300_000 })
pruefe(await p.locator('.scan-teil').count() > 0, 'Liste „Erkannt“ erscheint')
await p.waitForFunction(() => !document.querySelector('.scan-liste .karte-kopf .klein')?.textContent?.includes('Suche die Stellen'), null, { timeout: 120_000 })
await p.waitForTimeout(2500)
await p.screenshot({ path: join(AUSGABE, 'scan-3-leuchten.png') })
console.log(await p.locator('.scan-liste').innerText())
// Tipp auf einen Eintrag → aktiv + Mengenregler
await p.locator('.scan-teil-menge').first().click()
await p.waitForTimeout(600)
pruefe(await p.locator('.scan-menge input[type=range]').count() === 1, 'Tipp auf Menge zeigt Regler und Portions-Chips')
await p.screenshot({ path: join(AUSGABE, 'scan-4-menge.png') })
await p.locator('.scan-teil-name').first().click()
await p.waitForTimeout(500)
pruefe(await p.getByText('Was ist es wirklich?').count() === 1, 'Tipp auf Namen zeigt Alternativen und Suche')
await p.screenshot({ path: join(AUSGABE, 'scan-5-alternativen.png') })
await p.goBack(); await p.waitForTimeout(400)
await p.getByRole('button', { name: /Übernehmen/ }).click()
await p.waitForTimeout(500)
pruefe(await p.locator('.korb-teil').count() > 0, '„Übernehmen“ legt alles in den Korb')
pruefe(!fehler.length, 'Keine Konsolenfehler (Scan)' + (fehler.length ? ': ' + fehler.join(' | ') : ''))
await ctx.close()
stop()
process.exit(fehlerAnzahl() ? 1 : 0)
