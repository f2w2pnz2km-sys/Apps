// Mikronährstoffe von Einträgen und Tagen ausrechnen.
import { LM_NACH_ID } from './erkennung/lebensmittel'
import type { Komponente } from './erkennung/text'
import { mikroAddieren, mikroLeer, mikroSkalieren, type Mikro, type MikroKey } from './mikro'
import { mikro100NachName, mikroFuerPortion } from './mikroSchaetzen'

interface MitMikro {
  name: string
  kcal: number
  gramm?: number
  ml?: number
  komponenten?: Komponente[]
  mikro?: Mikro
}

/** Mikros eines Bestandteils (absolut). Schnelleinträge (%) haben keine. */
export function komponenteMikro(k: Komponente): Mikro | undefined {
  if (k.enthalten || k.einheit === '%' || k.menge <= 0) return undefined
  // eigene Werte → Datenbank (über die ID) → Datenbank (über den Namen, z. B. alte gelernte Einträge)
  const m100 = (mikroLeer(k.mikro100) ? undefined : k.mikro100) ?? LM_NACH_ID.get(k.lmId)?.mikro ?? mikro100NachName(k.name)
  return mikroSkalieren(m100, k.menge / 100)
}

/** Teile eines Eintrags mit ihren Mikros (für „woher kommt’s“) */
function teile(e: MitMikro): { name: string; kcal: number; mikro?: Mikro }[] {
  const aktiv = (e.komponenten ?? []).filter((k) => !k.enthalten && k.menge > 0)
  if (aktiv.length) return aktiv.map((k) => ({ name: k.name, kcal: k.kcal, mikro: komponenteMikro(k) }))
  // Ohne eigene Werte (z. B. Barcode/Claude ohne Mikros): Richtwerte aus der Datenbank über den Namen
  const mikro = mikroLeer(e.mikro) ? (e.kcal > 0 ? mikroFuerPortion(e.name, e.gramm ?? e.ml, e.kcal) : undefined) : e.mikro
  return [{ name: e.name, kcal: e.kcal, mikro }]
}

export function eintragMikro(e: MitMikro): Mikro | undefined {
  let s: Mikro = {}
  let da = false
  for (const t of teile(e)) {
    if (!t.mikro) continue
    s = mikroAddieren(s, t.mikro)
    da = true
  }
  return da ? s : undefined
}

export interface TagMikro {
  summe: Mikro
  /** Anteil der kcal, für die Mikro-Werte bekannt sind (0–1) */
  abdeckung: number
  /** Einträge bzw. Teile ohne Werte */
  ohne: string[]
  /** pro Nährstoff: die größten Lieferanten */
  quellen: Partial<Record<MikroKey, { name: string; wert: number }[]>>
}

export function tagMikro(eintraege: MitMikro[]): TagMikro {
  let summe: Mikro = {}
  let kcalAlle = 0
  let kcalMit = 0
  const ohne: string[] = []
  const nachName = new Map<string, Mikro>()
  for (const e of eintraege) {
    for (const t of teile(e)) {
      kcalAlle += Math.max(0, t.kcal)
      if (!t.mikro) {
        if (t.kcal > 0) ohne.push(t.name)
        continue
      }
      kcalMit += Math.max(0, t.kcal)
      summe = mikroAddieren(summe, t.mikro)
      nachName.set(t.name, mikroAddieren(nachName.get(t.name) ?? {}, t.mikro))
    }
  }
  const quellen: TagMikro['quellen'] = {}
  for (const key of Object.keys(summe) as MikroKey[]) {
    quellen[key] = [...nachName.entries()]
      .map(([name, m]) => ({ name, wert: m[key] ?? 0 }))
      .filter((q) => q.wert > 0)
      .sort((a, b) => b.wert - a.wert)
      .slice(0, 4)
  }
  return { summe, abdeckung: kcalAlle ? kcalMit / kcalAlle : 1, ohne: [...new Set(ohne)], quellen }
}
