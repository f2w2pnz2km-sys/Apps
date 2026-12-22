// Wie lange ist die letzte Mahlzeit her? (läuft von selbst ab dem letzten Eintrag mit Kalorien)
import { db, type Eintrag } from './db'

const H = 3600_000
/** Bis hierhin gilt etwas als „nichts“ (schwarzer Kaffee, Wasser, Light-Getränk) */
const KCAL_FREI = 10

export function letzteMahlzeit(eintraege: Pick<Eintrag, 'zeitpunkt' | 'kcal'>[], jetzt: number): number | undefined {
  const z = Math.max(0, ...eintraege.filter((e) => e.kcal > KCAL_FREI && e.zeitpunkt <= jetzt).map((e) => e.zeitpunkt))
  return z && jetzt - z <= 48 * H ? z : undefined
}

export async function letzteEintraege(jetzt = Date.now()) {
  return db.eintraege.where('zeitpunkt').above(jetzt - 49 * H).toArray()
}

export function dauerText(ms: number): string {
  const min = Math.max(0, Math.floor(ms / 60_000))
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')} min`
}
