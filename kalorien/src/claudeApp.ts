import type { MahlzeitTyp } from './db'
import type { Schaetzung } from './ki'
import { CLAUDE_MIKRO_VORLAGE, mikroAusClaude } from './mikro'

// Schätzung über die Claude-App (Abo) statt API:
// App kopiert einen Prompt, Nutzer schickt ihn mit Foto in Claude,
// und fügt Claudes Antwort hier wieder ein.

export function claudePrompt(e: { text: string; typ: MahlzeitTyp; ml?: number; mitFoto: boolean }) {
  return [
    'Schätze die Nährwerte für mein Ernährungstagebuch.',
    e.mitFoto ? 'Das Foto hänge ich an.' : 'Ich habe kein Foto.',
    `Mahlzeit-Typ: ${e.typ}`,
    e.ml ? `Menge: ${e.ml} ml` : '',
    e.text.trim() ? `Beschreibung: ${e.text.trim()}` : '',
    '',
    'Regeln: realistisch für die sichtbare bzw. beschriebene Portion; Angaben im Text gehen vor; versteckte Fette (Öl, Butter, Sauce) mitrechnen.',
    'Antworte NUR mit diesem JSON in einem Codeblock, ohne weiteren Text:',
    `{"name":"…","portion":"…","gramm":0,"ml":null,"kcal":0,"eiweiss_g":0,"kohlenhydrate_g":0,"fett_g":0,"sicherheit":"hoch|mittel|niedrig","bestandteile":["…"],"rueckfrage":null,"mikro":${CLAUDE_MIKRO_VORLAGE}}`,
    'Bei Getränken ml statt gramm. Bei sicherheit "niedrig" eine kurze Frage in rueckfrage.',
    'mikro: geschätzte Mikronährstoffe für die ganze Portion (Einheit steht im Namen, _ug = Mikrogramm, Vitamin A als Retinol-Äquivalent). Zucker = enthaltener Zucker gesamt. Unbekannt = null, nichts erfinden.',
  ].filter((z) => z !== '').join('\n')
}

const zahl = (v: unknown) => {
  const n = typeof v === 'string' ? Number(v.replace(',', '.')) : Number(v)
  return Number.isFinite(n) && n >= 0 ? n : 0
}
const zahlOderNull = (v: unknown) => (v === null || v === undefined || v === '' ? null : zahl(v))

export function antwortLesen(text: string): Schaetzung {
  const start = text.indexOf('{')
  const ende = text.lastIndexOf('}')
  if (start < 0 || ende <= start) throw new Error('Kein JSON in der Antwort gefunden. Ganze Antwort von Claude kopieren.')
  let o: Record<string, unknown>
  try {
    o = JSON.parse(text.slice(start, ende + 1).replace(/[“”]/g, '"'))
  } catch {
    throw new Error('Antwort konnte nicht gelesen werden. Bitte nur den Codeblock von Claude kopieren.')
  }
  const s = String(o.sicherheit ?? 'mittel')
  return {
    name: String(o.name ?? 'Mahlzeit'),
    portion: String(o.portion ?? ''),
    gramm: zahlOderNull(o.gramm),
    ml: zahlOderNull(o.ml),
    kcal: Math.round(zahl(o.kcal)),
    eiweiss_g: zahl(o.eiweiss_g),
    kohlenhydrate_g: zahl(o.kohlenhydrate_g),
    fett_g: zahl(o.fett_g),
    sicherheit: s === 'hoch' || s === 'niedrig' ? s : 'mittel',
    bestandteile: Array.isArray(o.bestandteile) ? o.bestandteile.map(String) : [],
    rueckfrage: o.rueckfrage ? String(o.rueckfrage) : null,
    mikro: mikroAusClaude(o.mikro),
  }
}

// Entwurf überlebt den App-Wechsel (iOS lädt PWAs gern neu)
const KEY = 'snapkcal-entwurf'
export interface GespeicherterEntwurf {
  text: string
  typ: MahlzeitTyp
  ml: number
  foto?: string // dataURL
  wartetAufClaude: boolean
  /** gespeichert um (ms) – alte Entwürfe verfallen */
  zeit?: number
}

export async function entwurfSpeichern(e: Omit<GespeicherterEntwurf, 'foto'> & { foto?: Blob }) {
  let foto: string | undefined
  if (e.foto) {
    foto = await new Promise<string>((res) => {
      const r = new FileReader()
      r.onload = () => res(String(r.result))
      r.readAsDataURL(e.foto!)
    })
  }
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...e, foto, zeit: Date.now() }))
  } catch {
    localStorage.setItem(KEY, JSON.stringify({ ...e, foto: undefined, zeit: Date.now() }))
  }
}

export async function entwurfLaden(): Promise<(Omit<GespeicherterEntwurf, 'foto'> & { foto?: Blob }) | undefined> {
  const roh = localStorage.getItem(KEY)
  if (!roh) return
  const e = JSON.parse(roh) as GespeicherterEntwurf
  // Nur kurz nach dem Wechsel zur Claude-App wiederherstellen – sonst hängt das Foto ewig in der Erfassung
  if (!e.wartetAufClaude || !e.zeit || Date.now() - e.zeit > 30 * 60 * 1000) {
    localStorage.removeItem(KEY)
    return
  }
  const foto = e.foto ? await (await fetch(e.foto)).blob() : undefined
  return { ...e, foto }
}

export function entwurfLoeschen() {
  localStorage.removeItem(KEY)
}
