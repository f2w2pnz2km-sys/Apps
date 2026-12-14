import Dexie, { type EntityTable } from 'dexie'

export type MahlzeitTyp = 'Frühstück' | 'Mittag' | 'Abend' | 'Snack' | 'Getränk'
export const MAHLZEIT_TYPEN: MahlzeitTyp[] = ['Frühstück', 'Mittag', 'Abend', 'Snack', 'Getränk']
export type Quelle = 'KI' | 'Favorit' | 'Barcode' | 'manuell'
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
}

export interface Foto {
  id?: number
  blob: Blob
}

export interface Wasser {
  datum: string
  ml: number
}

export interface Einstellungen {
  id: 'main'
  kcal_ziel: number
  eiweiss_ziel_g: number
  kohlenhydrate_ziel_g: number
  fett_ziel_g: number
  wasser_ziel_ml: number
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
  proxy_url: '',
  proxy_token: '',
}

export const db = new Dexie('snapkcal') as Dexie & {
  eintraege: EntityTable<Eintrag, 'id'>
  fotos: EntityTable<Foto, 'id'>
  wasser: EntityTable<Wasser, 'datum'>
  einstellungen: EntityTable<Einstellungen, 'id'>
}

db.version(1).stores({
  eintraege: '++id, datum, zeitpunkt, typ',
  fotos: '++id',
  wasser: 'datum',
  einstellungen: 'id',
})

export function datumKey(d: Date | number = new Date()): string {
  const x = new Date(d)
  const m = String(x.getMonth() + 1).padStart(2, '0')
  const t = String(x.getDate()).padStart(2, '0')
  return `${x.getFullYear()}-${m}-${t}`
}

export async function ladeEinstellungen(): Promise<Einstellungen> {
  return (await db.einstellungen.get('main')) ?? STANDARD_EINSTELLUNGEN
}

export async function wasserHinzu(ml: number, datum = datumKey()) {
  await db.transaction('rw', db.wasser, async () => {
    const w = await db.wasser.get(datum)
    await db.wasser.put({ datum, ml: Math.max(0, (w?.ml ?? 0) + ml) })
  })
}

export async function eintragLoeschen(id: number) {
  await db.transaction('rw', db.eintraege, db.fotos, async () => {
    const e = await db.eintraege.get(id)
    if (e?.fotoId) await db.fotos.delete(e.fotoId)
    await db.eintraege.delete(id)
  })
}

export async function allesLoeschen() {
  await Promise.all([db.eintraege.clear(), db.fotos.clear(), db.wasser.clear()])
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
