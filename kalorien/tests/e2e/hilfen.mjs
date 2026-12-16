// Hilfen für die Playwright-Tests: Vorschau-Server, Touch-Gesten, Datenbank lesen, Tipps zählen
import { createRequire } from 'node:module'
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
export const { chromium } = require('playwright')
export const HIER = dirname(fileURLToPath(import.meta.url))
export const AUSGABE = process.env.E2E_AUSGABE ?? join(HIER, 'ausgabe')
mkdirSync(AUSGABE, { recursive: true })
export const URL = process.env.E2E_URL ?? 'http://localhost:4173/'

/** vite preview starten (falls nicht schon einer läuft) */
export async function server() {
  try { await fetch(URL); return () => {} } catch { /* starten */ }
  const p = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { cwd: join(HIER, '..', '..'), stdio: 'ignore' })
  for (let i = 0; i < 50; i++) {
    await new Promise((r) => setTimeout(r, 200))
    try { await fetch(URL); break } catch { /* warten */ }
  }
  return () => p.kill()
}

let fehler = 0
export const ergebnisse = []
export function pruefe(bedingung, text) {
  ergebnisse.push(`${bedingung ? '✓' : '✗'} ${text}`)
  if (!bedingung) fehler++
  console.log(`${bedingung ? '✓' : '✗'} ${text}`)
}
export const fehlerAnzahl = () => fehler

export async function neueSeite(browser, { breite = 390, hoehe = 844, schema = 'dark', ...rest } = {}) {
  const ctx = await browser.newContext({ viewport: { width: breite, height: hoehe }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, colorScheme: schema, locale: 'de-DE', ...rest })
  const p = await ctx.newPage()
  p.konsole = []
  p.on('console', (m) => { if (m.type() === 'error') p.konsole.push(m.text().slice(0, 200)) })
  p.on('pageerror', (e) => p.konsole.push('pageerror: ' + e.message))
  // Tipps zählen (jeder Klick/Tap eines Testschritts)
  p.tipps = 0
  return { ctx, p }
}

export async function tipp(p, locator) {
  p.tipps++
  await locator.click()
  await p.waitForTimeout(250)
}

export async function start(p, { einfuehrung = 'weg' } = {}) {
  await p.goto(URL)
  await p.waitForTimeout(700)
  if (einfuehrung === 'weg' && (await p.getByText('Überspringen').count())) await p.getByText('Überspringen').click()
  await p.waitForTimeout(300)
}

/** Waagerecht wischen mit echten TouchEvents (startX/Y in px, dx/dy) */
export async function wischen(p, x, y, dx, dy = 0, schritte = 8) {
  await p.evaluate(async ({ x, y, dx, dy, schritte }) => {
    const ziel = document.elementFromPoint(x, y)
    const t = (cx, cy) => new Touch({ identifier: 1, target: ziel, clientX: cx, clientY: cy })
    const feuer = (typ, cx, cy) => ziel.dispatchEvent(new TouchEvent(typ, { bubbles: true, cancelable: true, touches: typ === 'touchend' ? [] : [t(cx, cy)], changedTouches: [t(cx, cy)] }))
    feuer('touchstart', x, y)
    for (let i = 1; i <= schritte; i++) {
      feuer('touchmove', x + (dx * i) / schritte, y + (dy * i) / schritte)
      await new Promise((r) => setTimeout(r, 16))
    }
    feuer('touchend', x + dx, y + dy)
  }, { x, y, dx, dy, schritte })
  await p.waitForTimeout(600)
}

/** Lange drücken */
export async function langDruecken(p, locator) {
  const b = await locator.boundingBox()
  await p.evaluate(async ({ x, y }) => {
    const ziel = document.elementFromPoint(x, y)
    const t = new Touch({ identifier: 1, target: ziel, clientX: x, clientY: y })
    ziel.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, cancelable: true, touches: [t], changedTouches: [t] }))
    await new Promise((r) => setTimeout(r, 650))
    ziel.dispatchEvent(new TouchEvent('touchend', { bubbles: true, cancelable: true, touches: [], changedTouches: [t] }))
  }, { x: b.x + b.width / 2, y: b.y + b.height / 2 })
  await p.waitForTimeout(400)
}

/** Tabelle aus IndexedDB lesen */
export async function tabelle(p, name) {
  return p.evaluate(async (name) => {
    const req = indexedDB.open('snapkcal')
    await new Promise((r) => (req.onsuccess = r))
    const db = req.result
    const tx = db.transaction(name)
    const all = tx.objectStore(name).getAll()
    await new Promise((r) => (all.onsuccess = r))
    db.close()
    return all.result
  }, name)
}
export const einstellungen = async (p) => (await tabelle(p, 'einstellungen'))[0] ?? {}

/** Testdaten direkt in die Datenbank (n Tage, je Frühstück + Mittag) */
export async function testdaten(p, tage = 12, proTag = 2) {
  await p.evaluate(async ({ tage, proTag }) => {
    const req = indexedDB.open('snapkcal')
    await new Promise((r) => (req.onsuccess = r))
    const db = req.result
    const tx = db.transaction(['eintraege', 'favoriten'], 'readwrite')
    const key = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    const namen = [['Frühstück', 'Haferflocken mit Milch', 420], ['Mittag', 'Nudeln Bolognese', 720], ['Abend', 'Brot mit Käse', 550], ['Snack', 'Apfel', 80]]
    for (let i = 1; i <= tage; i++) {
      const d = new Date(); d.setDate(d.getDate() - i)
      for (let j = 0; j < proTag; j++) {
        const [typ, name, kcal] = namen[j % namen.length]
        d.setHours(8 + j * 3, 0)
        tx.objectStore('eintraege').add({ zeitpunkt: d.getTime() + j, datum: key(d), typ, name: i % 7 === 0 && j > 1 ? name + ' ' + i : name, beschreibung: '', kcal, eiweiss_g: 20, kohlenhydrate_g: 50, fett_g: 12, quelle: 'manuell', korrigiert: false })
      }
    }
    tx.objectStore('favoriten').put({ schluessel: 'haferflocken mit milch', name: 'Haferflocken mit Milch', menge: 250, einheit: 'g', kcal: 420, eiweiss_g: 18, kohlenhydrate_g: 60, fett_g: 10, typ: 'Frühstück', anzahl: tage, zuletzt: Date.now() })
    await new Promise((r) => (tx.oncomplete = r))
    db.close()
  }, { tage, proTag })
}
