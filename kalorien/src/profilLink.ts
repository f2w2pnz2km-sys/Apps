// Profil per Link übernehmen: …/kalorien/#profil=<m/w>,<cm>,<kg>,<JJJJ-MM-TT>,<Aktivität>,<abnehmen/halten/zunehmen>
// Die Daten stehen nur im Link auf deinem Gerät – nicht im Code.
import { db, datumKey, ladeEinstellungen, type Einstellungen } from './db'
import { mitBerechnetenZielen, profilVollstaendig } from './bedarf'

export function profilLinkErstellen(e: Einstellungen): string {
  const basis = location.href.split('#')[0]
  return `${basis}#profil=${[e.geschlecht, e.groesse_cm, e.gewicht_kg, e.geburtsdatum, e.aktivitaet, e.ziel].join(',')}`
}

/** Liest #profil=… und speichert es. Gibt true zurück, wenn übernommen. */
export async function profilAusLink(): Promise<boolean> {
  const m = location.hash.match(/profil=([^&]+)/)
  if (!m) return false
  history.replaceState(null, '', location.pathname + location.search)
  const [g, cm, kg, geb, pal, ziel] = decodeURIComponent(m[1]).split(',')
  const alt = await ladeEinstellungen()
  const neu: Einstellungen = {
    ...alt,
    geschlecht: g === 'w' ? 'w' : g === 'm' ? 'm' : alt.geschlecht,
    groesse_cm: Number(cm) || alt.groesse_cm,
    gewicht_kg: Number(kg) || alt.gewicht_kg,
    geburtsdatum: /^\d{4}-\d{2}-\d{2}$/.test(geb ?? '') ? geb : alt.geburtsdatum,
    aktivitaet: Number(pal) >= 1.1 && Number(pal) <= 2.2 ? Number(pal) : alt.aktivitaet,
    ziel: ziel === 'abnehmen' || ziel === 'zunehmen' || ziel === 'halten' ? ziel : alt.ziel,
  }
  if (!profilVollstaendig(neu)) return false
  neu.profil_fertig = true
  await db.einstellungen.put(mitBerechnetenZielen(neu))
  if (!(await db.gewicht.count())) await db.gewicht.put({ datum: datumKey(), kg: neu.gewicht_kg })
  return true
}
