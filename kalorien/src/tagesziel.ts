// Kalorien für einen Tag: Bereich („von – bis“) oder genaues Ziel mit Wochen-Budget
import { summe, type Einstellungen, type Eintrag } from './db'
import { tagVerschieben } from './ui/format'

const rund10 = (n: number) => Math.round(n / 10) * 10

export interface Bereich { von: number; bis: number }

/** Eingestellter Kalorienbereich (undefined = aus oder unsinnige Werte) */
export function bereich(e: Pick<Einstellungen, 'bereich_an' | 'bereich_von' | 'bereich_bis'>): Bereich | undefined {
  return e.bereich_an && e.bereich_von >= 1000 && e.bereich_bis > e.bereich_von ? { von: e.bereich_von, bis: e.bereich_bis } : undefined
}

export interface TagesZiel {
  kcal: number
  /** Ausgleich aus dem Wochen-Budget */
  ausgleich: number
  /** Kohlenhydrate wandern mit, damit Makros und Kalorien zusammenpassen */
  kohlenhydrate_g: number
  /** vergangene Tage der Woche ohne Einträge – zählen neutral */
  leereTage: number
}

export function zielFuerTag(e: Einstellungen, tag: string, woStart: string, wocheVorher: Eintrag[]): TagesZiel {
  const b = bereich(e)
  let kcal = b ? (b.von + b.bis) / 2 : e.kcal_ziel
  let ausgleich = 0
  let leereTage = 0
  if (e.wochen_budget && !b) {
    let uebrig = 0
    let n = 0
    for (let d = woStart; d < tag; d = tagVerschieben(d, 1)) {
      n++
      const l = wocheVorher.filter((x) => x.datum === d)
      // Nichts eingetragen heißt nicht „nichts gegessen“ → neutral
      if (!l.length) { leereTage++; continue }
      uebrig += e.kcal_ziel - summe(l).kcal
    }
    ausgleich = rund10(Math.min(kcal * 0.3, Math.max(kcal * -0.3, uebrig / Math.max(1, 7 - n))))
    kcal += ausgleich
  }
  return { kcal, ausgleich, leereTage, kohlenhydrate_g: Math.max(0, Math.round(e.kohlenhydrate_ziel_g + (kcal - e.kcal_ziel) / 4)) }
}
