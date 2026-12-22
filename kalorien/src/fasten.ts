// Fasten-Uhr: läuft von selbst ab dem letzten Eintrag mit Kalorien (kein Start-Knopf nötig)
import { db, type Eintrag } from './db'

const H = 3600_000
/** Bis hierhin gilt etwas als „nichts“ (schwarzer Kaffee, Wasser, Light-Getränk) */
const KCAL_FREI = 10

export interface FastenStand {
  /** Zeitpunkt der letzten Mahlzeit */
  letzte: number
  /** Zeitpunkt, an dem das Fasten-Ziel erreicht ist */
  ziel: number
}

export function fastenStand(eintraege: Pick<Eintrag, 'zeitpunkt' | 'kcal'>[], stunden: number, jetzt: number): FastenStand | undefined {
  const z = eintraege.filter((e) => e.kcal > KCAL_FREI && e.zeitpunkt <= jetzt).map((e) => e.zeitpunkt).sort((a, b) => b - a)
  if (!z.length || jetzt - z[0] > 36 * H) return undefined
  return { letzte: z[0], ziel: z[0] + stunden * H }
}

export async function letzteEintraege(jetzt = Date.now()) {
  return db.eintraege.where('zeitpunkt').above(jetzt - 60 * H).toArray()
}

export function dauerText(ms: number): string {
  const min = Math.max(0, Math.floor(ms / 60_000))
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')} min`
}
