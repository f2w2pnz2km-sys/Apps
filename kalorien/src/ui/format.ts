import { datumKey } from '../db'

/** Zahl deutsch formatieren: 2860 → „2.860“, 2,5 → „2,5“ */
export function fmt(n: number, stellen = 0): string {
  return n.toLocaleString('de-DE', { minimumFractionDigits: 0, maximumFractionDigits: stellen })
}

export function zuDatum(tag: string): Date {
  const [y, m, d] = tag.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function tagVerschieben(tag: string, d: number): string {
  const x = zuDatum(tag)
  x.setDate(x.getDate() + d)
  return datumKey(x)
}

export function tagTitel(tag: string): string {
  const heute = datumKey()
  if (tag === heute) return 'Heute'
  if (tag === tagVerschieben(heute, -1)) return 'Gestern'
  return zuDatum(tag).toLocaleDateString('de-DE', { weekday: 'long' })
}

export function tagUnterzeile(tag: string): string {
  return zuDatum(tag).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
}

/** Erster Tag der Woche (Montag oder Sonntag), in der `tag` liegt */
export function wochenStart(tag: string, start: 'mo' | 'so' = 'mo'): string {
  const d = zuDatum(tag)
  const wt = start === 'so' ? d.getDay() : (d.getDay() + 6) % 7 // erster Tag = 0
  d.setDate(d.getDate() - wt)
  return datumKey(d)
}

/** ISO-Kalenderwoche */
export function kalenderwoche(tag: string): number {
  const d = zuDatum(tag)
  d.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7))
  const jan4 = new Date(d.getFullYear(), 0, 4)
  return 1 + Math.round(((d.getTime() - jan4.getTime()) / 864e5 - 3 + ((jan4.getDay() + 6) % 7)) / 7)
}

/** Mikronährstoff-Zahl: kleine Werte mit Nachkommastellen */
export function mikroZahl(v: number) {
  return v >= 100 ? fmt(v) : v >= 10 ? fmt(v, 1) : fmt(v, v >= 1 ? 1 : 2)
}

/** Wie viele Striche der Trink-Anzeige sind voll? Ganze Gläser; bei sehr vielen Gläsern anteilig zum Ziel. */
export function volleGlaeser(getrunken: number, glasMl: number, zielMl: number, striche: number): number {
  if (getrunken >= zielMl) return striche
  const n = zielMl / glasMl > striche + 0.5 ? (getrunken / zielMl) * striche : getrunken / glasMl
  return Math.min(striche, Math.floor(n + 0.01))
}
