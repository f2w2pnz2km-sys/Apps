// Mikronährstoffe: Liste, Tagesziele und Rechenhilfen.
// Tagesziele: DGE-Referenzwerte für Erwachsene (25 bis unter 51 Jahre), Richtwerte.
// Zucker und Salz sind Obergrenzen (WHO bzw. DGE), Ballaststoffe ein Mindestwert.

import type { Geschlecht } from './db'

export const MIKRO_KEYS = [
  'bal', 'zuc', 'sal',
  'k', 'ca', 'mg', 'fe', 'zn', 'jod',
  'vA', 'vD', 'vE', 'vC', 'b1', 'b2', 'b6', 'fol', 'b12',
] as const
export type MikroKey = (typeof MIKRO_KEYS)[number]

/** Werte pro 100 g/ml (Lebensmittel) oder absolut (Eintrag). Fehlender Schlüssel = unbekannt. */
export type Mikro = Partial<Record<MikroKey, number>>

export type Gruppe = 'Extras' | 'Mineralstoffe' | 'Vitamine'

export interface Naehrstoff {
  key: MikroKey
  name: string
  einheit: 'g' | 'mg' | 'µg'
  gruppe: Gruppe
  /** Tagesziel Mann / Frau */
  m: number
  w: number
  /** min = mindestens, max = höchstens, ziel = Referenzwert */
  art: 'min' | 'max' | 'ziel'
  /** Schlüssel in Claudes Antwort */
  claude: string
  hinweis?: string
}

export const NAEHRSTOFFE: Naehrstoff[] = [
  { key: 'bal', name: 'Ballaststoffe', einheit: 'g', gruppe: 'Extras', m: 30, w: 30, art: 'min', claude: 'ballaststoffe_g' },
  { key: 'zuc', name: 'Zucker', einheit: 'g', gruppe: 'Extras', m: 50, w: 50, art: 'max', claude: 'zucker_g', hinweis: 'WHO: höchstens 10 % der Energie aus freiem Zucker' },
  { key: 'sal', name: 'Salz', einheit: 'g', gruppe: 'Extras', m: 6, w: 6, art: 'max', claude: 'salz_g' },
  { key: 'k', name: 'Kalium', einheit: 'mg', gruppe: 'Mineralstoffe', m: 4000, w: 4000, art: 'ziel', claude: 'kalium_mg' },
  { key: 'ca', name: 'Calcium', einheit: 'mg', gruppe: 'Mineralstoffe', m: 1000, w: 1000, art: 'ziel', claude: 'calcium_mg' },
  { key: 'mg', name: 'Magnesium', einheit: 'mg', gruppe: 'Mineralstoffe', m: 350, w: 300, art: 'ziel', claude: 'magnesium_mg' },
  { key: 'fe', name: 'Eisen', einheit: 'mg', gruppe: 'Mineralstoffe', m: 11, w: 16, art: 'ziel', claude: 'eisen_mg' },
  { key: 'zn', name: 'Zink', einheit: 'mg', gruppe: 'Mineralstoffe', m: 14, w: 8, art: 'ziel', claude: 'zink_mg' },
  { key: 'jod', name: 'Jod', einheit: 'µg', gruppe: 'Mineralstoffe', m: 200, w: 200, art: 'ziel', claude: 'jod_ug', hinweis: 'Kommt vor allem über Jodsalz, Fisch und Milch. Jodsalz beim Kochen zählt die App nicht mit.' },
  { key: 'vA', name: 'Vitamin A', einheit: 'µg', gruppe: 'Vitamine', m: 850, w: 700, art: 'ziel', claude: 'vitamin_a_ug' },
  { key: 'vD', name: 'Vitamin D', einheit: 'µg', gruppe: 'Vitamine', m: 20, w: 20, art: 'ziel', claude: 'vitamin_d_ug', hinweis: 'Gilt ohne Sonne. Der Körper bildet Vitamin D vor allem selbst über Sonnenlicht auf der Haut, übers Essen kommt meist nur wenig.' },
  { key: 'vE', name: 'Vitamin E', einheit: 'mg', gruppe: 'Vitamine', m: 14, w: 12, art: 'ziel', claude: 'vitamin_e_mg' },
  { key: 'vC', name: 'Vitamin C', einheit: 'mg', gruppe: 'Vitamine', m: 110, w: 95, art: 'ziel', claude: 'vitamin_c_mg' },
  { key: 'b1', name: 'Vitamin B1', einheit: 'mg', gruppe: 'Vitamine', m: 1.2, w: 1.0, art: 'ziel', claude: 'vitamin_b1_mg' },
  { key: 'b2', name: 'Vitamin B2', einheit: 'mg', gruppe: 'Vitamine', m: 1.4, w: 1.1, art: 'ziel', claude: 'vitamin_b2_mg' },
  { key: 'b6', name: 'Vitamin B6', einheit: 'mg', gruppe: 'Vitamine', m: 1.6, w: 1.4, art: 'ziel', claude: 'vitamin_b6_mg' },
  { key: 'fol', name: 'Folat', einheit: 'µg', gruppe: 'Vitamine', m: 300, w: 300, art: 'ziel', claude: 'folat_ug' },
  { key: 'b12', name: 'Vitamin B12', einheit: 'µg', gruppe: 'Vitamine', m: 4, w: 4, art: 'ziel', claude: 'vitamin_b12_ug' },
]

export const NS_NACH_KEY = new Map(NAEHRSTOFFE.map((n) => [n.key, n]))

export function tagesziel(n: Naehrstoff, g: Geschlecht) {
  return g === 'w' ? n.w : n.m
}

export function mikroLeer(m?: Mikro): boolean {
  return !m || !Object.keys(m).length
}

export function mikroSkalieren(m: Mikro | undefined, f: number): Mikro | undefined {
  if (!m) return undefined
  const r: Mikro = {}
  for (const k of MIKRO_KEYS) if (m[k] !== undefined) r[k] = m[k]! * f
  return r
}

/** a + b; ein Nährstoff, den nur einer kennt, zählt trotzdem (unbekannt = 0 beim Summieren) */
export function mikroAddieren(a: Mikro, b: Mikro | undefined): Mikro {
  if (!b) return a
  const r: Mikro = { ...a }
  for (const k of MIKRO_KEYS) if (b[k] !== undefined) r[k] = (r[k] ?? 0) + b[k]!
  return r
}

/** Für die Anzeige runden: kleine Zahlen mit Nachkommastellen */
export function mikroRunden(m: Mikro): Mikro {
  const r: Mikro = {}
  for (const k of MIKRO_KEYS) {
    const v = m[k]
    if (v === undefined) continue
    r[k] = v >= 100 ? Math.round(v) : v >= 10 ? Math.round(v * 10) / 10 : Math.round(v * 100) / 100
  }
  return r
}

/**
 * Datenbank-Text lesen. Pro Zeile: ids (mit Komma getrennt);Werte in der Reihenfolge von MIKRO_KEYS.
 * Leeres Feld oder fehlendes Feld am Ende = 0. „kh“ beim Zucker = so viel wie die Kohlenhydrate.
 * „id=andere“ übernimmt die Werte eines anderen Lebensmittels.
 */
export function mikroDatenLesen(text: string, khVon: (id: string) => number | undefined): Map<string, Mikro> {
  const daten = new Map<string, Mikro>()
  const verweise: [string, string][] = []
  for (const roh of text.split('\n')) {
    const z = roh.trim()
    if (!z || z.startsWith('#') || z.startsWith('//')) continue
    const gleich = z.match(/^([\w-]+(?:,[\w-]+)*)=([\w-]+)$/)
    if (gleich) {
      for (const id of gleich[1].split(',')) verweise.push([id, gleich[2]])
      continue
    }
    const [ids, ...felder] = z.split(';')
    for (const id of ids.split(',')) {
      const m: Mikro = {}
      MIKRO_KEYS.forEach((k, i) => {
        const f = (felder[i] ?? '').trim()
        if (k === 'zuc' && f === 'kh') m[k] = khVon(id) ?? 0
        else m[k] = Number(f.replace(',', '.')) || 0
      })
      daten.set(id, m)
    }
  }
  for (const [id, ziel] of verweise) {
    const m = daten.get(ziel)
    if (m) daten.set(id, m)
    else console.warn(`Mikro: Verweis ${id} → ${ziel} ohne Daten`)
  }
  return daten
}

/** Claudes Antwort: {"mikro":{"ballaststoffe_g":3, …}} → Mikro (absolute Werte der Portion) */
export function mikroAusClaude(o: unknown): Mikro | undefined {
  if (!o || typeof o !== 'object') return undefined
  const q = o as Record<string, unknown>
  const r: Mikro = {}
  for (const n of NAEHRSTOFFE) {
    const v = q[n.claude] ?? q[n.claude.replace(/_ug$/, '_µg')]
    if (v === null || v === undefined || v === '') continue
    const x = typeof v === 'string' ? Number(v.replace(',', '.')) : Number(v)
    if (Number.isFinite(x) && x >= 0) r[n.key] = x
  }
  return mikroLeer(r) ? undefined : r
}

/** JSON-Vorlage für den Claude-Prompt */
export const CLAUDE_MIKRO_VORLAGE = `{${NAEHRSTOFFE.map((n) => `"${n.claude}":0`).join(',')}}`

/** Open Food Facts: Werte pro 100 g stehen in Gramm (…_100g) */
export function mikroAusOff(n: Record<string, number | string | undefined>): Mikro | undefined {
  const felder: [MikroKey, string[], number][] = [
    ['bal', ['fiber_100g'], 1], ['zuc', ['sugars_100g'], 1], ['sal', ['salt_100g'], 1],
    ['k', ['potassium_100g'], 1000], ['ca', ['calcium_100g'], 1000], ['mg', ['magnesium_100g'], 1000],
    ['fe', ['iron_100g'], 1000], ['zn', ['zinc_100g'], 1000], ['jod', ['iodine_100g'], 1e6],
    ['vA', ['vitamin-a_100g'], 1e6], ['vD', ['vitamin-d_100g'], 1e6], ['vE', ['vitamin-e_100g'], 1000],
    ['vC', ['vitamin-c_100g'], 1000], ['b1', ['vitamin-b1_100g'], 1000], ['b2', ['vitamin-b2_100g'], 1000],
    ['b6', ['vitamin-b6_100g'], 1000], ['fol', ['vitamin-b9_100g', 'folates_100g'], 1e6], ['b12', ['vitamin-b12_100g'], 1e6],
  ]
  const r: Mikro = {}
  for (const [k, namen, f] of felder) {
    for (const name of namen) {
      const v = n[name]
      if (v === undefined || v === '') continue
      const x = Number(v)
      if (Number.isFinite(x) && x >= 0) { r[k] = x * f; break }
    }
  }
  return mikroLeer(r) ? undefined : r
}
