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
  /** Dauer-Hinweise aus den Einstellungen („Ich brate meistens mit Öl“) */
  hinweise?: string
  /** bis zu 4 Fotos (Teller, Packung, Nährwerttabelle), base64 JPEG ohne data:-Präfix */
  bilder?: string[]
  /** ältere App-Version: ein Foto */
  bild?: string | null
}

const SYSTEM = `Du schätzt Nährwerte für ein privates Ernährungstagebuch.
Du bekommst bis zu 4 Fotos (Teller, Packung, Nährwerttabelle) und/oder eine kurze deutsche Beschreibung.
- Nutze Bilder und Text zusammen. Angaben im Text (Größe, Menge, "mit Sahne", "0,5 l") gehen vor dem, was im Bild zu sehen ist.
- Eine Nährwerttabelle im Bild geht vor Schätzung.
- Rechne versteckte Fette wie Öl, Butter und Sauce mit.
- "name": kurzer Name der Mahlzeit. "lebensmittel": jedes Lebensmittel einzeln mit Menge ("einheit" "g", bei Getränken "ml"); kcal, Makros und "mikro" gelten für genau diese Menge.
- Schätze fehlende Mengen realistisch. "sicherheit": "hoch" bei klarer Portion, "niedrig" wenn Menge oder Inhalt kaum erkennbar sind.
- Fragen nur ins Feld "rueckfrage" (eine kurze Frage, die die Schätzung am meisten verbessert), sonst null.
- "mikro": Einheit steht im Feldnamen (_ug = Mikrogramm, Vitamin A als Retinol-Äquivalent). Unbekannt = null.
- Ist kein Essen zu erkennen und gibt es keinen Text, gib eine leere Liste und eine passende rueckfrage zurück.
Die Summen rechnet die App selbst. kcal als ganze Zahl, Makros in Gramm mit höchstens einer Nachkommastelle.`

const MIKRO_FELDER = [
  'ballaststoffe_g', 'zucker_g', 'salz_g', 'kalium_mg', 'calcium_mg', 'magnesium_mg', 'eisen_mg', 'zink_mg', 'jod_ug',
  'vitamin_a_ug', 'vitamin_d_ug', 'vitamin_e_mg', 'vitamin_c_mg', 'vitamin_b1_mg', 'vitamin_b2_mg', 'vitamin_b6_mg', 'folat_ug', 'vitamin_b12_ug',
] as const

// Gleiches Format wie die Claude-App-Wege (kalorien/src/claudeApp.ts → ANTWORT_FORMAT)
const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['name', 'lebensmittel', 'sicherheit', 'rueckfrage'],
  properties: {
    name: { type: 'string' },
    lebensmittel: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name', 'menge', 'einheit', 'kcal', 'eiweiss_g', 'kohlenhydrate_g', 'fett_g', 'mikro'],
        properties: {
          name: { type: 'string' },
          menge: { type: 'number' },
          einheit: { type: 'string', enum: ['g', 'ml'] },
          kcal: { type: 'number' },
          eiweiss_g: { type: 'number' },
          kohlenhydrate_g: { type: 'number' },
          fett_g: { type: 'number' },
          mikro: {
            type: 'object',
            additionalProperties: false,
            required: [...MIKRO_FELDER],
            properties: Object.fromEntries(MIKRO_FELDER.map((k) => [k, { type: ['number', 'null'] }])),
          },
        },
      },
    },
    sicherheit: { type: 'string', enum: ['hoch', 'mittel', 'niedrig'] },
    rueckfrage: { type: ['string', 'null'] },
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
    const hinweise = (a.hinweise ?? '').slice(0, 1000)
    const bilder = (a.bilder?.length ? a.bilder : a.bild ? [a.bild] : []).slice(0, 4)
    if (!bilder.length && !text.trim()) return json({ fehler: 'Foto oder Text nötig' }, 400, h)
    if (bilder.some((b) => b.length > 4_000_000)) return json({ fehler: 'Bild zu groß' }, 413, h)
    if (!(await limitPruefen(env))) return json({ fehler: 'Tageslimit erreicht' }, 429, h)

    const inhalt: Anthropic.Beta.BetaContentBlockParam[] = []
    for (const b of bilder) inhalt.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: b } })
    inhalt.push({
      type: 'text',
      text: [
        hinweise.trim() ? `Das gilt bei mir immer:\n${hinweise.trim()}` : '',
        text ? `Mein Essen: ${text}` : 'Keine Beschreibung, nur Fotos.',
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
