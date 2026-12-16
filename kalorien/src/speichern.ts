// Einen Eintrag speichern (aus Prüfen oder direkt aus dem Korb) – mit Fotos und „gelernt“
import { db, datumKey, favoritMerken, ladeEinstellungen, type Eintrag, type MahlzeitTyp, type Quelle, type Sicherheit } from './db'
import { summieren, type Komponente } from './erkennung/text'
import type { Mikro } from './mikro'

export interface KorbTeil { k: Komponente; quelle: Quelle }

export const ohneKlammer = (s: string) => s.replace(/\s*\(.*\)/, '')

export function mengenSumme(k: Komponente[]) {
  const aktiv = k.filter((x) => !x.enthalten && x.menge > 0)
  const g = aktiv.filter((x) => x.einheit === 'g').reduce((a, x) => a + x.menge, 0)
  const ml = aktiv.filter((x) => x.einheit === 'ml').reduce((a, x) => a + x.menge, 0)
  return { gramm: g || undefined, ml: ml || undefined }
}

/** Name aus den Bestandteilen („Brot + Butter + 2 weitere“) */
export function nameAus(k: Komponente[]): string {
  const namen = [...new Set(k.filter((x) => !x.enthalten).map((x) => ohneKlammer(x.name)))]
  return namen.length <= 3 ? namen.join(' + ') : `${namen.slice(0, 2).join(' + ')} + ${namen.length - 2} weitere`
}

export interface NeuerEintrag {
  zeitpunkt: number
  typ: MahlzeitTyp
  name: string
  beschreibung: string
  gramm?: number
  ml?: number
  kcal: number
  eiweiss_g: number
  kohlenhydrate_g: number
  fett_g: number
  quelle: Quelle
  ki_sicherheit?: Sicherheit
  ki_roh?: string
  komponenten?: Komponente[]
  mikro?: Mikro
  korrigiert?: boolean
  fotos?: Blob[]
}

/** Neuen Eintrag speichern. Fotos nur, wenn in den Einstellungen erlaubt. Gibt die id zurück. */
export async function eintragNeu(n: NeuerEintrag): Promise<number> {
  const einst = await ladeEinstellungen()
  const fotos = einst.fotos_speichern ? (n.fotos ?? []).slice(0, 4) : []
  const { fotos: _f, ...rest } = n
  void _f
  const daten: Omit<Eintrag, 'id'> = {
    ...rest,
    datum: datumKey(n.zeitpunkt),
    name: n.name.trim() || 'Eintrag',
    korrigiert: n.korrigiert ?? false,
    mikro: n.komponenten?.length ? undefined : n.mikro,
  }
  const id = await db.transaction('rw', db.eintraege, db.fotos, async () => {
    const fotoIds: number[] = []
    for (const blob of fotos) fotoIds.push((await db.fotos.add({ blob })) as number)
    return (await db.eintraege.add({ ...daten, fotoId: fotoIds[0], fotoIds: fotoIds.length ? fotoIds : undefined })) as number
  })
  await favoritMerken(daten)
  return id
}

/** Korb direkt als Eintrag speichern (ohne Prüfen-Schritt) */
export async function korbSpeichern(korb: KorbTeil[], o: { typ: MahlzeitTyp; zeitpunkt: number; text: string; fotos: Blob[] }) {
  const k = korb.map((t) => t.k)
  const aktiv = k.filter((x) => !x.enthalten)
  const quellen = new Set(korb.map((t) => t.quelle))
  return eintragNeu({
    zeitpunkt: o.zeitpunkt, typ: o.typ, name: nameAus(k), beschreibung: o.text.trim() || nameAus(k),
    ...mengenSumme(k), ...summieren(aktiv),
    quelle: quellen.size === 1 ? [...quellen][0] : 'Erkennung',
    ki_sicherheit: aktiv.every((x) => x.explizit) ? 'hoch' : 'mittel',
    komponenten: k, fotos: o.fotos,
  })
}
