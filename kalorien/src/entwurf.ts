// Angefangene Mahlzeit (Korb, Text, Fotos, Typ, Tag) laufend in IndexedDB sichern –
// überlebt Neustart, App-Wechsel (z. B. zu Claude) und Updates.
import { db, type Entwurf } from './db'

const ALT_KEY = 'snapkcal-entwurf' // frühere Version (localStorage)
const GUELTIG = 24 * 60 * 60 * 1000 // ein Tag
const CLAUDE_GUELTIG = 3 * 60 * 60 * 1000

let timer: number | undefined
let letzter: Entwurf | undefined

export function istLeer(e: Pick<Entwurf, 'korb' | 'text' | 'fotos' | 'claude'>): boolean {
  return !e.korb.length && !e.text.trim() && !e.fotos.length && !e.claude
}

/** Entwurf merken (gebündelt, max. alle 300 ms) */
export function entwurfMerken(e: Omit<Entwurf, 'id' | 'zeit'>) {
  letzter = { ...e, id: 'aktuell', zeit: Date.now() }
  clearTimeout(timer)
  timer = window.setTimeout(entwurfJetztSpeichern, 300)
}

/** Sofort schreiben (z. B. bevor Claude geöffnet wird) */
export async function entwurfJetztSpeichern() {
  clearTimeout(timer)
  const e = letzter
  letzter = undefined
  if (!e) return
  try {
    if (istLeer(e)) await db.entwurf.delete('aktuell')
    else await db.entwurf.put(e)
  } catch {
    // Speicher voll: ohne Fotos versuchen
    try { await db.entwurf.put({ ...e, fotos: [] }) } catch { /* nichts zu machen */ }
  }
}

export async function entwurfLaden(): Promise<Entwurf | undefined> {
  await altenUebernehmen()
  const e = await db.entwurf.get('aktuell')
  if (!e) return undefined
  if (Date.now() - e.zeit > GUELTIG) {
    await db.entwurf.delete('aktuell')
    return undefined
  }
  return e
}

export async function entwurfLoeschen() {
  clearTimeout(timer)
  letzter = undefined
  await db.entwurf.delete('aktuell')
  localStorage.removeItem(ALT_KEY)
}

/** Wartet die App auf eine Antwort von Claude? (dann „Antwort einfügen“ ganz oben) */
export async function claudeWartet(): Promise<boolean> {
  try {
    const e = await entwurfLaden()
    return !!e?.claude && Date.now() - e.zeit < CLAUDE_GUELTIG
  } catch {
    return false
  }
}

/** Wurde gerade eben (≤ 30 min) etwas eingegeben? Dann nach Neustart direkt weitermachen */
export async function entwurfFrisch(): Promise<boolean> {
  try {
    const e = await entwurfLaden()
    return !!e && !istLeer(e) && Date.now() - e.zeit < 30 * 60 * 1000
  } catch {
    return false
  }
}

/** Entwurf der alten Version (localStorage) einmal übernehmen */
async function altenUebernehmen() {
  const roh = localStorage.getItem(ALT_KEY)
  if (!roh) return
  localStorage.removeItem(ALT_KEY)
  try {
    const a = JSON.parse(roh) as { text: string; typ: Entwurf['typ']; foto?: string; wartetAufClaude?: boolean; zeit?: number }
    if (!a.zeit || Date.now() - a.zeit > CLAUDE_GUELTIG) return
    const foto = a.foto ? await (await fetch(a.foto)).blob() : undefined
    await db.entwurf.put({
      id: 'aktuell', tag: new Date(a.zeit).toISOString().slice(0, 10), typ: a.typ, typGewaehlt: true, text: a.text ?? '',
      korb: [], fotos: foto ? [foto] : [], claude: a.wartetAufClaude ? 'mit-bild' : undefined, zeit: a.zeit,
    })
  } catch {
    /* alter Entwurf kaputt – egal */
  }
}
