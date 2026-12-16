// Optional: eigene API (Cloudflare Worker, siehe kalorien-proxy). Gilt nur für „Claude fragen mit Bild“.
import type { Einstellungen, Sicherheit } from './db'
import { zuBase64 } from './bild'
import { ergebnisAusObjekt, type ClaudeErgebnis } from './claudeApp'
import type { Mikro } from './mikro'

/** Altes Format (eine Mahlzeit mit Summen) – bleibt lesbar */
export interface Schaetzung {
  name: string
  portion: string
  gramm: number | null
  ml: number | null
  kcal: number
  eiweiss_g: number
  kohlenhydrate_g: number
  fett_g: number
  sicherheit: Sicherheit
  bestandteile: string[]
  rueckfrage: string | null
  mikro?: Mikro
}

export async function schaetzen(
  e: Einstellungen,
  eingabe: { fotos: Blob[]; text: string },
): Promise<{ ergebnis: ClaudeErgebnis; roh: string }> {
  if (!e.proxy_url) throw new Error('Keine eigene API eingerichtet (Mehr → Claude).')
  const bilder = await Promise.all(eingabe.fotos.slice(0, 4).map(zuBase64))
  const body = {
    text: eingabe.text,
    hinweise: e.claude_hinweise || '',
    bilder,
    bild: bilder[0] ?? null, // ältere Proxy-Version
  }
  const r = await fetch(e.proxy_url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-app-token': e.proxy_token },
    body: JSON.stringify(body),
  })
  const roh = await r.text()
  if (!r.ok) {
    let msg = roh
    try {
      msg = JSON.parse(roh).fehler ?? roh
    } catch {
      /* Text bleibt */
    }
    throw new Error(`KI-Fehler (${r.status}): ${msg}`)
  }
  const ergebnis = ergebnisAusObjekt(JSON.parse(roh), roh)
  if (!ergebnis) throw new Error('Antwort der API nicht lesbar')
  return { ergebnis, roh }
}
