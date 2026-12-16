// Lebensmittel-Suche wie in den großen Kalorien-Apps: Name, Synonyme, Wortanfänge,
// Tippfehler, eigene und häufige Lebensmittel zuerst.
import { LEBENSMITTEL, type Lebensmittel } from './lebensmittel'
import { levenshtein, norm } from './text'

interface Eintrag {
  lm: Lebensmittel
  name: string // normalisiert
  woerter: string[] // alle Wörter aus Name + Synonymen
  phrasen: string[] // Name + Synonyme normalisiert
  extra: number // Bonus (eigene/gelernte)
}

export interface Treffer {
  lm: Lebensmittel
  punkte: number
  /** gefunden über dieses Synonym (wenn nicht über den Namen) */
  ueber?: string
}

function eintragAus(lm: Lebensmittel, extra = 0): Eintrag {
  const phrasen = [lm.name, ...lm.syn].map(norm).filter(Boolean)
  const woerter = [...new Set(phrasen.flatMap((p) => p.split(' ')))]
  return { lm, name: phrasen[0], woerter, phrasen, extra }
}

const BASIS = LEBENSMITTEL.map((lm) => eintragAus(lm))

/** Punkte für ein Suchwort gegen einen Eintrag (0 = passt nicht) */
function wortPunkte(q: string, e: Eintrag): { p: number; ueber?: string } {
  let best = { p: 0, ueber: undefined as string | undefined }
  const nimm = (p: number, ueber?: string) => { if (p > best.p) best = { p, ueber } }
  e.phrasen.forEach((ph, i) => {
    const istName = i === 0
    const bonus = istName ? 8 : 0
    if (ph === q) nimm(100 + bonus, istName ? undefined : ph)
    else if (ph.startsWith(q)) nimm(80 + bonus - Math.min(10, ph.length - q.length), istName ? undefined : ph)
    else if (ph.split(' ').some((w) => w.startsWith(q))) nimm(65 + bonus, istName ? undefined : ph)
    else if (q.length >= 3 && ph.replace(/ /g, '').includes(q)) nimm(45 + bonus, istName ? undefined : ph)
  })
  if (!best.p && q.length >= 4) {
    // Tippfehler: 1 Fehler bei kurzen, 2 bei langen Wörtern (Präfix-Vergleich)
    const max = q.length >= 7 ? 2 : 1
    for (const w of e.woerter) {
      const d = levenshtein(q, w.slice(0, q.length + 1), max)
      if (d <= max) { best = { p: 35 - d * 5, ueber: undefined }; break }
    }
  }
  return best
}

export function suchen(text: string, extra: Lebensmittel[] = [], haeufig: Map<string, number> = new Map(), anzahl = 30): Treffer[] {
  const q = norm(text)
  if (!q) return []
  const teile = q.split(' ').filter((w) => w.length > 1 || /\d/.test(w))
  if (!teile.length) return []
  const alle = [...extra.map((lm) => eintragAus(lm, 25)), ...BASIS]
  const ergebnis: Treffer[] = []
  const gesehen = new Set<string>()
  for (const e of alle) {
    const key = e.name
    let summe = 0
    let ueber: string | undefined
    for (const t of teile) {
      const w = wortPunkte(t, e)
      if (!w.p) { summe = 0; break } // jedes Suchwort muss passen
      summe += w.p
      ueber ??= w.ueber
    }
    if (!summe) continue
    // ganze Eingabe als Phrase: extra Punkte
    if (teile.length > 1 && e.phrasen.some((p) => p.startsWith(q))) summe += 40
    summe = summe / teile.length + e.extra + Math.min(20, (haeufig.get(e.lm.name.toLowerCase()) ?? 0) * 4)
    // kürzere Namen zuerst (allgemeiner Treffer vor Spezialfall)
    summe -= Math.min(8, e.name.length / 6)
    if (gesehen.has(key)) continue
    gesehen.add(key)
    ergebnis.push({ lm: e.lm, punkte: summe, ueber })
  }
  return ergebnis.sort((a, b) => b.punkte - a.punkte).slice(0, anzahl)
}

/** Nährwerte für eine Menge */
export function naehrwerte(lm: Lebensmittel, g: number) {
  const f = g / 100
  const r = (x: number) => Math.round(x * f * 10) / 10
  return { kcal: Math.round(lm.kcal * f), eiweiss_g: r(lm.eiweiss), kohlenhydrate_g: r(lm.kh), fett_g: r(lm.fett) }
}

/** Alle sinnvollen Portionsgrößen eines Lebensmittels (für die Mengenauswahl) */
export function portionsAuswahl(lm: Lebensmittel): { name: string; g: number }[] {
  const e = lm.getraenk ? 'ml' : 'g'
  const liste: { name: string; g: number }[] = [{ name: `Portion (${lm.portion} ${e})`, g: lm.portion }]
  if (lm.stueck && lm.stueck !== lm.portion) liste.push({ name: `Stück (${lm.stueck} ${e})`, g: lm.stueck })
  for (const p of lm.portionen ?? []) if (!liste.some((x) => x.g === p.g && x.name.startsWith(p.name))) liste.push({ name: `${p.name} (${p.g} ${e})`, g: p.g })
  // Getränke: übliche Größen zum schnellen Antippen
  const groessen = !lm.getraenk ? [] : lm.portion <= 50 ? [20, 40] : [200, 250, 330, 500, 1000]
  for (const g of groessen) if (!liste.some((x) => x.g === g)) liste.push({ name: g >= 1000 ? `${g / 1000} l` : `${g} ml`, g })
  if (!lm.getraenk || !liste.some((x) => x.g === 100)) liste.push({ name: `100 ${e}`, g: 100 })
  return liste
}

/** Haushalts-Einheiten für jedes Lebensmittel: Scheibe, Handvoll, EL, TL, Glas, Teller (Richtwerte) */
export function weitereEinheiten(lm: Lebensmittel): { name: string; g: number }[] {
  const e = lm.getraenk ? 'ml' : 'g'
  const scheibe = lm.portionen?.find((p) => /scheibe/i.test(p.name))?.g ?? (lm.stueck && lm.stueck <= 60 ? lm.stueck : 30)
  const liste = lm.getraenk
    ? [{ name: 'EL', g: 15 }, { name: 'TL', g: 5 }, { name: 'Glas', g: 200 }, { name: 'Tasse', g: 150 }]
    : [{ name: 'Scheibe', g: scheibe }, { name: 'Handvoll', g: 30 }, { name: 'EL', g: 15 }, { name: 'TL', g: 5 }, { name: 'Glas', g: 200 }, { name: 'Teller', g: 300 }]
  return liste.map((x) => ({ name: `${x.name} (${x.g} ${e})`, g: x.g }))
}
