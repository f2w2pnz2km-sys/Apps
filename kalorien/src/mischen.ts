// Getränk selbst mischen: Zutaten mit Anteil in %, daraus ml, kcal und Alkohol
import type { Lebensmittel } from './erkennung/lebensmittel'
import { ALKOHOL_DICHTE, volVon } from './erkennung/alkohol'
import { komponenteAus, summieren, type Komponente } from './erkennung/text'
import { alsKomponente, type ClaudeErgebnis } from './claudeApp'

export interface Zutat {
  lm: Lebensmittel
  /** Vol-% laut Etikett (änderbar) */
  vol: number
  /** Vol-%, auf die sich die kcal in lm beziehen */
  volBasis: number
  /** Anteil am Glas in % (alle zusammen 100) */
  anteil: number
}
export interface Mischung { zutaten: Zutat[]; ml: number }

export const MAX_ZUTATEN = 5
/** kcal je Vol-% in 100 ml (7 kcal/g × 0,789 g/ml) */
const KCAL_JE_VOL = 7 * ALKOHOL_DICHTE
/** ab hier „zum Mischen“ (Schnaps, Likör) */
const STARK = 14

/** Regler i auf `wert` stellen: die anderen teilen sich den Rest im bisherigen Verhältnis */
export function anteilSetzen(z: Zutat[], i: number, wert: number): Zutat[] {
  if (z.length < 2) return z.map((x) => ({ ...x, anteil: 100 }))
  const neu = Math.min(99, Math.max(1, wert))
  const rest = z.reduce((a, x, j) => (j === i ? a : a + x.anteil), 0)
  return z.map((x, j) => ({ ...x, anteil: j === i ? neu : rest > 0 ? (x.anteil / rest) * (100 - neu) : (100 - neu) / (z.length - 1) }))
}

/** Zutat dazu: Schnaps startet mit 20 %, Limo zu Schnaps mit 80 %, sonst gleich verteilt */
export function zutatDazu(z: Zutat[], lm: Lebensmittel): Zutat[] {
  const vol = lm.vol ?? volVon(lm.id, lm.name)
  const alle = [...z, { lm, vol, volBasis: vol, anteil: z.length ? 0 : 100 }]
  if (!z.length) return alle
  const start = vol >= STARK ? 20 : z.length === 1 && z[0].vol >= STARK ? 80 : 100 / alle.length
  return anteilSetzen(alle, alle.length - 1, start)
}

export function zutatWeg(z: Zutat[], i: number): Zutat[] {
  const rest = z.filter((_, j) => j !== i)
  const s = rest.reduce((a, x) => a + x.anteil, 0)
  return rest.map((x) => ({ ...x, anteil: s > 0 ? (x.anteil / s) * 100 : 100 / rest.length }))
}

/** Alles ausrechnen */
export function mischungRechnen({ zutaten, ml }: Mischung) {
  let uebrig = Math.round(ml)
  const komponenten: Komponente[] = zutaten.map((z, i) => {
    // die letzte Zutat bekommt den Rest, damit die ml genau aufgehen
    const menge = i === zutaten.length - 1 ? uebrig : Math.min(uebrig, Math.round((ml * z.anteil) / 100))
    uebrig -= menge
    const kcal = Math.max(0, z.lm.kcal + (z.vol - z.volBasis) * KCAL_JE_VOL)
    return { ...komponenteAus({ ...z.lm, kcal, getraenk: true }, menge), vol: z.vol }
  })
  const alkMl = komponenten.reduce((a, k) => a + (k.menge * (k.vol ?? 0)) / 100, 0)
  return { komponenten: komponenten.filter((k) => k.menge > 0), alkoholG: alkMl * ALKOHOL_DICHTE, vol: ml > 0 ? (alkMl / ml) * 100 : 0, ...summieren(komponenten) }
}

const kurz = (s: string) => s.replace(/\s*\(.*\)/, '')

/** „Fanta Rot mit 10 % Berentzen Apfel“ – die größte Zutat vorn, die Stärke steht im Namen */
export function mischungName(z: Zutat[]): string {
  if (z.length === 1) return z[0].lm.name
  const [erste, ...rest] = [...z].sort((a, b) => b.anteil - a.anteil)
  return `${kurz(erste.lm.name)} mit ${rest.map((x) => `${Math.round(x.anteil)} % ${kurz(x.lm.name)}`).join(' + ')}`
}

/** Claudes Antwort als Mischung (nur Getränke) */
export function mischungAusClaude(e: ClaudeErgebnis): Mischung | undefined {
  const l = e.lebensmittel.filter((x) => x.einheit === 'ml' && x.menge > 0).slice(0, MAX_ZUTATEN)
  const ml = l.reduce((a, x) => a + x.menge, 0)
  if (!ml) return undefined
  return {
    ml,
    zutaten: l.map((x) => {
      const { pro100, mikro100 } = alsKomponente(x)
      const vol = x.alkohol_vol ?? volVon('', x.name)
      return { lm: { id: 'claude', name: x.name, syn: [], clip: '', portion: x.menge, getraenk: true, ...pro100, mikro: mikro100 }, vol, volBasis: vol, anteil: (x.menge / ml) * 100 }
    }),
  }
}

// Letzte Mischung merken: nächstes Glas geht schneller, und beim Wechsel zu Claude geht nichts verloren
const SPEICHER = 'snapkcal-mischung'
export function mischungLaden(): Mischung {
  try {
    const m = JSON.parse(localStorage.getItem(SPEICHER) ?? '') as Mischung
    if (Array.isArray(m.zutaten) && m.zutaten.every((z) => z.lm?.name && Number.isFinite(z.anteil) && Number.isFinite(z.vol)) && m.ml >= 0) return m
  } catch { /* nichts gemerkt */ }
  return { zutaten: [], ml: 300 }
}
export function mischungMerken(m: Mischung) {
  try { localStorage.setItem(SPEICHER, JSON.stringify(m)) } catch { /* voll oder gesperrt */ }
}
