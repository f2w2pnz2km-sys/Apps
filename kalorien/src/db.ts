import Dexie, { type EntityTable } from 'dexie'
import type { Komponente } from './erkennung/text'
import type { Lebensmittel } from './erkennung/lebensmittel'
import { norm, komponenteAus, summieren } from './erkennung/text'
import { LM_NACH_ID } from './erkennung/lebensmittel'
import { mikroLeer, mikroSkalieren, type Mikro } from './mikro'
import { eintragMikro } from './mikroTag'
import { mikro100NachName } from './mikroSchaetzen'
import { alkoholVon, ALKOHOL_DICHTE } from './erkennung/alkohol'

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
  /** erstes Foto (ältere Einträge haben nur dieses) */
  fotoId?: number
  /** bis zu 4 Fotos (Teller, Packung, Nährwerttabelle …), seit DB-Version 5 */
  fotoIds?: number[]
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
  /** selbst gemischtes Glas (Alkohol-Blatt): zählt als 1 Drink */
  misch?: boolean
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
  /** Alkohol in Vol-% (fehlt = aus der Datenbank) */
  vol?: number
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
  // ── seit Version 5 ──
  akzent: Akzent
  schrift: 'normal' | 'gross' | 'sehr-gross'
  animationen: boolean
  startseite: 'heute' | 'erfassen' | 'statistik'
  /** Reihenfolge + Sichtbarkeit der Karten auf „Heute“ */
  heute_karten: { id: HeuteKarte; an: boolean }[]
  wochenstart: 'mo' | 'so'
  // Erfassen & Scan
  auto_scan: boolean
  leuchten: boolean
  fotos_speichern: boolean
  foto_qualitaet: 'klein' | 'mittel' | 'hoch'
  /** Übliche Uhrzeiten (HH:MM): bestimmen den vorgeschlagenen Mahlzeit-Typ und die Uhrzeit beim Nachtragen */
  uhrzeiten: Record<Exclude<MahlzeitTyp, 'Getränk'>, string>
  // Claude
  claude_hinweise: string
  // Trinken
  glaeser: { name: string; ml: number }[]
  // Alltag
  vorschlaege_heute: boolean
  serie_zeigen: boolean
  /** ms – wann zuletzt eine Sicherung erstellt wurde */
  letzte_sicherung: number
  einfuehrung_fertig: boolean
  // ── seit Dezember 2026 ──
  /** 0 = kein Zielgewicht */
  zielgewicht_kg: number
  /** Tag wird als Kalorienbereich gezeigt (ohne „drüber/drunter“) statt als genaues Ziel */
  bereich_an: boolean
  bereich_von: number
  bereich_bis: number
  /** klein am Ring: wie lange die letzte Mahlzeit her ist */
  pause_zeigen: boolean
  /** Ans Wiegen erinnern: alle x Tage (0 = aus) und Uhrzeit morgens */
  wiegen_alle: number
  wiegen_zeit: string
  /** Wasserziel selbst festgelegt → nicht aus dem Profil überschreiben */
  wasser_eigen: boolean
}

export type Akzent = 'aurora' | 'lila' | 'tuerkis' | 'pink' | 'gruen' | 'orange'
export type HeuteKarte = 'bilanz' | 'vorschlaege' | 'wasser' | 'mahlzeiten' | 'alkohol'
export const HEUTE_KARTEN: { id: HeuteKarte; name: string }[] = [
  { id: 'bilanz', name: 'Kalorien & Makros' },
  { id: 'vorschlaege', name: 'Vorschläge' },
  { id: 'mahlzeiten', name: 'Mahlzeiten' },
  { id: 'wasser', name: 'Wasser' },
  { id: 'alkohol', name: 'Alkohol & Koffein' },
]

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
  akzent: 'aurora',
  schrift: 'normal',
  animationen: true,
  startseite: 'heute',
  heute_karten: HEUTE_KARTEN.map((k) => ({ id: k.id, an: true })),
  wochenstart: 'mo',
  auto_scan: true,
  leuchten: true,
  fotos_speichern: true,
  foto_qualitaet: 'mittel',
  uhrzeiten: { Frühstück: '08:00', Mittag: '12:30', Snack: '16:00', Abend: '19:00' },
  claude_hinweise: '',
  glaeser: [
    { name: 'Glas', ml: 250 },
    { name: 'Flasche', ml: 500 },
    { name: 'Große Flasche', ml: 1000 },
  ],
  vorschlaege_heute: true,
  serie_zeigen: true,
  letzte_sicherung: 0,
  einfuehrung_fertig: false,
  zielgewicht_kg: 0,
  bereich_an: true,
  bereich_von: 2800,
  bereich_bis: 3200,
  pause_zeigen: true,
  wiegen_alle: 7,
  wiegen_zeit: '07:00',
  wasser_eigen: false,
}

/** Gruppen für „Auf Standard zurücksetzen“ in den Einstellungen */
export const EINSTELLUNGS_GRUPPEN = {
  darstellung: ['design', 'akzent', 'schrift', 'animationen', 'startseite', 'heute_karten', 'wochenstart', 'vorschlaege_heute', 'serie_zeigen', 'pause_zeigen'],
  erfassen: ['auto_scan', 'leuchten', 'fotos_speichern', 'foto_qualitaet', 'uhrzeiten'],
  claude: ['claude_hinweise'],
  trinken: ['glaeser'],
} as const satisfies Record<string, (keyof Einstellungen)[]>

export interface Gewicht {
  datum: string // YYYY-MM-DD
  kg: number
}

/** Angaben zu einem Tag (Verlauf): vollständig eingetragen? Notiz? */
export interface TagInfo {
  datum: string
  vollstaendig?: boolean
  notiz?: string
}

/** Ganze Mahlzeit als Vorlage („Mein Frühstück“) */
export interface Vorlage {
  id?: number
  name: string
  typ: MahlzeitTyp
  teile: VorlagenTeil[]
  erstellt: number
  zuletzt?: number
  anzahl?: number
}
export type VorlagenTeil = Omit<Eintrag, 'id' | 'zeitpunkt' | 'datum' | 'fotoId' | 'fotoIds' | 'typ'>

/** Per Barcode gefundenes Produkt, lokal gemerkt (geht auch offline) */
export interface Produkt {
  code: string
  lm: Lebensmittel
  zuletzt: number
}

/** Angefangene Mahlzeit – überlebt Neustart, App-Wechsel und Updates */
export interface Entwurf {
  id: 'aktuell'
  tag: string
  typ: MahlzeitTyp
  typGewaehlt: boolean
  text: string
  korb: { k: Komponente; quelle: Quelle }[]
  fotos: Blob[]
  /** Weg zu Claude läuft: Antwort einfügen ganz oben zeigen */
  claude?: 'mit-bild' | 'ohne-infos'
  /** zuletzt geändert (ms) */
  zeit: number
}

export const db = new Dexie('snapkcal') as Dexie & {
  eintraege: EntityTable<Eintrag, 'id'>
  fotos: EntityTable<Foto, 'id'>
  wasser: EntityTable<Wasser, 'datum'>
  einstellungen: EntityTable<Einstellungen, 'id'>
  favoriten: EntityTable<Favorit, 'id'>
  gewicht: EntityTable<Gewicht, 'datum'>
  eigene: EntityTable<Eigenes, 'id'>
  tage: EntityTable<TagInfo, 'datum'>
  vorlagen: EntityTable<Vorlage, 'id'>
  produkte: EntityTable<Produkt, 'code'>
  entwurf: EntityTable<Entwurf, 'id'>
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
// Version 5: mehrere Fotos pro Eintrag, Tagesinfos, Vorlagen, gemerkte Barcodes, Entwurf.
// Bestehende Daten bleiben: fotoId wird zusätzlich als fotoIds übernommen, neue Einstellungen bekommen Standardwerte.
db.version(5).stores({
  tage: 'datum',
  vorlagen: '++id, name, typ',
  produkte: 'code, zuletzt',
  entwurf: 'id',
}).upgrade(async (tx) => {
  await tx.table('eintraege').toCollection().modify((e: Eintrag) => {
    if (e.fotoId && !e.fotoIds) e.fotoIds = [e.fotoId]
  })
  await tx.table('einstellungen').toCollection().modify((e: Einstellungen) => {
    for (const [k, v] of Object.entries(STANDARD_EINSTELLUNGEN)) {
      if ((e as unknown as Record<string, unknown>)[k] === undefined) (e as unknown as Record<string, unknown>)[k] = v
    }
  })
})

/** Alle Fotos eines Eintrags (alte Einträge: nur fotoId) */
export const fotoIdsVon = (e: Pick<Eintrag, 'fotoId' | 'fotoIds'>): number[] =>
  e.fotoIds?.length ? e.fotoIds : e.fotoId ? [e.fotoId] : []

/** `zaehlen: false` beim Bearbeiten: Werte aktualisieren, aber nicht als „nochmal gegessen“ zählen */
export async function favoritMerken(e: Omit<Eintrag, 'id'>, { zaehlen = true } = {}) {
  const schluessel = norm(e.name)
  if (!schluessel || e.kcal <= 0) return
  const menge = e.ml ?? e.gramm ?? 100
  const vol = e.ml ? Math.round((alkoholVon(e).g / ALKOHOL_DICHTE / e.ml) * 1000) / 10 : 0
  await db.transaction('rw', db.favoriten, async () => {
    const alt = await db.favoriten.where('schluessel').equals(schluessel).first()
    await db.favoriten.put({
      ...(alt?.id !== undefined ? { id: alt.id } : {}), schluessel, name: e.name, menge, einheit: e.ml ? 'ml' : 'g',
      kcal: e.kcal, eiweiss_g: e.eiweiss_g, kohlenhydrate_g: e.kohlenhydrate_g, fett_g: e.fett_g,
      typ: e.typ, anzahl: alt ? alt.anzahl + (zaehlen ? 1 : 0) : 1, zuletzt: zaehlen || !alt ? Date.now() : alt.zuletzt,
      mikro: eintragMikro(e),
      ...(vol ? { vol } : {}),
    })
  })
}

export function favoritAlsLebensmittel(f: Favorit): Lebensmittel {
  const k = 100 / (f.menge || 100)
  const lm: Lebensmittel = {
    id: `fav:${f.id}`, name: f.name, syn: [], clip: '',
    kcal: f.kcal * k, eiweiss: f.eiweiss_g * k, kh: f.kohlenhydrate_g * k, fett: f.fett_g * k,
    portion: f.menge || 100, stueck: f.menge || 100, getraenk: f.einheit === 'ml',
  }
  if (f.vol !== undefined) lm.vol = f.vol
  if (!mikroLeer(f.mikro)) lm.mikro = mikroSkalieren(f.mikro, k)
  else {
    // ältere gelernte Einträge haben noch keine Mikros → Richtwerte aus der Datenbank.
    // Erst beim Zugriff nachschlagen: die Suche kostet Zeit, und Listen brauchen die Mikros nicht.
    let wert: Lebensmittel['mikro'] | null = null
    Object.defineProperty(lm, 'mikro', {
      enumerable: true, configurable: true,
      get: () => (wert === null ? (wert = mikro100NachName(f.name)) : wert),
      set: (v) => { wert = v },
    })
  }
  return lm
}

export function datumKey(d: Date | number = new Date()): string {
  const x = new Date(d)
  const m = String(x.getMonth() + 1).padStart(2, '0')
  const t = String(x.getDate()).padStart(2, '0')
  return `${x.getFullYear()}-${m}-${t}`
}

export async function ladeEinstellungen(): Promise<Einstellungen> {
  // ältere Versionen ohne Profil-Felder mit Standardwerten auffüllen
  const e = { ...STANDARD_EINSTELLUNGEN, ...(await db.einstellungen.get('main')) }
  return { ...e, heute_karten: kartenErgaenzen(e.heute_karten) }
}

/** Neue Karten aus Updates in die gespeicherte Reihenfolge einsortieren (hinter ihren üblichen Vorgänger) */
export function kartenErgaenzen(karten: Einstellungen['heute_karten']): Einstellungen['heute_karten'] {
  // nicht mehr vorhandene Karten (alte Fasten-Karte) weglassen
  const aus = karten.filter((x) => HEUTE_KARTEN.some((k) => k.id === x.id))
  HEUTE_KARTEN.forEach((k, i) => {
    if (aus.some((x) => x.id === k.id)) return
    const vor = i ? aus.findIndex((x) => x.id === HEUTE_KARTEN[i - 1].id) : -1
    aus.splice(vor + 1, 0, STANDARD_EINSTELLUNGEN.heute_karten[i])
  })
  return aus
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

/** Selbst gemischtes Getränk eintragen (je Glas ein Eintrag). Gibt die ids zurück (für „Rückgängig“). */
export async function mischungEintragen(m: { name: string; komponenten: Komponente[] }, opt: { datum: string; anzahl?: number; quelle?: Quelle }): Promise<number[]> {
  const zp = opt.datum === datumKey() ? Date.now() : new Date(`${opt.datum}T12:00:00`).getTime()
  const ml = m.komponenten.reduce((a, k) => a + k.menge, 0)
  const ids: number[] = []
  for (let i = 0; i < (opt.anzahl ?? 1); i++) {
    const daten: Omit<Eintrag, 'id'> = {
      zeitpunkt: zp + i, datum: opt.datum, typ: 'Getränk', name: m.name,
      beschreibung: m.komponenten.map((k) => `${k.name}, ${k.menge} ml`).join(' + '),
      ml, ...summieren(m.komponenten), quelle: opt.quelle ?? 'manuell', ki_sicherheit: 'mittel', korrigiert: false,
      komponenten: m.komponenten, ...(m.komponenten.length > 1 ? { misch: true } : {}),
    }
    ids.push((await db.eintraege.add(daten)) as number)
    await favoritMerken(daten)
  }
  return ids
}

/** Einträge löschen. Gibt eine Funktion zurück, die alles (inkl. Fotos) wiederherstellt („Rückgängig“). */
export async function eintraegeLoeschen(ids: number[]): Promise<() => Promise<void>> {
  const gesichert: { e: Eintrag; fotos: Foto[] }[] = []
  await db.transaction('rw', db.eintraege, db.fotos, async () => {
    for (const id of ids) {
      const e = await db.eintraege.get(id)
      if (!e) continue
      const fIds = fotoIdsVon(e)
      const fotos = (await db.fotos.bulkGet(fIds)).filter((f): f is Foto => !!f)
      gesichert.push({ e, fotos })
      if (fIds.length) await db.fotos.bulkDelete(fIds)
      await db.eintraege.delete(id)
    }
  })
  return async () => {
    await db.transaction('rw', db.eintraege, db.fotos, async () => {
      for (const g of gesichert) {
        await db.fotos.bulkPut(g.fotos)
        await db.eintraege.put(g.e)
      }
    })
  }
}

export async function eintragLoeschen(id: number) {
  return eintraegeLoeschen([id])
}

export async function allesLoeschen() {
  await Promise.all([
    db.eintraege.clear(), db.fotos.clear(), db.wasser.clear(), db.favoriten.clear(), db.gewicht.clear(), db.eigene.clear(),
    db.tage.clear(), db.vorlagen.clear(), db.produkte.clear(), db.entwurf.clear(),
  ])
}

/** Einstellungen ändern (nur die übergebenen Felder; speichert sofort) */
export async function einstellungenSetzen(teil: Partial<Einstellungen>) {
  await db.transaction('rw', db.einstellungen, async () => {
    await db.einstellungen.put({ ...(await ladeEinstellungen()), ...teil, id: 'main' })
  })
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
    const { id, fotoId, fotoIds, ...rest } = e
    return { ...rest, zeitpunkt: zp, datum: zielTag }
  })
  await db.eintraege.bulkAdd(neu)
  return neu.length
}
