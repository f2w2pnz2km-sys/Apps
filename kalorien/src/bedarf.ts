// Energiebedarf nach Mifflin-St Jeor (1990), gängige Standardformel.
// Ergebnis ist ein Schätzwert; der echte Bedarf zeigt sich am Gewichtsverlauf.
import type { Einstellungen, Geschlecht, Ziel } from './db'

export const AKTIVITAET: { pal: number; titel: string; text: string }[] = [
  { pal: 1.2, titel: 'Kaum aktiv', text: 'Sitzende Arbeit, kaum Sport' },
  { pal: 1.375, titel: 'Leicht aktiv', text: 'Sitzend + 1–3× Sport pro Woche' },
  { pal: 1.55, titel: 'Mäßig aktiv', text: 'Viel stehen/gehen oder 3–5× Sport' },
  { pal: 1.725, titel: 'Sehr aktiv', text: 'Körperliche Arbeit oder täglich Sport' },
  { pal: 1.9, titel: 'Extrem aktiv', text: 'Schwere körperliche Arbeit + Sport' },
]

export const ZIELE: { wert: Ziel; titel: string; text: string; kcal: number }[] = [
  { wert: 'abnehmen', titel: 'Abnehmen', text: '−500 kcal/Tag ≈ −0,5 kg/Woche', kcal: -500 },
  { wert: 'halten', titel: 'Halten', text: 'Gewicht stabil halten', kcal: 0 },
  { wert: 'zunehmen', titel: 'Zunehmen', text: '+300 kcal/Tag, langsamer Aufbau', kcal: 300 },
]

/** kcal pro Tag, die das Ziel vom Verbrauch abzieht bzw. dazugibt */
export function zielDelta(p: { ziel: Ziel }): number {
  return ZIELE.find((z) => z.wert === p.ziel)?.kcal ?? 0
}

export function alter(geburtsdatum: string, heute = new Date()): number {
  const [y, m, d] = geburtsdatum.split('-').map(Number)
  if (!y || !m || !d) return 0
  let a = heute.getFullYear() - y
  if (heute.getMonth() + 1 < m || (heute.getMonth() + 1 === m && heute.getDate() < d)) a--
  return a
}

export interface Bedarf {
  alter: number
  bmi: number
  bmiText: string
  grundumsatz: number
  gesamtumsatz: number
  kcal: number
  eiweiss_g: number
  fett_g: number
  kohlenhydrate_g: number
  wasser_ml: number
}

export function profilVollstaendig(e: Pick<Einstellungen, 'geschlecht' | 'groesse_cm' | 'gewicht_kg' | 'geburtsdatum'>) {
  return !!e.geschlecht && e.groesse_cm > 100 && e.gewicht_kg > 30 && alter(e.geburtsdatum) >= 14
}

export function berechneBedarf(p: {
  geschlecht: Geschlecht; groesse_cm: number; gewicht_kg: number; geburtsdatum: string; aktivitaet: number; ziel: Ziel
}): Bedarf {
  const a = alter(p.geburtsdatum)
  const kg = p.gewicht_kg
  const grund = 10 * kg + 6.25 * p.groesse_cm - 5 * a + (p.geschlecht === 'w' ? -161 : 5)
  const gesamt = grund * p.aktivitaet
  const delta = zielDelta(p)
  // nie unter den Grundumsatz gehen
  const kcal = Math.max(Math.round(grund), Math.round((gesamt + delta) / 10) * 10)
  // Eiweiß 1,8 g/kg (beim Abnehmen 2,0 g/kg), Fett 30 % der Energie, Rest Kohlenhydrate
  const eiweiss = Math.round(kg * (p.ziel === 'abnehmen' ? 2.0 : 1.8))
  const fett = Math.round((kcal * 0.3) / 9)
  const kh = Math.max(0, Math.round((kcal - eiweiss * 4 - fett * 9) / 4))
  const bmi = kg / (p.groesse_cm / 100) ** 2
  const bmiText = bmi < 18.5 ? 'Untergewicht' : bmi < 25 ? 'Normalgewicht' : bmi < 30 ? 'Übergewicht' : 'Adipositas'
  return {
    alter: a,
    bmi: Math.round(bmi * 10) / 10,
    bmiText,
    grundumsatz: Math.round(grund),
    gesamtumsatz: Math.round(gesamt),
    kcal,
    eiweiss_g: eiweiss,
    fett_g: fett,
    kohlenhydrate_g: kh,
    wasser_ml: Math.round((kg * 35) / 100) * 100,
  }
}

/** Ziele aus dem Profil übernehmen (wenn „automatisch“ an ist) */
export function mitBerechnetenZielen(e: Einstellungen): Einstellungen {
  if (!e.ziele_auto || !profilVollstaendig(e)) return e
  const b = berechneBedarf(e)
  return { ...e, kcal_ziel: b.kcal, eiweiss_ziel_g: b.eiweiss_g, kohlenhydrate_ziel_g: b.kohlenhydrate_g, fett_ziel_g: b.fett_g, wasser_ziel_ml: e.wasser_eigen ? e.wasser_ziel_ml : b.wasser_ml }
}
