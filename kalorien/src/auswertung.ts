// Kleine Auswertungen über alle Einträge
import { db, datumKey, summe, type Eintrag, type Einstellungen, type Gewicht } from './db'
import { berechneBedarf, profilVollstaendig, ZIELE } from './bedarf'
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
  // Ausgelassene Tage machen nichts kaputt: gerechnet wird mit dem Schnitt der erfassten Tage
  if (erfassteTage < tage * 0.6) return
  const schnittKcal = [...proTag.values()].reduce((s, l) => s + summe(l).kcal, 0) / erfassteTage
  // Wiegungen schwanken stark → mit der geglätteten Trendlinie rechnen (Vorlauf von bis zu 2 Wochen)
  const vorlauf = await db.gewicht.where('datum').between(tagVerschieben(start, -14), heute, true, true).sortBy('datum')
  const trend = new Map(gewichtTrend(vorlauf).map((t) => [t.datum, t.trend]))
  const aenderungKg = (trend.get(letzte.datum) ?? letzte.kg) - (trend.get(erste.datum) ?? erste.kg)
  const kcal = Math.round((schnittKcal - (aenderungKg * 7700) / tage) / 10) * 10
  return { kcal, tage, erfassteTage, aenderungKg: Math.round(aenderungKg * 10) / 10, schnittKcal: Math.round(schnittKcal) }
}

/** Geglättete Gewichts-Trendlinie (gleitender Schnitt, ca. 10 % pro Tag) – Wasser-Schwankungen fallen raus */
export function gewichtTrend(werte: Gewicht[]): { datum: string; kg: number; trend: number }[] {
  const aus: { datum: string; kg: number; trend: number }[] = []
  let t: number | undefined
  let vorher: string | undefined
  for (const w of werte) {
    if (t === undefined || !vorher) t = w.kg
    else {
      const tage = Math.max(1, Math.round((zuDatum(w.datum).getTime() - zuDatum(vorher).getTime()) / 864e5))
      t = t + (1 - 0.9 ** tage) * (w.kg - t)
    }
    vorher = w.datum
    aus.push({ datum: w.datum, kg: w.kg, trend: Math.round(t * 100) / 100 })
  }
  return aus
}

/** Neue Tagesziele aus dem echten Verbrauch (Ziel-Plus/Minus bleibt, nie unter Grundumsatz) */
export function zieleAusVerbrauch(e: Einstellungen, verbrauch: number) {
  const delta = ZIELE.find((z) => z.wert === e.ziel)?.kcal ?? 0
  const b = profilVollstaendig(e) ? berechneBedarf(e) : undefined
  const kcal = Math.round(Math.max(b?.grundumsatz ?? 1200, verbrauch + delta) / 10) * 10
  const eiweiss = b?.eiweiss_g ?? e.eiweiss_ziel_g
  const fett = Math.round((kcal * 0.3) / 9)
  return {
    kcal_ziel: kcal, eiweiss_ziel_g: eiweiss, fett_ziel_g: fett,
    kohlenhydrate_ziel_g: Math.max(0, Math.round((kcal - eiweiss * 4 - fett * 9) / 4)),
  }
}

/** Wochen-Check-in fällig? Höchstens alle 7 Tage, nur wenn sich das Ziel spürbar ändert */
const CHECKIN_KEY = 'snapkcal-checkin'
export function checkinFaellig(e: Einstellungen, verbrauch?: EchterVerbrauch): ReturnType<typeof zieleAusVerbrauch> | undefined {
  if (!verbrauch) return
  const zuletzt = localStorage.getItem(CHECKIN_KEY)
  if (zuletzt && tagVerschieben(zuletzt, 7) > datumKey()) return
  const neu = zieleAusVerbrauch(e, verbrauch.kcal)
  if (Math.abs(neu.kcal_ziel - e.kcal_ziel) < 50) return
  return neu
}
export const checkinErledigt = () => localStorage.setItem(CHECKIN_KEY, datumKey())
