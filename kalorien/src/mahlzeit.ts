// Mahlzeit-Typ nach Uhrzeit und übliche Uhrzeiten (aus den Einstellungen)
import { STANDARD_EINSTELLUNGEN, type Einstellungen, type MahlzeitTyp } from './db'
import { zuDatum } from './ui/format'

type Uhrzeiten = Einstellungen['uhrzeiten']
const min = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return (h || 0) * 60 + (m || 0)
}

/** Typ nach Uhrzeit: Frühstück bis zur Mitte zwischen Frühstück und Mittag, Mittag bis 2,5 h danach,
 *  Abend ab 1,5 h vor bis 3 h nach der Abendessen-Zeit, sonst Snack */
export function typNachUhrzeit(u: Uhrzeiten = STANDARD_EINSTELLUNGEN.uhrzeiten, jetzt = new Date()): Exclude<MahlzeitTyp, 'Getränk'> {
  const t = jetzt.getHours() * 60 + jetzt.getMinutes()
  const f = min(u.Frühstück), m = min(u.Mittag), a = min(u.Abend)
  if (t >= f - 180 && t < (f + m) / 2) return 'Frühstück'
  if (t >= (f + m) / 2 && t < m + 150) return 'Mittag'
  if (t >= a - 90 && t < a + 180) return 'Abend'
  return 'Snack'
}

/** Zeitpunkt für einen Eintrag: heute jetzt, an anderen Tagen die übliche Uhrzeit */
export function zeitpunktFuer(tag: string, typ: MahlzeitTyp, u: Uhrzeiten = STANDARD_EINSTELLUNGEN.uhrzeiten, heute: string): number {
  if (tag === heute) return Date.now()
  const d = zuDatum(tag)
  const hhmm = typ === 'Getränk' ? '12:00' : u[typ]
  const [h, mm] = hhmm.split(':').map(Number)
  d.setHours(h || 12, mm || 0)
  return d.getTime()
}
