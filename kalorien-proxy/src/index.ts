import Anthropic from '@anthropic-ai/sdk'

interface Env {
  ANTHROPIC_API_KEY: string
  APP_TOKEN: string
  MODEL: string
  TAGESLIMIT: string
  ERLAUBTE_ORIGIN: string
  LIMIT?: KVNamespace
}

interface Anfrage {
  text?: string
  typ?: string
  ml?: number | null
  bild?: string | null // base64 JPEG ohne data:-Präfix
}

const SYSTEM = `Du schätzt Kalorien und Nährwerte von Essen und Getränken für ein privates Ernährungstagebuch.
Du bekommst ein Foto und/oder eine kurze deutsche Beschreibung, dazu den Mahlzeit-Typ.
- Schätze realistisch für die sichtbare bzw. beschriebene Portion. Angaben im Text (Größe, Menge, "mit Sahne", "0,5 l") haben Vorrang vor dem Foto.
- Denk an versteckte Fette: Öl, Butter, Saucen, Dressing.
- "sicherheit": "hoch" bei klarer Portion und bekanntem Gericht, "niedrig" wenn Menge oder Inhalt kaum erkennbar sind.
- Bei "niedrig" stelle in "rueckfrage" eine kurze Frage, die die Schätzung am meisten verbessern würde (z. B. nach der Menge); sonst null.
- "bestandteile": die Hauptkomponenten, kurz und auf Deutsch.
- Bei Getränken "ml" setzen (vorgegebene Menge übernehmen, falls angegeben), "gramm" null. Bei Essen "gramm" schätzen, "ml" null.
- Ist auf dem Foto kein Essen oder Getränk zu erkennen und gibt es keinen Text, gib kcal 0, sicherheit "niedrig" und eine passende rueckfrage zurück.
- "mikro": geschätzte Mikronährstoffe für die ganze Portion; die Einheit steht im Feldnamen (_ug = Mikrogramm, Vitamin A als Retinol-Äquivalent). Zucker = enthaltener Zucker gesamt. Ist ein Wert nicht sinnvoll schätzbar, null.
Alle Zahlen sind Schätzwerte; kcal als ganze Zahl, Makros in Gramm mit höchstens einer Nachkommastelle.`

const MIKRO_FELDER = [
  'ballaststoffe_g', 'zucker_g', 'salz_g', 'kalium_mg', 'calcium_mg', 'magnesium_mg', 'eisen_mg', 'zink_mg', 'jod_ug',
  'vitamin_a_ug', 'vitamin_d_ug', 'vitamin_e_mg', 'vitamin_c_mg', 'vitamin_b1_mg', 'vitamin_b2_mg', 'vitamin_b6_mg', 'folat_ug', 'vitamin_b12_ug',
] as const

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['name', 'portion', 'gramm', 'ml', 'kcal', 'eiweiss_g', 'kohlenhydrate_g', 'fett_g', 'sicherheit', 'bestandteile', 'rueckfrage', 'mikro'],
  properties: {
    name: { type: 'string' },
    portion: { type: 'string' },
    gramm: { type: ['number', 'null'] },
    ml: { type: ['number', 'null'] },
    kcal: { type: 'number' },
    eiweiss_g: { type: 'number' },
    kohlenhydrate_g: { type: 'number' },
    fett_g: { type: 'number' },
    sicherheit: { type: 'string', enum: ['hoch', 'mittel', 'niedrig'] },
    bestandteile: { type: 'array', items: { type: 'string' } },
    rueckfrage: { type: ['string', 'null'] },
    mikro: {
      type: 'object',
      additionalProperties: false,
      required: [...MIKRO_FELDER],
      properties: Object.fromEntries(MIKRO_FELDER.map((k) => [k, { type: ['number', 'null'] }])),
    },
  },
} as const

function cors(env: Env, req: Request): Record<string, string> {
  const origin = req.headers.get('origin') ?? ''
  const erlaubt = origin === env.ERLAUBTE_ORIGIN || origin.startsWith('http://localhost:')
  return {
    'access-control-allow-origin': erlaubt ? origin : env.ERLAUBTE_ORIGIN,
    'access-control-allow-methods': 'POST, OPTIONS',
    'access-control-allow-headers': 'content-type, x-app-token',
    vary: 'origin',
  }
}

function json(body: unknown, status: number, headers: Record<string, string>) {
  return new Response(JSON.stringify(body), { status, headers: { ...headers, 'content-type': 'application/json; charset=utf-8' } })
}

async function limitPruefen(env: Env): Promise<boolean> {
  if (!env.LIMIT) return true
  const key = `n:${new Date().toISOString().slice(0, 10)}`
  const n = Number((await env.LIMIT.get(key)) ?? 0)
  if (n >= Number(env.TAGESLIMIT || 60)) return false
  await env.LIMIT.put(key, String(n + 1), { expirationTtl: 60 * 60 * 48 })
  return true
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const h = cors(env, req)
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: h })
    if (req.method !== 'POST') return json({ fehler: 'Nur POST' }, 405, h)
    if (!env.APP_TOKEN || req.headers.get('x-app-token') !== env.APP_TOKEN) return json({ fehler: 'Token falsch' }, 401, h)

    let a: Anfrage
    try {
      a = await req.json()
    } catch {
      return json({ fehler: 'Ungültiges JSON' }, 400, h)
    }
    const text = (a.text ?? '').slice(0, 500)
    if (!a.bild && !text.trim()) return json({ fehler: 'Foto oder Text nötig' }, 400, h)
    if (a.bild && a.bild.length > 4_000_000) return json({ fehler: 'Bild zu groß' }, 413, h)
    if (!(await limitPruefen(env))) return json({ fehler: 'Tageslimit erreicht' }, 429, h)

    const inhalt: Anthropic.Beta.BetaContentBlockParam[] = []
    if (a.bild) inhalt.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: a.bild } })
    inhalt.push({
      type: 'text',
      text: [
        `Mahlzeit-Typ: ${a.typ ?? 'unbekannt'}`,
        a.ml ? `Menge laut Nutzer: ${a.ml} ml` : '',
        text ? `Beschreibung: ${text}` : 'Keine Beschreibung, nur Foto.',
      ].filter(Boolean).join('\n'),
    })

    const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY })
    try {
      const res = await client.beta.messages.create({
        model: env.MODEL || 'claude-opus-5-5',
        max_tokens: 16000,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        output_config: { effort: 'medium', format: { type: 'json_schema', schema: SCHEMA } },
        system: SYSTEM,
        messages: [{ role: 'user', content: inhalt }],
      })
      if (res.stop_reason === 'refusal') return json({ fehler: 'KI hat die Anfrage abgelehnt' }, 422, h)
      if (res.stop_reason === 'max_tokens') return json({ fehler: 'Antwort abgeschnitten' }, 502, h)
      const block = res.content.find((b) => b.type === 'text')
      if (!block || block.type !== 'text') return json({ fehler: 'Keine Antwort' }, 502, h)
      const daten = JSON.parse(block.text)
      return json(daten, 200, h)
    } catch (e) {
      if (e instanceof Anthropic.RateLimitError) return json({ fehler: 'KI ausgelastet, gleich nochmal versuchen' }, 429, h)
      if (e instanceof Anthropic.AuthenticationError) return json({ fehler: 'API-Schlüssel ungültig' }, 500, h)
      if (e instanceof Anthropic.APIError) return json({ fehler: `KI-Fehler ${e.status ?? ''}` }, 502, h)
      return json({ fehler: 'Unbekannter Fehler' }, 500, h)
    }
  },
} satisfies ExportedHandler<Env>
