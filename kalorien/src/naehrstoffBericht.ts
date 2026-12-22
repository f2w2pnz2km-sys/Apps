// Nährstoff-Bericht über mehrere Tage: Was fehlt regelmäßig, was ist zu viel?
import type { Eintrag, Geschlecht } from './db'
import { MIKRO_KEYS, mikroSkalieren, NAEHRSTOFFE, tagesziel, type Mikro, type Naehrstoff } from './mikro'
import { lmNachName } from './mikroSchaetzen'
import { tagMikro, type TagMikro } from './mikroTag'

export interface Bericht {
  tage: number
  schnitt: Mikro
  abdeckung: number
  quellen: TagMikro['quellen']
  wenig: { n: Naehrstoff; wert: number; ziel: number; prozent: number }[]
  viel: { n: Naehrstoff; wert: number; ziel: number; prozent: number; aus: string[] }[]
}

/** Namen vorab nachschlagen, in kleinen Häppchen – so ruckelt nichts, auch bei hunderten Lebensmitteln */
export async function berichtVorbereiten(eintraege: Eintrag[], abgebrochen: () => boolean): Promise<void> {
  const namen = new Set<string>()
  for (const e of eintraege) {
    if (e.komponenten?.length) for (const k of e.komponenten) namen.add(k.name)
    else namen.add(e.name)
  }
  let ab = performance.now()
  for (const n of namen) {
    lmNachName(n) // merkt sich das Ergebnis
    if (performance.now() - ab < 12) continue
    await new Promise((r) => setTimeout(r))
    if (abgebrochen()) return
    ab = performance.now()
  }
}

export function naehrstoffBericht(eintraege: Eintrag[], tage: number, geschlecht: Geschlecht): Bericht | undefined {
  if (!eintraege.length || tage < 1) return undefined
  const t = tagMikro(eintraege)
  const schnitt = mikroSkalieren(t.summe, 1 / tage) ?? {}
  const zeilen = NAEHRSTOFFE.filter((n) => MIKRO_KEYS.includes(n.key)).map((n) => {
    const ziel = tagesziel(n, geschlecht)
    const wert = schnitt[n.key] ?? 0
    return { n, wert, ziel, prozent: ziel ? (wert / ziel) * 100 : 0 }
  })
  return {
    tage, schnitt, abdeckung: t.abdeckung, quellen: t.quellen,
    // Vitamin D kommt vor allem von der Sonne – kein sinnvoller Essens-Hinweis
    wenig: zeilen.filter((z) => z.n.art !== 'max' && z.n.key !== 'vD' && z.prozent < 70)
      .sort((a, b) => a.prozent - b.prozent).slice(0, 4),
    viel: zeilen.filter((z) => z.n.art === 'max' && z.prozent > 100)
      .sort((a, b) => b.prozent - a.prozent).map((z) => ({ ...z, aus: (t.quellen[z.n.key] ?? []).slice(0, 3).map((q) => q.name) })),
  }
}
