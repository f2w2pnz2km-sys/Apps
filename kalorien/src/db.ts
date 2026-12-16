import Dexie, { type EntityTable } from 'dexie'
import type { Komponente } from './erkennung/text'
import type { Lebensmittel } from './erkennung/lebensmittel'
import { norm, komponenteAus } from './erkennung/text'
import { LM_NACH_ID } from './erkennung/lebensmittel'
import { mikroLeer, mikroSkalieren, type Mikro } from './mikro'
import { eintragMikro } from './mikroTag'
import { mikro100NachName } from './mikroSchaetzen'

export type MahlzeitTyp = 'Frühstück' | 'Mittag' | 'Abend' | 'Snack' | 'Getränk'
export const MAHLZEIT_TYPEN: MahlzeitTyp[] = ['Frühstück', 'Mittag', 'Abend', 'Snack', 'Getränk']
export type Quelle = 'Erkennung' | 'Claude' | 'KI' | 'Favorit' | 'Barcode' | 'manuell'
export type Sicherheit = 'hoch' | 'mittel' | 'niedrig'

export interface Eintrag {
  id?: number
  zeitpunkt: number // ms
  datum: string // YYYY-MM-DD (lokal), für Tagesabfragen
  typ: MahlzeitTyp
  name: string
  beschreibung: string
  fotoId?: number
  gramm?: number
  ml?: number
  kcal: number
  eiweiss_g: number
  kohlenhydrate_g: number
  fett_g: number
  quelle: Quelle
  ki_sicherheit?: Sicherheit
  korrigiert: boolean
  ki_roh?: string // rohe KI-Antwort
  komponenten?: Komponente[]
  /** Mikronährstoffe absolut (nur für Einträge ohne Bestandteile, z. B. von Claude) */
  mikro?: Mikro
}

/** Gelernte Lebensmittel: jeder gespeicherte Eintrag wird gemerkt,
 *  Korrekturen überschreiben die Datenbank-Werte beim nächsten Mal. */
export interface Favorit {
  id?: number
  schluessel: string // normalisierter Name
  name: string
  menge: number // g bzw. ml, auf die sich die Werte beziehen
  einheit: 'g' | 'ml'
  kcal: number
  eiweiss_g: number
  kohlenhydrate_g: number
  fett_g: number
  typ: MahlzeitTyp
  anzahl: number
  zuletzt: number
  /** Mikronährstoffe absolut für „menge“ */
  mikro?: Mikro
}

/** Selbst angelegtes Lebensmittel (Werte pro 100 g bzw. 100 ml) */
export interface Eigenes {
  id?: number
  schluessel: string
  name: string
  einheit: 'g' | 'ml'
  kcal: number
  eiweiss: number
  kh: number
  fett: number
  portion: number // g bzw. ml einer Portion
  portionName: string // z. B. „Portion“, „Riegel“, „Becher“
  erstellt: number
  /** Mikronährstoffe pro 100 g bzw. 100 ml (optional) */
  mikro?: Mikro
}

export function eigenesAlsLebensmittel(e: Eigenes): Lebensmittel {
  return {
    id: `eigen:${e.id}`, name: e.name, syn: [], clip: '', kategorie: 'Eigene',
    kcal: e.kcal, eiweiss: e.eiweiss, kh: e.kh, fett: e.fett,
    portion: e.portion, stueck: e.portion, getraenk: e.einheit === 'ml',
    portionen: [{ name: e.portionName || 'Portion', g: e.portion }],
    mikro: e.mikro,
  }
}

export interface Foto {
  id?: number
  blob: Blob
}

export interface Wasser {
  datum: string
  ml: number
}

export type Geschlecht = 'm' | 'w' | ''
export type Ziel = 'abnehmen' | 'halten' | 'zunehmen'

export interface Einstellungen {
  id: 'main'
  // Ziele (automatisch aus dem Profil berechnet oder selbst gesetzt)
  kcal_ziel: number
  eiweiss_ziel_g: number
  kohlenhydrate_ziel_g: number
  fett_ziel_g: number
  wasser_ziel_ml: number
  ziele_auto: boolean
  /** Nicht gegessene kcal wandern in die restliche Woche */
  wochen_budget: boolean
  // Profil
  profil_fertig: boolean
  geschlecht: Geschlecht
  groesse_cm: number
  gewicht_kg: number
  geburtsdatum: string // YYYY-MM-DD
  aktivitaet: number // PAL-Faktor
  ziel: Ziel
  // Darstellung
  design: 'system' | 'hell' | 'dunkel'
  // Optional: eigene API
  proxy_url: string
  proxy_token: string
}

export const STANDARD_EINSTELLUNGEN: Einstellungen = {
  id: 'main',
  kcal_ziel: 2200,
  eiweiss_ziel_g: 120,
  kohlenhydrate_ziel_g: 250,
  fett_ziel_g: 75,
  wasser_ziel_ml: 2500,
  ziele_auto: true,
  wochen_budget: false,
  profil_fertig: false,
  geschlecht: '',
  groesse_cm: 0,
  gewicht_kg: 0,
  geburtsdatum: '',
  aktivitaet: 1.55,
  ziel: 'halten',
  design: 'system',
  proxy_url: '',
  proxy_token: '',
}

export interface Gewicht {
  datum: string // YYYY-MM-DD
  kg: number
}

export const db = new Dexie('snapkcal') as Dexie & {
  eintraege: EntityTable<Eintrag, 'id'>
  fotos: EntityTable<Foto, 'id'>
  wasser: EntityTable<Wasser, 'datum'>
  einstellungen: EntityTable<Einstellungen, 'id'>
  favoriten: EntityTable<Favorit, 'id'>
  gewicht: EntityTable<Gewicht, 'datum'>
  eigene: EntityTable<Eigenes, 'id'>
}

db.version(1).stores({
  eintraege: '++id, datum, zeitpunkt, typ',
  fotos: '++id',
  wasser: 'datum',
  einstellungen: 'id',
})
db.version(2).stores({
  favoriten: '++id, &schluessel, anzahl, zuletzt',
})
db.version(3).stores({
  gewicht: 'datum',
})
db.version(4).stores({
  eigene: '++id, &schluessel, name',
})

export async function favoritMerken(e: Omit<Eintrag, 'id'>) {
  const schluessel = norm(e.name)
  if (!schluessel || e.kcal <= 0) return
  const menge = e.ml ?? e.gramm ?? 100
  await db.transaction('rw', db.favoriten, async () => {
    const alt = await db.favoriten.where('schluessel').equals(schluessel).first()
    await db.favoriten.put({
      ...(alt?.id !== undefined ? { id: alt.id } : {}), schluessel, name: e.name, menge, einheit: e.ml ? 'ml' : 'g',
      kcal: e.kcal, eiweiss_g: e.eiweiss_g, kohlenhydrate_g: e.kohlenhydrate_g, fett_g: e.fett_g,
      typ: e.typ, anzahl: (alt?.anzahl ?? 0) + 1, zuletzt: Date.now(),
      mikro: eintragMikro(e),
    })
  })
}

export function favoritAlsLebensmittel(f: Favorit): Lebensmittel {
  const k = 100 / (f.menge || 100)
  return {
    id: `fav:${f.id}`, name: f.name, syn: [], clip: '',
    kcal: f.kcal * k, eiweiss: f.eiweiss_g * k, kh: f.kohlenhydrate_g * k, fett: f.fett_g * k,
    portion: f.menge || 100, stueck: f.menge || 100, getraenk: f.einheit === 'ml',
    // ältere gelernte Einträge haben noch keine Mikros → Richtwerte aus der Datenbank
    mikro: mikroLeer(f.mikro) ? mikro100NachName(f.name) : mikroSkalieren(f.mikro, k),
  }
}

export function datumKey(d: Date | number = new Date()): string {
  const x = new Date(d)
  const m = String(x.getMonth() + 1).padStart(2, '0')
  const t = String(x.getDate()).padStart(2, '0')
  return `${x.getFullYear()}-${m}-${t}`
}

export async function ladeEinstellungen(): Promise<Einstellungen> {
  // ältere Versionen ohne Profil-Felder mit Standardwerten auffüllen
  return { ...STANDARD_EINSTELLUNGEN, ...(await db.einstellungen.get('main')) }
}

/** Wasser-Eintrag erkennen (0 kcal, Wasser-Lebensmittel) */
export function istWasserEintrag(e: Eintrag): boolean {
  const id = e.komponenten?.length === 1 ? e.komponenten[0].lmId : undefined
  return e.typ === 'Getränk' && !e.kcal && !!id && !!LM_NACH_ID.get(id)?.wasser
}

/** Wasser dazu (wird ein Getränk-Eintrag mit 0 kcal) oder abziehen (neueste Wasser-Einträge, dann alter Zähler) */
export async function wasserHinzu(ml: number, datum = datumKey()) {
  if (ml > 0) {
    await getraenkEintragen(komponenteAus(LM_NACH_ID.get('wasser')!, ml), { datum, quelle: 'manuell' })
    return
  }
  let rest = -ml
  await db.transaction('rw', db.eintraege, db.wasser, async () => {
    const liste = (await db.eintraege.where('datum').equals(datum).sortBy('zeitpunkt')).filter(istWasserEintrag).reverse()
    for (const e of liste) {
      if (rest <= 0) break
      const m = e.ml ?? 0
      if (m <= rest) {
        await db.eintraege.delete(e.id!)
        rest -= m
      } else {
        const k = e.komponenten![0]
        const lm = LM_NACH_ID.get(k.lmId)!
        await db.eintraege.update(e.id!, { ml: m - rest, beschreibung: `${e.name}, ${m - rest} ml`, komponenten: [komponenteAus(lm, m - rest)] })
        rest = 0
      }
    }
    if (rest > 0) {
      const w = await db.wasser.get(datum)
      if (w?.ml) await db.wasser.put({ datum, ml: Math.max(0, w.ml - rest) })
    }
  })
}

/** Getränk direkt eintragen (ohne Prüfen-Schritt). Wasser wird ein normaler Eintrag mit 0 kcal. */
export async function getraenkEintragen(k: Komponente, opt: { datum?: string; wasser?: boolean; quelle?: Quelle } = {}): Promise<'wasser' | 'eintrag'> {
  const datum = opt.datum ?? datumKey()
  const heute = datum === datumKey()
  const d = new Date(`${datum}T12:00:00`)
  const daten: Omit<Eintrag, 'id'> = {
    zeitpunkt: heute ? Date.now() : d.getTime(),
    datum,
    typ: 'Getränk',
    name: k.name,
    beschreibung: `${k.name}, ${k.menge} ml`,
    ml: k.menge,
    kcal: k.kcal,
    eiweiss_g: k.eiweiss_g,
    kohlenhydrate_g: k.kohlenhydrate_g,
    fett_g: k.fett_g,
    quelle: opt.quelle ?? 'Erkennung',
    ki_sicherheit: 'hoch',
    korrigiert: false,
    komponenten: [k],
  }
  await db.eintraege.add(daten)
  await favoritMerken(daten)
  return opt.wasser ? 'wasser' : 'eintrag'
}

export async function eintragLoeschen(id: number) {
  await db.transaction('rw', db.eintraege, db.fotos, async () => {
    const e = await db.eintraege.get(id)
    if (e?.fotoId) await db.fotos.delete(e.fotoId)
    await db.eintraege.delete(id)
  })
}

export async function allesLoeschen() {
  await Promise.all([db.eintraege.clear(), db.fotos.clear(), db.wasser.clear(), db.favoriten.clear(), db.gewicht.clear(), db.eigene.clear()])
}

export function summe(eintraege: Eintrag[]) {
  return eintraege.reduce(
    (s, e) => ({
      kcal: s.kcal + e.kcal,
      eiweiss_g: s.eiweiss_g + e.eiweiss_g,
      kohlenhydrate_g: s.kohlenhydrate_g + e.kohlenhydrate_g,
      fett_g: s.fett_g + e.fett_g,
    }),
    { kcal: 0, eiweiss_g: 0, kohlenhydrate_g: 0, fett_g: 0 },
  )
}

/** Einträge auf einen anderen Tag kopieren („Wie gestern“, „Nochmal essen“).
 *  Heute → jetzige Uhrzeit, sonst gleiche Uhrzeit wie das Original. Fotos werden nicht mitkopiert. */
export async function eintraegeKopieren(liste: Eintrag[], zielTag: string) {
  const heute = datumKey()
  const neu = liste.map((e) => {
    const alt = new Date(e.zeitpunkt)
    const [y, m, d] = zielTag.split('-').map(Number)
    const zp = zielTag === heute ? Date.now() : new Date(y, m - 1, d, alt.getHours(), alt.getMinutes()).getTime()
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { id, fotoId, ...rest } = e
    return { ...rest, zeitpunkt: zp, datum: zielTag }
  })
  await db.eintraege.bulkAdd(neu)
  return neu.length
}
