// Ganze Mahlzeiten als Vorlage („Mein Frühstück“) – mit einem Tipp eintragen
import { db, favoritMerken, type Eintrag, type MahlzeitTyp, type Vorlage, type VorlagenTeil } from './db'
import { zeitpunktFuer } from './mahlzeit'
import { ladeEinstellungen, datumKey } from './db'

export function teilAus(e: Eintrag): VorlagenTeil {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { id, zeitpunkt, datum, fotoId, fotoIds, typ, ...rest } = e
  return rest
}

export async function vorlageSpeichern(name: string, typ: MahlzeitTyp, eintraege: Eintrag[]): Promise<number> {
  return (await db.vorlagen.add({ name: name.trim() || `Mein ${typ}`, typ, teile: eintraege.map(teilAus), erstellt: Date.now() })) as number
}

/** Vorlage an einem Tag eintragen. Gibt die neuen ids zurück (für „Rückgängig“). */
export async function vorlageEintragen(v: Vorlage, tag: string, typ: MahlzeitTyp = v.typ): Promise<number[]> {
  const einst = await ladeEinstellungen()
  const zp = zeitpunktFuer(tag, typ, einst.uhrzeiten, datumKey())
  const ids: number[] = []
  await db.transaction('rw', db.eintraege, db.vorlagen, async () => {
    for (const [i, t] of v.teile.entries()) {
      ids.push((await db.eintraege.add({ ...t, typ, zeitpunkt: zp + i, datum: tag, korrigiert: t.korrigiert ?? false })) as number)
    }
    if (v.id !== undefined) await db.vorlagen.update(v.id, { zuletzt: Date.now(), anzahl: (v.anzahl ?? 0) + 1 })
  })
  for (const t of v.teile) await favoritMerken({ ...t, typ, zeitpunkt: zp, datum: tag, korrigiert: false })
  return ids
}

/** Einträge auf einen Tag kopieren (gibt neue ids zurück) */
export async function eintraegeAufTag(liste: Eintrag[], tag: string, typ?: MahlzeitTyp): Promise<number[]> {
  const einst = await ladeEinstellungen()
  const heute = datumKey()
  const ids: number[] = []
  await db.transaction('rw', db.eintraege, async () => {
    for (const [i, e] of liste.entries()) {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { id, fotoId, fotoIds, ...rest } = e
      const t = typ ?? e.typ
      let zp: number
      if (tag === heute) zp = Date.now() + i
      else {
        const alt = new Date(e.zeitpunkt)
        const [y, m, d] = tag.split('-').map(Number)
        zp = typ ? zeitpunktFuer(tag, t, einst.uhrzeiten, heute) + i : new Date(y, m - 1, d, alt.getHours(), alt.getMinutes()).getTime()
      }
      ids.push((await db.eintraege.add({ ...rest, typ: t, zeitpunkt: zp, datum: tag })) as number)
    }
  })
  return ids
}
