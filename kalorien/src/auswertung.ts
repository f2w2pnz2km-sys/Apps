// Kleine Auswertungen über alle Einträge
import { db, datumKey, summe, type Eintrag } from './db'
import { tagVerschieben, zuDatum } from './ui/format'

/** Tage in Folge mit mindestens einem Eintrag (bis heute; ist heute noch leer, zählt ab gestern) */
export async function serie(): Promise<number> {
  const heute = datumKey()
  const tage = new Set(await db.eintraege.orderBy('datum').uniqueKeys() as string[])
  let d = tage.has(heute) ? heute : tagVerschieben(heute, -1)
  let n = 0
  while (tage.has(d)) {
    n++
    d = tagVerschieben(d, -1)
  }
  return n
}

/** Meistgegessene Lebensmittel im Zeitraum, nach Kalorien sortiert */
export function topLebensmittel(eintraege: Eintrag[], anzahl = 5) {
  const m = new Map<string, { name: string; kcal: number; mal: number }>()
  for (const e of eintraege) {
    const k = e.name.trim().toLowerCase()
    const x = m.get(k) ?? { name: e.name.trim(), kcal: 0, mal: 0 }
    x.kcal += e.kcal
    x.mal++
    m.set(k, x)
  }
  return [...m.values()].sort((a, b) => b.kcal - a.kcal).slice(0, anzahl)
}

export interface EchterVerbrauch {
  kcal: number
  tage: number
  erfassteTage: number
  aenderungKg: number
  schnittKcal: number
}

/** Tatsächlicher Verbrauch aus Essen + Gewichtsverlauf (letzte bis zu 35 Tage).
 *  Braucht mind. 14 Tage zwischen zwei Wiegungen und an ≥ 75 % der Tage Einträge. */
export async function echterVerbrauch(): Promise<EchterVerbrauch | undefined> {
  const heute = datumKey()
  const start = tagVerschieben(heute, -35)
  const gewichte = await db.gewicht.where('datum').between(start, heute, true, true).sortBy('datum')
  if (gewichte.length < 2) return
  const erste = gewichte[0]
  const letzte = gewichte[gewichte.length - 1]
  const tage = Math.round((zuDatum(letzte.datum).getTime() - zuDatum(erste.datum).getTime()) / 864e5)
  if (tage < 14) return
  // Essen von der ersten Wiegung bis zum Tag vor der letzten
  const eintraege = await db.eintraege.where('datum').between(erste.datum, letzte.datum, true, false).toArray()
  const proTag = new Map<string, Eintrag[]>()
  for (const e of eintraege) proTag.set(e.datum, [...(proTag.get(e.datum) ?? []), e])
  const erfassteTage = proTag.size
  if (erfassteTage < tage * 0.75) return
  const schnittKcal = [...proTag.values()].reduce((s, l) => s + summe(l).kcal, 0) / erfassteTage
  // Wiegungen schwanken stark → Schnitt aus je bis zu 3 Werten am Anfang und Ende
  const anfang = gewichte.slice(0, Math.min(3, Math.floor(gewichte.length / 2) || 1))
  const ende = gewichte.slice(-Math.min(3, Math.floor(gewichte.length / 2) || 1))
  const schnitt = (l: { kg: number }[]) => l.reduce((s, w) => s + w.kg, 0) / l.length
  const aenderungKg = schnitt(ende) - schnitt(anfang)
  const kcal = Math.round((schnittKcal - (aenderungKg * 7700) / tage) / 10) * 10
  return { kcal, tage, erfassteTage, aenderungKg: Math.round(aenderungKg * 10) / 10, schnittKcal: Math.round(schnittKcal) }
}
