// Text-Erkennung: „2 Brötchen mit Käse, große Cola“ → Lebensmittel + Mengen
import { LEBENSMITTEL, type Lebensmittel } from './lebensmittel'
import type { Mikro } from '../mikro'

export interface Komponente {
  lmId: string
  name: string
  menge: number // g bzw. ml
  /** g/ml, oder % bei Schnelleinträgen (100 % = eingegebene Werte) */
  einheit: 'g' | 'ml' | '%'
  kcal: number
  eiweiss_g: number
  kohlenhydrate_g: number
  fett_g: number
  /** Menge wurde ausdrücklich angegeben (Zahl, Einheit oder Größe) */
  explizit: boolean
  /** Steckt schon in einem anderen Bestandteil (z. B. Sauce im Döner) */
  enthalten?: boolean
  /** Nährwerte pro 100 g/ml, damit sich die Menge später ändern lässt */
  pro100: { kcal: number; eiweiss: number; kh: number; fett: number }
  /** Mikronährstoffe pro 100 g/ml (fehlt = unbekannt) */
  mikro100?: Mikro
  /** Alkohol in Vol-% (fehlt = aus der Datenbank) */
  vol?: number
}

export interface TextErgebnis {
  komponenten: Komponente[]
  unbekannt: string[]
  summe: { kcal: number; eiweiss_g: number; kohlenhydrate_g: number; fett_g: number }
  sicherheit: 'hoch' | 'mittel' | 'niedrig'
}

export function norm(s: string): string {
  return s
    .toLowerCase()
    .replace(/ß/g, 'ss').replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[-–_/'"„“”]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

// ── Index ────────────────────────────────────────────────────────
interface Index {
  phrasen: Map<string, Lebensmittel> // normalisierte Phrase → Lebensmittel
  einzelwoerter: string[] // für unscharfe Suche
  maxWoerter: number
}

function stamm(w: string): string[] {
  // einfache deutsche Pluralformen
  const v = [w]
  for (const end of ['en', 'n', 'e', 's', 'er', 'es']) if (w.length > end.length + 3 && w.endsWith(end)) v.push(w.slice(0, -end.length))
  return v
}

/** Oberbegriff je Lebensmittel: „Kräutersauce“ zählt bei „Döner mit Kräutersauce“ als „sauce“ (enthalten) */
const OBER = (() => {
  const syn = new Map<string, string>()
  const m = new Map<string, string>()
  for (const l of LEBENSMITTEL) {
    const n = norm(l.name)
    const alt = syn.get(n)
    if (alt && alt !== l.id) m.set(l.id, alt)
    for (const x of l.syn) if (!syn.has(norm(x))) syn.set(norm(x), l.id)
  }
  return m
})()
const istEnthalten = (vorher: Lebensmittel | undefined, lm: Lebensmittel) =>
  !!vorher?.enthaelt && (vorher.enthaelt.includes(lm.id) || vorher.enthaelt.includes(OBER.get(lm.id) ?? ''))

export function baueIndex(extra: Lebensmittel[] = []): Index {
  const phrasen = new Map<string, Lebensmittel>()
  const add = (p: string, l: Lebensmittel, ueberschreiben = false) => {
    const n = norm(p)
    if (!n) return
    if (ueberschreiben || !phrasen.has(n)) phrasen.set(n, l)
  }
  // Synonyme zuerst, dann überschreiben echte Namen sie („Snickers“ ist ein eigener Eintrag,
  // nicht nur ein Synonym von „Schokoriegel“). Unter Namen gilt: der erste gewinnt.
  for (const l of LEBENSMITTEL) l.syn.forEach((s) => add(s, l))
  const namen = new Set<string>()
  for (const l of LEBENSMITTEL) {
    const n = norm(l.name)
    if (namen.has(n)) continue
    namen.add(n)
    add(l.name, l, true)
  }
  // eigene Lebensmittel/Favoriten haben Vorrang
  for (const l of extra) {
    add(l.name, l, true)
    l.syn.forEach((s) => add(s, l, true))
  }
  let maxWoerter = 1
  const einzel = new Set<string>()
  for (const k of phrasen.keys()) {
    const n = k.split(' ').length
    maxWoerter = Math.max(maxWoerter, n)
    if (n === 1 && k.length >= 4) einzel.add(k)
  }
  return { phrasen, einzelwoerter: [...einzel], maxWoerter: Math.min(maxWoerter, 5) }
}

export function levenshtein(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]
    let best = i
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
      best = Math.min(best, cur[j])
    }
    if (best > max) return max + 1
    prev = cur
  }
  return prev[b.length]
}

function finde(index: Index, woerter: string[], start: number): { lm: Lebensmittel; laenge: number } | undefined {
  // längste exakte Phrase zuerst (auch mit Plural-Stamm am letzten Wort)
  for (let n = Math.min(index.maxWoerter, woerter.length - start); n >= 1; n--) {
    const teile = woerter.slice(start, start + n)
    if (VERBINDER.has(teile[0]) || VERBINDER.has(teile[n - 1])) continue
    const kopf = teile.slice(0, -1).join(' ')
    for (const s of stamm(teile[n - 1])) {
      const p = (kopf ? kopf + ' ' : '') + s
      const lm = index.phrasen.get(p)
      if (lm) return { lm, laenge: n }
    }
  }
  // getrennt geschrieben: „Falafel Teller“ → „falafelteller“
  if (woerter[start + 1] && !VERBINDER.has(woerter[start + 1])) {
    for (const s of stamm(woerter[start + 1])) {
      const lm = index.phrasen.get(woerter[start] + s)
      if (lm) return { lm, laenge: 2 }
    }
  }
  // unscharf: Tippfehler in einem Wort
  const w = woerter[start]
  if (w.length >= 4 && !FUELL.has(w) && !VERBINDER.has(w)) {
    const max = w.length >= 8 ? 2 : 1
    let best: { k: string; d: number } | undefined
    for (const k of index.einzelwoerter) {
      const d = levenshtein(w, k, max)
      if (d <= max && (!best || d < best.d)) best = { k, d }
    }
    if (best) return { lm: index.phrasen.get(best.k)!, laenge: 1 }
    // Komposita: „Hähnchenbrustfilet“ enthält „haehnchenbrust“
    // Bewertung: lange Teile sind aussagekräftiger, das Wortende (Grundwort) bekommt einen Bonus
    let teil: { k: string; lm: Lebensmittel; punkte: number } | undefined
    for (const [k, lm] of index.phrasen) {
      if (k.includes(' ') || k.length < 3 || k === w) continue
      const ende = w.endsWith(k)
      if (!ende && (k.length < 5 || !w.includes(k))) continue
      const punkte = k.length + (ende ? 3 : 0)
      if (!teil || punkte > teil.punkte) teil = { k, lm, punkte }
    }
    if (teil) return { lm: teil.lm, laenge: 1 }
  }
  return undefined
}

// ── Mengen, Einheiten, Größen ────────────────────────────────────
const ZAHLWOERTER: Record<string, number> = {
  ein: 1, eine: 1, einen: 1, einem: 1, einer: 1, eins: 1, zwei: 2, drei: 3, vier: 4, fuenf: 5, sechs: 6,
  sieben: 7, acht: 8, neun: 9, zehn: 10, elf: 11, zwoelf: 12, paar: 2, halb: 0.5, halbe: 0.5, halben: 0.5,
  halbes: 0.5, halber: 0.5, viertel: 0.25, dreiviertel: 0.75, anderthalb: 1.5, eineinhalb: 1.5,
}
type EinheitArt = 'g' | 'ml' | 'stueck' | 'portion' | 'behaelter'
const EINHEITEN: Record<string, { art: EinheitArt; wert: number }> = {
  g: { art: 'g', wert: 1 }, gr: { art: 'g', wert: 1 }, gramm: { art: 'g', wert: 1 }, kg: { art: 'g', wert: 1000 },
  ml: { art: 'ml', wert: 1 }, cl: { art: 'ml', wert: 10 }, l: { art: 'ml', wert: 1000 }, liter: { art: 'ml', wert: 1000 },
  ltr: { art: 'ml', wert: 1000 }, mass: { art: 'ml', wert: 1000 },
  stueck: { art: 'stueck', wert: 1 }, stk: { art: 'stueck', wert: 1 }, stuecke: { art: 'stueck', wert: 1 },
  scheibe: { art: 'stueck', wert: 1 }, scheiben: { art: 'stueck', wert: 1 }, kugel: { art: 'stueck', wert: 1 },
  kugeln: { art: 'stueck', wert: 1 }, riegel: { art: 'stueck', wert: 1 }, stange: { art: 'stueck', wert: 1 },
  el: { art: 'g', wert: 15 }, essloeffel: { art: 'g', wert: 15 }, tl: { art: 'g', wert: 5 }, teeloeffel: { art: 'g', wert: 5 },
  handvoll: { art: 'g', wert: 30 }, prise: { art: 'g', wert: 1 },
  shot: { art: 'stueck', wert: 1 }, shots: { art: 'stueck', wert: 1 },
  scoop: { art: 'stueck', wert: 1 }, scoops: { art: 'stueck', wert: 1 }, messloeffel: { art: 'stueck', wert: 1 },
  portion: { art: 'portion', wert: 1 }, portionen: { art: 'portion', wert: 1 }, teller: { art: 'portion', wert: 1 },
  schuessel: { art: 'portion', wert: 1 }, schale: { art: 'portion', wert: 1 }, packung: { art: 'portion', wert: 1 },
  tuete: { art: 'portion', wert: 1 }, becher: { art: 'behaelter', wert: 250 },
  glas: { art: 'behaelter', wert: 200 }, glaeser: { art: 'behaelter', wert: 200 }, tasse: { art: 'behaelter', wert: 200 },
  tassen: { art: 'behaelter', wert: 200 }, pott: { art: 'behaelter', wert: 300 }, dose: { art: 'behaelter', wert: 330 },
  dosen: { art: 'behaelter', wert: 330 }, flasche: { art: 'behaelter', wert: 500 }, flaschen: { art: 'behaelter', wert: 500 },
}
const GROESSEN: Record<string, number> = {
  mini: 0.5, klein: 0.7, kleine: 0.7, kleiner: 0.7, kleines: 0.7, kleinen: 0.7,
  mittel: 1, mittlere: 1, mittlerer: 1, mittleren: 1, mittleres: 1, normal: 1, normale: 1, normaler: 1,
  gross: 1.4, grosse: 1.4, grosser: 1.4, grosses: 1.4, grossen: 1.4, xl: 1.6,
  riesig: 1.8, riesige: 1.8, riesiger: 1.8, xxl: 1.8, mega: 1.8, doppelt: 2, doppelte: 2, doppelter: 2, doppeltes: 2,
}
const VERBINDER = new Set(['mit', 'und', 'dazu', 'sowie', 'plus', 'oder', 'ohne', 'nebst', 'zum', 'zur'])
const FUELL = new Set([
  'der', 'die', 'das', 'den', 'dem', 'des', 'vom', 'von', 'aus', 'auf', 'im', 'in', 'an', 'am', 'etwas', 'bisschen',
  'ca', 'circa', 'ungefaehr', 'so', 'knapp', 'fast', 'etwa', 'noch', 'nochmal', 'x', 'je', 'pro', 'viel', 'wenig',
  'frisch', 'frische', 'frischer', 'hausgemacht', 'selbstgemacht', 'lecker', 'bio', 'ich', 'hatte', 'habe', 'gegessen',
  'getrunken', 'er', 'zum', 'zur', 'als', 'fruehstueck', 'mittag', 'mittagessen', 'abendessen', 'abendbrot', 'snack',
])

// ── Zubereitung: verändert die Nährwerte pro 100 g ──────────────
interface Zubereitung { name: string; kcal: number; eiweiss: number; kh: number; fett: number; fettFaktor?: number; schonDrin?: RegExp }
const PANIERT: Zubereitung = { name: 'paniert', kcal: 90, eiweiss: 0, kh: 9, fett: 6, schonDrin: /panier|schnitzel|nugget|backfisch|crispy|frittiert|pommes|chips|tender|cordon|fischstaeb|krokett|wings|kfc|zwiebelringe|onion|falafel|fruehlingsroll|donut|berliner/ }
const GEBRATEN: Zubereitung = { name: 'gebraten', kcal: 36, eiweiss: 0, kh: 0, fett: 4, schonDrin: /gebraten|brat|spiegelei|ruehrei|pfanne|pommes|frittiert|panier|schnitzel|frikadelle|steak|burger|omelett|roesti|puffer|wurst|bacon/ }
const UEBERBACKEN: Zubereitung = { name: 'überbacken', kcal: 61, eiweiss: 4, kh: 0, fett: 5, schonDrin: /ueberbacken|auflauf|gratin|lasagne|pizza|kaese|nachos|moussaka/ }
const LIGHT: Zubereitung = { name: 'light', kcal: 0, eiweiss: 0, kh: 0, fett: 0, fettFaktor: 0.5, schonDrin: /light|fettarm|mager|zero|0 1/ }
const NEUTRAL: Zubereitung = { name: '', kcal: 0, eiweiss: 0, kh: 0, fett: 0 }
export const ZUBEREITUNG_ARTEN = { PANIERT, GEBRATEN, UEBERBACKEN, LIGHT }
const ZUBEREITUNG: Record<string, Zubereitung> = {}
const zub = (z: Zubereitung, woerter: string) => woerter.split(' ').forEach((w) => (ZUBEREITUNG[w] = z))
zub(PANIERT, 'paniert panierte paniertes panierter panierten frittiert frittierte frittiertes frittierter frittierten knusprig knusprige knuspriges knuspriger knusprigen crispy fried ausgebacken ausgebackene')
zub(GEBRATEN, 'gebraten gebratene gebratenes gebratener gebratenen angebraten angebratene angebratenes angebratener angebratenen geschwenkt geschwenkte')
zub(UEBERBACKEN, 'ueberbacken ueberbackene ueberbackenes ueberbackener ueberbackenen gratiniert gratinierte gratinierter')
zub(LIGHT, 'light fettarm fettarme fettarmer fettarmes fettarmen mager magere magerer mageres reduziert')
zub(NEUTRAL, 'gegrillt gegrillte gegrilltes gegrillter gegrillten gekocht gekochte gekochtes gekochter gekochten gedaempft gedaempfte geduenstet geduenstete roh rohe rohes roher pochiert pochierte geroestet geroestete ofen gebacken gebackene gebackenes natur pur warm kalt heiss')

/** Zubereitung auf ein Lebensmittel anwenden (nur wenn sie nicht ohnehin drinsteckt) */
export function zubereiten(lm: Lebensmittel, liste: Zubereitung[] = []): Lebensmittel {
  let x = lm
  const sig = norm(lm.id + ' ' + lm.name).replace(/ /g, '')
  for (const z of liste) {
    if (!z.name || z.schonDrin?.test(sig) || lm.getraenk) continue
    x = {
      ...x,
      name: `${x.name.replace(/\s*\(.*\)/, '')} (${z.name})`,
      kcal: Math.round((x.kcal + z.kcal - (z.fettFaktor ? x.fett * (1 - z.fettFaktor) * 9 : 0))),
      eiweiss: x.eiweiss + z.eiweiss,
      kh: x.kh + z.kh,
      fett: Math.round((x.fett * (z.fettFaktor ?? 1) + z.fett) * 10) / 10,
    }
  }
  return x
}

interface Menge {
  zubereitung?: Zubereitung[]
  anzahl?: number
  absolut?: { wert: number; einheit: 'g' | 'ml' }
  einheit?: { art: EinheitArt; wert: number }
  faktor?: number
  /** Anzahl als Kommazahl in Ziffern geschrieben („0,5“) */
  komma?: boolean
}
const leer = (m: Menge) => m.anzahl === undefined && !m.absolut && !m.einheit && m.faktor === undefined && !m.zubereitung

function tokenisieren(text: string): string[][] {
  // Satzteile an Kommas etc. trennen, Zahl+Einheit („200g“, „0,5l“) auftrennen
  return norm(text.replace(/½/g, ' 0.5 ').replace(/¼/g, ' 0.25 ').replace(/¾/g, ' 0.75 '))
    .split(/(?<!\d),|,(?!\d)|[;+&\n]|\.(?!\d)/)
    .map((seg) =>
      seg
        .replace(/(\d)\s*x\b/g, '$1 ') // „2x Brötchen“
        .replace(/(\d)([a-z])/g, '$1 $2')
        .split(' ')
        .filter(Boolean),
    )
    .filter((s) => s.length)
}

function zahl(w: string): number | undefined {
  if (/^\d+([.,]\d+)?$/.test(w)) return Number(w.replace(',', '.'))
  const b = w.match(/^(\d+)\/(\d+)$/)
  if (b) return Number(b[1]) / Number(b[2])
  return ZAHLWOERTER[w]
}

const portionNorm = (s: string) => norm(s).replace(/(\d)([a-z])/g, '$1 $2')
const GROESSE_RE = /(^| )(mini|klein\w*|gross\w*|mittel\w*|normal\w*|xl|xxl|riesig\w*|doppel\w*|halbe?\w*|duenn\w*|dick\w*)( |$)/

/** Benannte Portion im Text rund um das Lebensmittel finden („halbe Dose“, „6er“, „30 cm“) */
function portionImText(lm: Lebensmittel, fenster: string) {
  if (!lm.portionen?.length || !fenster) return undefined
  let best: { name: string; g: number; n: string } | undefined
  for (const p of lm.portionen) {
    const n = portionNorm(p.name)
    const re = new RegExp(`(^| )${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(n|en|e|s|er|es)?( |$)`)
    if (re.test(fenster) && (!best || n.length > best.n.length)) best = { ...p, n }
  }
  return best
}

function mengeBerechnen(lm: Lebensmittel, m: Menge, fenster = ''): { menge: number; explizit: boolean } {
  const explizit = !leer({ ...m, zubereitung: undefined })
  let menge: number
  if (m.absolut) return { menge: m.absolut.wert, explizit: true }
  const p = portionImText(lm, fenster)
  if (p) {
    const anzahl = /\d/.test(p.n) ? 1 : (m.anzahl ?? 1)
    const faktor = GROESSE_RE.test(p.n) ? 1 : (m.faktor ?? 1)
    return { menge: p.g * anzahl * faktor, explizit: true }
  }
  const n = m.anzahl ?? 1
  const e = m.einheit
  if (e?.art === 'g' || e?.art === 'ml') menge = n * e.wert
  else if (e?.art === 'stueck') menge = n * (lm.stueck ?? lm.portion)
  else if (e?.art === 'portion') menge = n * lm.portion
  else if (e?.art === 'behaelter') menge = n * (lm.getraenk ? e.wert : lm.portion)
  // Getränk mit bloßer Kommazahl bis 2 („Cola 0,5“, „Bier 0,33“) = Liter
  else if (lm.getraenk && m.komma && m.anzahl !== undefined && m.anzahl > 0 && m.anzahl <= 2 && !Number.isInteger(m.anzahl)) menge = m.anzahl * 1000
  // Getränk mit bloßer ganzer Zahl ab 20 („Cola 330“, „Wasser 500“) = ml
  else if (lm.getraenk && m.anzahl !== undefined && m.anzahl >= 20 && Number.isInteger(m.anzahl) && !m.komma) menge = m.anzahl
  else if (m.anzahl !== undefined) menge = n * (lm.stueck ?? lm.portion)
  else menge = lm.portion
  return { menge: menge * (m.faktor ?? 1), explizit }
}

export function komponenteAus(lm: Lebensmittel, menge: number, explizit = true, enthalten = false): Komponente {
  const f = enthalten ? 0 : menge / 100
  const r = (x: number) => Math.round(x * 10) / 10
  return {
    lmId: lm.id, name: lm.name, menge: Math.round(menge), einheit: lm.getraenk ? 'ml' : 'g',
    kcal: Math.round(lm.kcal * f), eiweiss_g: r(lm.eiweiss * f), kohlenhydrate_g: r(lm.kh * f), fett_g: r(lm.fett * f),
    explizit, enthalten,
    pro100: { kcal: lm.kcal, eiweiss: lm.eiweiss, kh: lm.kh, fett: lm.fett },
    ...(lm.mikro ? { mikro100: lm.mikro } : {}),
    ...(lm.vol !== undefined ? { vol: lm.vol } : {}),
  }
}

/** Menge einer Komponente ändern und Nährwerte neu rechnen */
export function mitMenge(k: Komponente, menge: number): Komponente {
  const f = k.enthalten ? 0 : menge / 100
  const r = (x: number) => Math.round(x * 10) / 10
  return {
    ...k, menge: Math.round(menge), explizit: true,
    kcal: Math.round(k.pro100.kcal * f), eiweiss_g: r(k.pro100.eiweiss * f),
    kohlenhydrate_g: r(k.pro100.kh * f), fett_g: r(k.pro100.fett * f),
  }
}

export function summieren(k: Komponente[]) {
  const r = (x: number) => Math.round(x * 10) / 10
  const s = k.reduce(
    (a, x) => ({ kcal: a.kcal + x.kcal, eiweiss_g: a.eiweiss_g + x.eiweiss_g, kohlenhydrate_g: a.kohlenhydrate_g + x.kohlenhydrate_g, fett_g: a.fett_g + x.fett_g }),
    { kcal: 0, eiweiss_g: 0, kohlenhydrate_g: 0, fett_g: 0 },
  )
  return { kcal: Math.round(s.kcal), eiweiss_g: r(s.eiweiss_g), kohlenhydrate_g: r(s.kohlenhydrate_g), fett_g: r(s.fett_g) }
}

export function textErkennen(text: string, index: Index, opt: { getraenkMl?: number } = {}): TextErgebnis {
  const komponenten: Komponente[] = []
  const unbekannt: string[] = []
  const lmListe: Lebensmittel[] = []
  const mengen: Menge[] = []
  const zubListe: Zubereitung[][] = []
  const fenster: string[] = []

  for (const woerter of tokenisieren(text)) {
    let m: Menge = {}
    let verbinder = ''
    // Satzteil ohne eigenes Lebensmittel („…, groß“) bezieht sich auf das vorige
    let letzter = komponenten.map((k) => !k.enthalten).lastIndexOf(true)
    let i = 0
    let vorigesWarLebensmittel = false
    let fensterStart = 0 // Wörter ab hier gehören zum nächsten Lebensmittel
    let offen: { k: number; von: number } | undefined // Nachsatz des letzten Lebensmittels
    const nachsatzSchliessen = (bis: number) => {
      if (!offen) return
      let ende = offen.von
      while (ende < bis && !VERBINDER.has(woerter[ende])) ende++
      fenster[offen.k] += ' ' + woerter.slice(offen.von, ende).join(' ')
      offen = undefined
    }
    const anhaengen = () => {
      // Menge steht hinter dem Lebensmittel („Cola 0,5 l“, „Pommes groß“)
      // auch „eine Cola 0,5 l“: genaue Angabe ersetzt das bloße „eine“
      if (m.zubereitung && letzter >= 0) {
        // „Hähnchen, paniert“
        zubListe[letzter] = [...(zubListe[letzter] ?? []), ...m.zubereitung]
        m = { ...m, zubereitung: undefined }
      }
      const vorher = letzter >= 0 ? mengen[letzter] : undefined
      if (!leer(m) && vorher && !vorher.absolut && !vorher.einheit) {
        mengen[letzter] = { ...vorher, ...m, faktor: (vorher.faktor ?? 1) * (m.faktor ?? 1) }
        m = {}
      }
    }
    while (i < woerter.length) {
      const w = woerter[i]
      const z = zahl(w)
      if (z !== undefined) {
        // „ein paar“ → 2, „halbe Pizza“ → 0,5
        m.anzahl = w === 'paar' ? 2 : m.anzahl !== undefined && m.anzahl !== 1 ? m.anzahl * z : z
        m.komma = /\d/.test(w) && !Number.isInteger(z)
        const naechste = woerter[i + 1]
        const e = naechste ? EINHEITEN[naechste] : undefined
        if (e && (e.art === 'g' || e.art === 'ml') && /\d/.test(w)) {
          m.absolut = { wert: z * e.wert, einheit: e.art }
          i += 2
          continue
        }
        i++
        continue
      }
      if (EINHEITEN[w]) {
        m.einheit = EINHEITEN[w]
        i++
        continue
      }
      if (ZUBEREITUNG[w]) {
        // „Hähnchen paniert“ → aufs vorige; „panierte Hähnchenbrust“ → aufs nächste
        if (vorigesWarLebensmittel && letzter >= 0) zubListe[letzter] = [...(zubListe[letzter] ?? []), ZUBEREITUNG[w]]
        else m.zubereitung = [...(m.zubereitung ?? []), ZUBEREITUNG[w]]
        i++
        continue
      }
      vorigesWarLebensmittel = false
      if (GROESSEN[w] !== undefined) {
        m.faktor = (m.faktor ?? 1) * GROESSEN[w]
        i++
        continue
      }
      const treffer = finde(index, woerter, i)
      if (treffer) {
        const { lm, laenge } = treffer
        if (verbinder === 'ohne') {
          // „Döner ohne Sauce“ → Anteil abziehen, wenn er sonst enthalten wäre
          const vorher = letzter >= 0 ? lmListe[letzter] : undefined
          if (istEnthalten(vorher, lm)) {
            lmListe.push(lm)
            mengen.push({ absolut: { wert: -lm.portion, einheit: lm.getraenk ? 'ml' : 'g' } })
            zubListe.push([])
            fenster.push('')
            komponenten.push(komponenteAus(lm, 0))
          }
        } else {
          const vorher = letzter >= 0 ? lmListe[letzter] : undefined
          const enthalten = (verbinder === 'mit' || verbinder === 'und') && istEnthalten(vorher, lm) && leer(m) && !m.zubereitung
          nachsatzSchliessen(i)
          let von = fensterStart
          for (let j = i - 1; j >= fensterStart; j--) if (VERBINDER.has(woerter[j])) { von = j + 1; break }
          fenster[lmListe.length] = woerter.slice(von, i + laenge).join(' ')
          offen = { k: lmListe.length, von: i + laenge }
          lmListe.push(lm)
          mengen.push(m)
          zubListe.push(m.zubereitung ?? [])
          komponenten.push(komponenteAus(lm, 0, false, enthalten)) // Menge folgt unten
          letzter = komponenten.length - 1
        }
        m = {}
        verbinder = ''
        i += laenge
        fensterStart = i
        vorigesWarLebensmittel = true
        continue
      }
      if ((w === 'menue' || w === 'menu' || w === 'sparmenue') && lmListe.length) {
        // „Big Mac Menü“ → mittlere Pommes + Getränk dazu
        const vorher = lmListe[lmListe.length - 1].id
        const kette = /^(mc|bigmac|whopper|bk|kfc)/.test(vorher)
        const pommesId = /^(whopper|bk)/.test(vorher) ? 'bk-king-pommes' : kette ? 'mc-pommes' : 'pommes'
        const pommes = LEBENSMITTEL.find((l) => l.id === pommesId)!
        const cola = LEBENSMITTEL.find((l) => l.id === 'cola')!
        for (const [lm, g] of [[pommes, kette ? 110 : 150], [cola, 400]] as const) {
          lmListe.push(lm)
          mengen.push({ absolut: { wert: g, einheit: lm.getraenk ? 'ml' : 'g' } })
          zubListe.push([])
          fenster.push('')
          komponenten.push(komponenteAus(lm, 0))
        }
        i++
        continue
      }
      if (VERBINDER.has(w)) {
        anhaengen()
        verbinder = w
        i++
        continue
      }
      if (!FUELL.has(w) && w.length > 1 && !(lmListe.length && portionImText(lmListe[lmListe.length - 1], w))) unbekannt.push(w)
      i++
    }
    nachsatzSchliessen(woerter.length)
    anhaengen()
  }

  // Mengen ausrechnen
  for (let k = 0; k < komponenten.length; k++) {
    const lm = zubereiten(lmListe[k], zubListe[k])
    let { menge, explizit } = mengeBerechnen(lm, mengen[k], fenster[k])
    if (!explizit && lm.getraenk && opt.getraenkMl && komponenten.length === 1) {
      menge = opt.getraenkMl
      explizit = true
    }
    komponenten[k] = komponenteAus(lm, menge, explizit, komponenten[k].enthalten)
  }

  const aktiv = komponenten.filter((k) => !k.enthalten)
  const sicherheit: TextErgebnis['sicherheit'] =
    !aktiv.length || unbekannt.length ? 'niedrig' : aktiv.every((k) => k.explizit) ? 'hoch' : 'mittel'
  return { komponenten, unbekannt, summe: summieren(aktiv), sicherheit }
}
