// Mikronährstoffe nachschlagen, wenn ein Eintrag selbst keine mitbringt
// (z. B. gelernte Lebensmittel von vor dem Mikro-Update, Barcode-Produkte ohne
// Vitaminangaben, Claude-Antworten ohne Mikros). Gesucht wird über den Namen in
// der eingebauten Datenbank – das Ergebnis sind Richtwerte.
import type { Lebensmittel } from './erkennung/lebensmittel'
import { suchen } from './erkennung/suche'
import { norm } from './erkennung/text'
import { MIKRO_KEYS, mikroSkalieren, type Mikro } from './mikro'

const cache = new Map<string, Lebensmittel | null>()
const leer = new Map<string, number>()

/** Bestes Datenbank-Lebensmittel (mit Mikros) zu einem freien Namen */
export function lmNachName(name: string): Lebensmittel | undefined {
  const key = norm(name)
  if (!key) return undefined
  const alt = cache.get(key)
  if (alt !== undefined) return alt ?? undefined
  let lm: Lebensmittel | undefined
  // 1) ganze Bezeichnung („Multivitaminsaft“, „Spaghetti Bolognese“)
  const ganz = suchen(key, [], leer, 3).find((t) => t.lm.mikro && t.punkte >= 60)
  if (ganz) lm = ganz.lm
  // 2) sonst das längste Wort, das sicher passt („Hohes C Multivitamin“ → Multivitaminsaft)
  if (!lm) {
    const woerter = key.split(' ').filter((w) => w.length >= 4 && !/\d/.test(w)).sort((a, b) => b.length - a.length)
    for (const w of woerter) {
      const t = suchen(w, [], leer, 3).find((x) => x.lm.mikro && x.punkte >= 70)
      if (t) {
        lm = t.lm
        break
      }
    }
  }
  cache.set(key, lm ?? null)
  return lm
}

/** Mikros pro 100 g/ml zu einem Namen */
export const mikro100NachName = (name: string): Mikro | undefined => lmNachName(name)?.mikro

/**
 * Mikros für eine ganze Portion schätzen. Menge in g/ml – fehlt sie,
 * wird sie aus den kcal zurückgerechnet (kcal ÷ kcal pro 100 g).
 */
export function mikroFuerPortion(name: string, menge?: number, kcal?: number): Mikro | undefined {
  const lm = lmNachName(name)
  if (!lm?.mikro) return undefined
  let g = menge && menge > 0 ? menge : undefined
  if (g === undefined && kcal && kcal > 0 && lm.kcal > 0) g = (kcal / lm.kcal) * 100
  if (g === undefined) g = lm.portion
  return mikroSkalieren(lm.mikro, g / 100)
}

/** Fehlende Nährstoffe aus einer zweiten Quelle ergänzen (vorhandene Werte bleiben) */
export function mikroErgaenzen(m: Mikro | undefined, extra: Mikro | undefined): Mikro | undefined {
  if (!extra) return m
  if (!m) return { ...extra }
  const r: Mikro = { ...m }
  for (const k of MIKRO_KEYS) if (r[k] === undefined && extra[k] !== undefined) r[k] = extra[k]
  return r
}
