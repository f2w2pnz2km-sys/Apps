import type { Einstellungen, MahlzeitTyp, Sicherheit } from './db'
import { zuBase64 } from './bild'
import { mikroAusClaude, type Mikro } from './mikro'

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
  eingabe: { foto?: Blob; text: string; typ: MahlzeitTyp; ml?: number },
): Promise<{ schaetzung: Schaetzung; roh: string }> {
  if (!e.proxy_url) throw new Error('Kein KI-Proxy eingerichtet (Einstellungen).')
  const body = {
    text: eingabe.text,
    typ: eingabe.typ,
    ml: eingabe.ml ?? null,
    bild: eingabe.foto ? await zuBase64(eingabe.foto) : null,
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
  const s = JSON.parse(roh) as Schaetzung & { mikro?: unknown }
  return { schaetzung: { ...s, mikro: mikroAusClaude(s.mikro) }, roh }
}
