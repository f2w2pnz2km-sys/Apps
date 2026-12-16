// Passende Vorschläge nach Uhrzeit und Gewohnheit: „Dein Frühstück · 420 kcal“
// Grundlage sind die eigenen Einträge der letzten 60 Tage: gleiche Zusammenstellung einer
// Mahlzeit (gleiche Namen) an mehreren Tagen = Gewohnheit. Dazu gespeicherte Vorlagen.
import { db, datumKey, summe, type Eintrag, type MahlzeitTyp, type Vorlage } from './db'
import { tagVerschieben } from './ui/format'

export interface Vorschlag {
  schluessel: string
  titel: string
  unter: string
  kcal: number
  /** Einträge, die kopiert werden (aus dem letzten Mal) */
  eintraege: Eintrag[]
  vorlage?: Vorlage
  anzahl: number
}

const schluesselVon = (liste: Eintrag[]) => liste.map((e) => e.name.trim().toLowerCase()).sort().join('|')

/** Reine Rechnung (testbar): häufige Zusammenstellungen für einen Typ */
export function gewohnheiten(eintraege: Eintrag[], typ: MahlzeitTyp, mindestens = 2): Vorschlag[] {
  const proTag = new Map<string, Eintrag[]>()
  for (const e of eintraege) {
    if (e.typ !== typ) continue
    const l = proTag.get(e.datum) ?? []
    l.push(e)
    proTag.set(e.datum, l)
  }
  const gruppen = new Map<string, { tage: string[]; zuletzt: Eintrag[] }>()
  for (const [datum, liste] of proTag) {
    const k = schluesselVon(liste)
    const g = gruppen.get(k) ?? { tage: [], zuletzt: liste }
    g.tage.push(datum)
    if (datum >= g.tage.reduce((a, b) => (a > b ? a : b))) g.zuletzt = liste
    gruppen.set(k, g)
  }
  // Auch einzelne Lebensmittel, die oft in dieser Mahlzeit vorkommen (z. B. immer der Kaffee)
  const einzeln = new Map<string, { tage: Set<string>; zuletzt: Eintrag }>()
  for (const [datum, liste] of proTag) for (const e of liste) {
    const k = e.name.trim().toLowerCase()
    const g = einzeln.get(k) ?? { tage: new Set<string>(), zuletzt: e }
    g.tage.add(datum)
    if (e.datum >= g.zuletzt.datum) g.zuletzt = e
    einzeln.set(k, g)
  }
  const aus: Vorschlag[] = []
  for (const [k, g] of gruppen) {
    if (g.tage.length < mindestens) continue
    const kcal = Math.round(summe(g.zuletzt).kcal)
    aus.push({
      schluessel: 'g:' + k, titel: `Dein ${typ === 'Frühstück' ? 'Frühstück' : typ === 'Abend' ? 'Abendessen' : typ === 'Mittag' ? 'Mittagessen' : typ}`,
      unter: g.zuletzt.map((e) => e.name).join(', '), kcal, eintraege: g.zuletzt, anzahl: g.tage.length,
    })
  }
  for (const [k, g] of einzeln) {
    if (g.tage.size < Math.max(mindestens, 3) || gruppen.get(k)?.tage.length) continue
    aus.push({ schluessel: 'e:' + k, titel: g.zuletzt.name, unter: `${g.tage.size}× zum ${typ}`, kcal: Math.round(g.zuletzt.kcal), eintraege: [g.zuletzt], anzahl: g.tage.size })
  }
  return aus.sort((a, b) => b.anzahl - a.anzahl || b.kcal - a.kcal)
}

export async function vorschlaegeLaden(typ: MahlzeitTyp, heute = datumKey()): Promise<Vorschlag[]> {
  const von = tagVerschieben(heute, -60)
  const eintraege = await db.eintraege.where('datum').between(von, heute, true, false).toArray()
  const vorlagen = (await db.vorlagen.toArray()).filter((v) => v.typ === typ)
  const ausVorlagen: Vorschlag[] = vorlagen.map((v) => ({
    schluessel: 'v:' + v.id, titel: v.name, unter: v.teile.map((t) => t.name).join(', '),
    kcal: Math.round(v.teile.reduce((a, t) => a + t.kcal, 0)), eintraege: [], vorlage: v, anzahl: (v.anzahl ?? 0) + 100,
  }))
  return [...ausVorlagen, ...gewohnheiten(eintraege, typ)]
}

/** Gibt es genug eigene Einträge für diese Mahlzeit, um Vorschläge zu zeigen? (Heute-Zeile) */
export async function genugFuerVorschlaege(typ: MahlzeitTyp, heute = datumKey()): Promise<boolean> {
  const von = tagVerschieben(heute, -30)
  const tage = new Set((await db.eintraege.where('datum').between(von, heute, true, false).toArray()).filter((e) => e.typ === typ).map((e) => e.datum))
  return tage.size >= 3
}
