// Vorschlag mit einem Tipp eintragen (mit „Rückgängig“)
import { eintraegeLoeschen, type MahlzeitTyp } from './db'
import type { Vorschlag } from './vorschlaege'
import { eintraegeAufTag, vorlageEintragen } from './vorlagen'
import { toastRueckgaengig } from './ui/toast'
import { fmt } from './ui/format'

export async function vorschlagEintragen(v: Vorschlag, tag: string, typ: MahlzeitTyp) {
  const ids = v.vorlage ? await vorlageEintragen(v.vorlage, tag, typ) : await eintraegeAufTag(v.eintraege, tag, typ)
  toastRueckgaengig(`${v.titel} eingetragen · ${fmt(v.kcal)} kcal`, async () => { await eintraegeLoeschen(ids) })
}
