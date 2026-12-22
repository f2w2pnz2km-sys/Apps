// Wann ist das Zielgewicht erreicht? Aus dem echten Trend der letzten 4 Wochen,
// sonst (zu wenig Wiegungen) als Beispielrechnung mit üblichem Tempo.
import { datumKey, type Gewicht } from './db'
import { gewichtTrend } from './auswertung'
import { tagVerschieben, zuDatum } from './ui/format'

export interface Prognose {
  art: 'erreicht' | 'trend' | 'beispiel' | 'falsche-richtung' | 'unklar'
  /** kg, die noch fehlen (immer positiv) */
  rest: number
  proWoche?: number
  datum?: string
}

const tageZwischen = (a: string, b: string) => Math.round((zuDatum(b).getTime() - zuDatum(a).getTime()) / 864e5)

/** Steigung der Ausgleichsgeraden in kg pro Woche (mind. 4 Wiegungen über 14 Tage) */
export function trendProWoche(werte: Gewicht[], heute = datumKey()): number | undefined {
  const w = werte.filter((x) => x.datum >= tagVerschieben(heute, -28) && x.datum <= heute)
  if (w.length < 4 || tageZwischen(w[0].datum, w[w.length - 1].datum) < 14) return undefined
  const x = w.map((g) => tageZwischen(w[0].datum, g.datum))
  const mx = x.reduce((a, b) => a + b, 0) / x.length
  const my = w.reduce((a, b) => a + b.kg, 0) / w.length
  const oben = w.reduce((s, g, i) => s + (x[i] - mx) * (g.kg - my), 0)
  const unten = x.reduce((s, v) => s + (v - mx) ** 2, 0)
  return (oben / unten) * 7
}

/** Beispiel-Tempo, solange es noch keinen eigenen Trend gibt (kg pro Woche) */
const BEISPIEL = { ab: -0.5, zu: 0.25 }

export function prognose(werte: Gewicht[], zielKg: number, heute = datumKey()): Prognose | undefined {
  if (!zielKg || !werte.length) return undefined
  const trend = gewichtTrend(werte)
  const diff = zielKg - trend[trend.length - 1].trend // negativ = abnehmen
  const rest = Math.round(Math.abs(diff) * 10) / 10
  const start = zielKg - werte[0].kg
  if (rest < 0.2 || (start && Math.sign(start) !== Math.sign(diff))) return { art: 'erreicht', rest }
  const echt = trendProWoche(werte, heute)
  const rate = echt ?? (diff < 0 ? BEISPIEL.ab : BEISPIEL.zu)
  if (Math.abs(rate) < 0.05) return { art: 'unklar', rest, proWoche: rate }
  if (Math.sign(rate) !== Math.sign(diff)) return { art: 'falsche-richtung', rest, proWoche: rate }
  const tage = Math.ceil((diff / rate) * 7)
  if (echt !== undefined && tage > 730) return { art: 'unklar', rest, proWoche: rate }
  return { art: echt === undefined ? 'beispiel' : 'trend', rest, proWoche: rate, datum: tagVerschieben(heute, tage) }
}
