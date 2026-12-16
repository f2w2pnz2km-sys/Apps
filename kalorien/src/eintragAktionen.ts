// Aktionen für einen Eintrag (Wischen, Menü) – alle mit „Rückgängig“
import { db, datumKey, eintraegeLoeschen, MAHLZEIT_TYPEN, type Eintrag, type MahlzeitTyp } from './db'
import { eintraegeAufTag } from './vorlagen'
import { menue } from './ui/dialoge'
import { toastRueckgaengig } from './ui/toast'
import { tagTitel, zuDatum } from './ui/format'

const tagText = (t: string) => {
  const x = tagTitel(t)
  return x === 'Heute' || x === 'Gestern' ? x.toLowerCase() : zuDatum(t).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' })
}

export async function loeschen(liste: Eintrag[]) {
  const zurueck = await eintraegeLoeschen(liste.map((e) => e.id!))
  toastRueckgaengig(liste.length === 1 ? `„${liste[0].name}“ gelöscht` : `${liste.length} Einträge gelöscht`, zurueck)
}

export async function nochmalHeute(e: Eintrag) {
  const ids = await eintraegeAufTag([e], datumKey())
  toastRueckgaengig(`„${e.name}“ heute nochmal eingetragen`, async () => { await db.eintraege.bulkDelete(ids) })
}

export async function kopierenAuf(liste: Eintrag[], tag: string, typ?: MahlzeitTyp) {
  const ids = await eintraegeAufTag(liste, tag, typ)
  toastRueckgaengig(`${liste.length === 1 ? `„${liste[0].name}“` : `${liste.length} Einträge`} auf ${tagText(tag)} kopiert`, async () => { await db.eintraege.bulkDelete(ids) })
}

export async function verschieben(e: Eintrag, tag: string) {
  const alt = { datum: e.datum, zeitpunkt: e.zeitpunkt }
  const a = new Date(e.zeitpunkt)
  const d = zuDatum(tag)
  d.setHours(a.getHours(), a.getMinutes())
  await db.eintraege.update(e.id!, { datum: tag, zeitpunkt: d.getTime() })
  toastRueckgaengig(`„${e.name}“ auf ${tagText(tag)} verschoben`, async () => { await db.eintraege.update(e.id!, alt) })
}

export async function typAendern(e: Eintrag) {
  const t = await menue('Andere Mahlzeit', MAHLZEIT_TYPEN.filter((x) => x !== e.typ).map((x) => ({ label: x, wert: x })))
  if (!t) return
  const alt = e.typ
  await db.eintraege.update(e.id!, { typ: t as MahlzeitTyp })
  toastRueckgaengig(`„${e.name}“ jetzt bei ${t}`, async () => { await db.eintraege.update(e.id!, { typ: alt }) })
}

/** Menü bei langem Drücken. „anderer Tag“ braucht einen Kalender → Rückgabe 'tag' */
export async function eintragMenue(e: Eintrag, bearbeiten: () => void): Promise<'tag' | undefined> {
  const w = await menue(e.name, [
    { label: 'Bearbeiten', wert: 'bearbeiten' },
    { label: 'Kopieren (gleicher Tag)', wert: 'kopieren' },
    { label: 'Heute nochmal essen', wert: 'nochmal' },
    { label: 'Auf anderen Tag …', wert: 'tag' },
    { label: 'Andere Mahlzeit …', wert: 'typ' },
    { label: 'Löschen', wert: 'loeschen', gefahr: true },
  ])
  if (w === 'bearbeiten') bearbeiten()
  if (w === 'kopieren') await kopierenAuf([e], e.datum)
  if (w === 'nochmal') await nochmalHeute(e)
  if (w === 'typ') await typAendern(e)
  if (w === 'loeschen') await loeschen([e])
  return w === 'tag' ? 'tag' : undefined
}
