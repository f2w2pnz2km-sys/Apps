// Wiegen: Gewicht speichern, nächster Termin, Kalender-Erinnerung
import { db, datumKey, ladeEinstellungen, type Einstellungen } from './db'
import { mitBerechnetenZielen } from './bedarf'
import { icsWiegen } from './erinnerung'
import { herunterladen } from './sicherung'
import { tagVerschieben, zuDatum } from './ui/format'
import { toast } from './ui/toast'

export const kgGueltig = (kg: number) => kg > 30 && kg < 300

/** Heutiges Gewicht speichern und ins Profil übernehmen */
export async function gewichtSpeichern(kg: number): Promise<void> {
  await db.gewicht.put({ datum: datumKey(), kg })
  await db.einstellungen.put(mitBerechnetenZielen({ ...(await ladeEinstellungen()), gewicht_kg: kg }))
}

/** Tag der nächsten Wiegung (überfällig = heute; undefined = Erinnerung aus) */
export function naechstesWiegen(letzte: string | undefined, alle: number, heute = datumKey()): string | undefined {
  if (!alle) return undefined
  if (!letzte) return heute
  const d = tagVerschieben(letzte, alle)
  return d < heute ? heute : d
}

export function wiegeTagKurz(tag: string, heute = datumKey()): string {
  if (tag === heute) return 'heute'
  if (tag === tagVerschieben(heute, 1)) return 'morgen früh'
  return zuDatum(tag).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short' })
}

export function wiegenInKalender(e: Einstellungen, naechste: string) {
  // Ist die Uhrzeit heute schon vorbei, startet die Reihe beim nächsten Mal
  const [h, m] = e.wiegen_zeit.split(':').map(Number)
  const d = new Date()
  const vorbei = naechste === datumKey() && d.getHours() * 60 + d.getMinutes() >= h * 60 + m
  const start = vorbei ? tagVerschieben(naechste, e.wiegen_alle) : naechste
  herunterladen(icsWiegen(start, e.wiegen_zeit, e.wiegen_alle, location.href.split('#')[0]), 'text/calendar;charset=utf-8', 'snapkcal-wiegen.ics')
  toast('Kalender-Datei geladen – öffnen und hinzufügen')
}
