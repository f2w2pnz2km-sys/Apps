// Schätzung über die Claude-App (Abo) statt API.
// Zwei Wege:
//  a) „Claude fragen mit Bild“: Fotos aus der App + optionale Infos + fertige Anweisung → Teilen-Menü
//  b) „Claude fragen ohne Infos“: nur die Anweisung kopieren und Claude öffnen; Essen, Erklärung
//     und Bilder gibt man erst in Claude ein.
// Antwort (Codeblock) zurück in die App kopieren → „Antwort einfügen“.
import type { Sicherheit } from './db'
import type { Komponente } from './erkennung/text'
import { CLAUDE_MIKRO_VORLAGE, mikroAusClaude, mikroSkalieren, type Mikro } from './mikro'

/** Gemeinsames Antwort-Format (beide Wege und eigene API) */
export const ANTWORT_FORMAT =
  `{"name":"Name der Mahlzeit","lebensmittel":[{"name":"…","menge":0,"einheit":"g","kcal":0,"eiweiss_g":0,"kohlenhydrate_g":0,"fett_g":0,"alkohol_vol":0,"mikro":${CLAUDE_MIKRO_VORLAGE}}],"sicherheit":"hoch|mittel|niedrig","rueckfrage":null}`

const FORMAT_HINWEIS =
  'Jedes Lebensmittel einzeln mit seiner Menge (einheit "g" oder bei Getränken "ml"); kcal, Makros und mikro gelten für genau diese Menge. ' +
  'mikro: Einheit steht im Feldnamen (_ug = Mikrogramm, Vitamin A als Retinol-Äquivalent), unbekannt = null. alkohol_vol: Vol-% bei alkoholischen Getränken, sonst 0. rueckfrage: null oder eine kurze Frage.'

/** Woran die App erkennt, dass noch die Anweisung statt einer Antwort kopiert ist */
export const ANWEISUNG_MARKE = 'MEIN ESSEN (hier schreibe ich):'

function hinweisZeilen(hinweise: string): string[] {
  const h = hinweise.trim()
  return h ? ['Das gilt bei mir immer:', ...h.split('\n').map((z) => z.trim()).filter(Boolean)] : []
}

/** Weg b) Anweisung ohne Daten aus der App – nur die Dauer-Hinweise aus den Einstellungen */
export function vorlageOhneInfos(hinweise = ''): string {
  return [
    'Du schätzt Nährwerte für mein Ernährungstagebuch.',
    'Ganz unten steht, was ich gegessen oder getrunken habe. Vielleicht hänge ich auch Bilder an. Nutze beides zusammen. Meine Angaben gehen vor dem, was du im Bild siehst.',
    'Mein Text ist nur eine Erklärung für dich. Wiederhole oder kommentiere ihn nicht, auch nicht im Code.',
    'Rechne versteckte Fette wie Öl, Butter und Sauce mit. Eine Nährwerttabelle im Bild geht vor Schätzung.',
    'Antworte NUR mit einem Codeblock in genau diesem Format, kein Text davor oder danach:',
    '```json',
    ANTWORT_FORMAT,
    '```',
    FORMAT_HINWEIS,
    'Schätze fehlende Mengen realistisch und setze die Sicherheit passend. Fragen nur ins Feld rueckfrage.',
    'Steht unten noch nichts und ist kein Bild dabei, antworte nur: „Was hast du gegessen?“ Danach wieder nur der Codeblock.',
    'Bei einer Korrektur schick den kompletten Codeblock neu. Nenne ich eine neue Mahlzeit, schick nur für diese einen neuen Codeblock.',
    ...hinweisZeilen(hinweise),
    ANWEISUNG_MARKE,
    '',
  ].join('\n')
}

/** Für das Alkohol-Blatt: Zutaten des Getränks einzeln, damit man sie danach per Regler anpassen kann */
export function vorlageGetraenk(hinweise = ''): string {
  return vorlageOhneInfos(hinweise).replace(ANWEISUNG_MARKE, [
    'Es geht um EIN Glas eines Getränks. Gib jede Zutat einzeln an (z. B. Limo und Likör getrennt), immer in ml. alkohol_vol ist der Alkoholgehalt der reinen Zutat laut Etikett.',
    'Eiswürfel weglassen.',
    ANWEISUNG_MARKE,
  ].join('\n'))
}

/** Weg a) Anweisung mit Fotos aus der App und optionalen Infos */
export function vorlageMitBild(e: { hinweise?: string; text?: string; fotos: number }): string {
  const bilder = e.fotos === 1 ? 'Ich hänge ein Foto an' : e.fotos > 1 ? `Ich hänge ${e.fotos} Fotos an (z. B. Teller, Packung, Nährwerttabelle)` : 'Ich hänge gleich ein Foto an'
  return [
    'Du schätzt Nährwerte für mein Ernährungstagebuch.',
    `${bilder}. Ganz unten steht vielleicht noch, was drauf ist. Nutze beides zusammen. Meine Angaben gehen vor dem, was du im Bild siehst.`,
    'Mein Text ist nur eine Erklärung für dich. Wiederhole oder kommentiere ihn nicht, auch nicht im Code.',
    'Rechne versteckte Fette wie Öl, Butter und Sauce mit. Eine Nährwerttabelle im Bild geht vor Schätzung.',
    'Antworte NUR mit einem Codeblock in genau diesem Format, kein Text davor oder danach:',
    '```json',
    ANTWORT_FORMAT,
    '```',
    FORMAT_HINWEIS,
    'Schätze fehlende Mengen realistisch und setze die Sicherheit passend. Fragen nur ins Feld rueckfrage.',
    'Bei einer Korrektur schick den kompletten Codeblock neu.',
    ...hinweisZeilen(e.hinweise ?? ''),
    ANWEISUNG_MARKE,
    e.text?.trim() ?? '',
  ].join('\n')
}

/** Nochmal fragen (Rückfrage beantwortet) – mit dem bisherigen Ergebnis */
export function vorlageNochmal(e: { hinweise?: string; bisher: string; antwort: string }): string {
  return [
    vorlageOhneInfos(e.hinweise).replace(new RegExp(`${ANWEISUNG_MARKE}\\n$`), '').trimEnd(),
    'Bisheriges Ergebnis von dir:',
    '```json',
    e.bisher,
    '```',
    ANWEISUNG_MARKE,
    `Antwort auf deine Rückfrage: ${e.antwort.trim()}`,
  ].join('\n')
}

// ── Antwort lesen ────────────────────────────────────────────────────

export interface ClaudeLebensmittel {
  name: string
  menge: number
  einheit: 'g' | 'ml'
  kcal: number
  eiweiss_g: number
  kohlenhydrate_g: number
  fett_g: number
  mikro?: Mikro
  /** Vol-% (nur bei alkoholischen Getränken) */
  alkohol_vol?: number
}

export interface ClaudeErgebnis {
  name: string
  lebensmittel: ClaudeLebensmittel[]
  sicherheit: Sicherheit
  rueckfrage: string | null
  /** nur altes Format */
  portion?: string
  bestandteile?: string[]
  /** der gelesene JSON-Text (für „Nochmal fragen“) */
  json: string
  altFormat: boolean
}

export class AnweisungStattAntwort extends Error {
  constructor() {
    super('In der Zwischenablage ist noch die Anweisung, nicht Claudes Antwort. In Claude den Codeblock der Antwort kopieren (Kopieren-Symbol am Codeblock) und dann hier einfügen.')
    this.name = 'AnweisungStattAntwort'
  }
}

const zahl = (v: unknown) => {
  const n = typeof v === 'string' ? Number(v.replace(',', '.').replace(/[^\d.-]/g, '')) : Number(v)
  return Number.isFinite(n) && n >= 0 ? n : 0
}
const r1 = (n: number) => Math.round(n * 10) / 10
const sicherheitAus = (v: unknown): Sicherheit => {
  const s = String(v ?? 'mittel').toLowerCase()
  return s === 'hoch' || s === 'niedrig' ? s : 'mittel'
}

/** Alle Kandidaten für JSON: Codeblöcke (letzter zuerst), dann ausgeglichene {…} von hinten */
function kandidaten(text: string): string[] {
  const liste: string[] = []
  const bloecke = [...text.matchAll(/```[a-zA-Z]*\s*([\s\S]*?)```/g)].map((m) => m[1].trim())
  liste.push(...bloecke.reverse())
  // Objekte auf oberster Ebene finden (falls kein Codeblock oder Codeblock kaputt)
  const objekte: string[] = []
  let tiefe = 0, start = -1, inString = false, escape = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (inString) {
      if (escape) escape = false
      else if (c === '\\') escape = true
      else if (c === '"' || c === '“' || c === '”') inString = false
      continue
    }
    if (c === '"' || c === '“' || c === '”') inString = true
    else if (c === '{') { if (tiefe === 0) start = i; tiefe++ }
    else if (c === '}' && tiefe > 0) { tiefe--; if (tiefe === 0 && start >= 0) objekte.push(text.slice(start, i + 1)) }
  }
  liste.push(...objekte.reverse())
  if (text.includes('{')) liste.push(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1))
  return liste
}

function parse(s: string): Record<string, unknown> | undefined {
  try {
    const o = JSON.parse(s.replace(/[“”„]/g, '"'))
    return o && typeof o === 'object' && !Array.isArray(o) ? o : undefined
  } catch {
    return undefined
  }
}

/** Platzhalter aus der Anweisung (nur Nullen, Name „…“)? */
function istVorlage(o: Record<string, unknown>): boolean {
  const lm = o.lebensmittel
  if (o.name === 'Name der Mahlzeit') return true
  if (Array.isArray(lm) && lm.length && lm.every((x) => x && (x as { name?: string }).name === '…' && !zahl((x as { kcal?: unknown }).kcal))) return true
  return o.name === '…' && !zahl(o.kcal)
}

function lebensmittelAus(x: unknown): ClaudeLebensmittel | undefined {
  if (!x || typeof x !== 'object') return undefined
  const o = x as Record<string, unknown>
  const name = String(o.name ?? '').trim()
  if (!name) return undefined
  const einheit = String(o.einheit ?? '').toLowerCase().startsWith('ml') || (o.ml && !o.gramm) ? 'ml' : 'g'
  return {
    name,
    menge: Math.round(zahl(o.menge ?? o.gramm ?? o.ml)),
    einheit,
    kcal: Math.round(zahl(o.kcal)),
    eiweiss_g: r1(zahl(o.eiweiss_g)),
    kohlenhydrate_g: r1(zahl(o.kohlenhydrate_g)),
    fett_g: r1(zahl(o.fett_g)),
    mikro: mikroAusClaude(o.mikro),
    ...(zahl(o.alkohol_vol) > 0 ? { alkohol_vol: Math.min(96, r1(zahl(o.alkohol_vol))) } : {}),
  }
}

/** Ein gelesenes Objekt in das Ergebnis umwandeln (neues und altes Format) */
export function ergebnisAusObjekt(o: Record<string, unknown>, json = JSON.stringify(o)): ClaudeErgebnis | undefined {
  if (Array.isArray(o.lebensmittel)) {
    const lebensmittel = o.lebensmittel.map(lebensmittelAus).filter((x): x is ClaudeLebensmittel => !!x)
    return {
      name: String(o.name ?? '').trim() || lebensmittel.map((l) => l.name).slice(0, 3).join(' + ') || 'Mahlzeit',
      lebensmittel,
      sicherheit: sicherheitAus(o.sicherheit),
      rueckfrage: o.rueckfrage ? String(o.rueckfrage) : null,
      json,
      altFormat: false,
    }
  }
  if (o.kcal === undefined && o.name === undefined) return undefined
  // altes Format: eine Mahlzeit mit Summen
  const ml = o.ml !== null && o.ml !== undefined && o.ml !== '' ? zahl(o.ml) : 0
  const gramm = o.gramm !== null && o.gramm !== undefined && o.gramm !== '' ? zahl(o.gramm) : 0
  const name = String(o.name ?? 'Mahlzeit')
  return {
    name,
    lebensmittel: [{
      name, menge: Math.round(ml || gramm), einheit: ml && !gramm ? 'ml' : 'g',
      kcal: Math.round(zahl(o.kcal)), eiweiss_g: zahl(o.eiweiss_g), kohlenhydrate_g: zahl(o.kohlenhydrate_g), fett_g: zahl(o.fett_g),
      mikro: mikroAusClaude(o.mikro),
    }],
    sicherheit: sicherheitAus(o.sicherheit),
    rueckfrage: o.rueckfrage ? String(o.rueckfrage) : null,
    portion: o.portion ? String(o.portion) : undefined,
    bestandteile: Array.isArray(o.bestandteile) ? o.bestandteile.map(String) : [],
    json,
    altFormat: true,
  }
}

/** Claudes Antwort lesen: letzter gültiger Codeblock zählt, Text drumherum wird ignoriert */
export function antwortLesen(text: string): ClaudeErgebnis {
  const anweisungDrin = text.includes(ANWEISUNG_MARKE) || text.includes('Du schätzt Nährwerte für mein Ernährungstagebuch')
  for (const k of kandidaten(text)) {
    const o = parse(k)
    if (!o || istVorlage(o)) continue
    const e = ergebnisAusObjekt(o, k.trim())
    if (e && (e.lebensmittel.length || e.rueckfrage)) return e
  }
  if (anweisungDrin) throw new AnweisungStattAntwort()
  if (!text.includes('{')) throw new Error('Kein Codeblock in der Antwort gefunden. In Claude den Codeblock kopieren und hier einfügen.')
  throw new Error('Antwort konnte nicht gelesen werden. Bitte nur den Codeblock von Claude kopieren.')
}

/** Summen rechnet die App selbst */
export function ergebnisSumme(e: Pick<ClaudeErgebnis, 'lebensmittel'>) {
  return e.lebensmittel.reduce(
    (s, l) => ({
      kcal: s.kcal + l.kcal,
      eiweiss_g: r1(s.eiweiss_g + l.eiweiss_g),
      kohlenhydrate_g: r1(s.kohlenhydrate_g + l.kohlenhydrate_g),
      fett_g: r1(s.fett_g + l.fett_g),
    }),
    { kcal: 0, eiweiss_g: 0, kohlenhydrate_g: 0, fett_g: 0 },
  )
}

/** Ein Lebensmittel von Claude als Bestandteil (Menge bleibt änderbar) */
export function alsKomponente(l: ClaudeLebensmittel): Komponente {
  const hatMenge = l.menge > 0
  const f = hatMenge ? 100 / l.menge : 1
  return {
    lmId: 'claude',
    name: l.name,
    menge: hatMenge ? l.menge : 100,
    einheit: hatMenge ? l.einheit : '%',
    kcal: l.kcal, eiweiss_g: l.eiweiss_g, kohlenhydrate_g: l.kohlenhydrate_g, fett_g: l.fett_g,
    explizit: true,
    pro100: { kcal: l.kcal * f, eiweiss: l.eiweiss_g * f, kh: l.kohlenhydrate_g * f, fett: l.fett_g * f },
    mikro100: mikroSkalieren(l.mikro, f),
    ...(l.alkohol_vol ? { vol: l.alkohol_vol } : {}),
  }
}

// ── Kopieren und Öffnen ─────────────────────────────────────────────

/** Text in die Zwischenablage. Muss direkt im Tipp aufgerufen werden (iOS). */
export async function kopieren(text: string): Promise<boolean> {
  try {
    if (!navigator.clipboard?.writeText) throw new Error('keine Zwischenablage')
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    // Rückfall: altes execCommand
    try {
      const t = document.createElement('textarea')
      t.value = text
      t.setAttribute('readonly', '')
      t.style.position = 'fixed'
      t.style.opacity = '0'
      document.body.appendChild(t)
      t.select()
      const ok = document.execCommand('copy')
      t.remove()
      return ok
    } catch {
      return false
    }
  }
}

export const CLAUDE_URL = 'https://claude.ai/new'

/** Claude öffnen (auf dem iPhone öffnet sich die Claude-App, wenn installiert) */
export function claudeOeffnen() {
  const w = window.open(CLAUDE_URL, '_blank')
  if (!w) location.href = CLAUDE_URL
}

/** Fotos + Anweisung über das Teilen-Menü an Claude. false = Teilen geht hier nicht. */
export async function mitBildTeilen(fotos: Blob[], text: string): Promise<'geteilt' | 'abgebrochen' | 'geht-nicht'> {
  const dateien = fotos.map((f, i) => new File([f], `essen-${i + 1}.jpg`, { type: f.type || 'image/jpeg' }))
  if (!dateien.length || !navigator.canShare?.({ files: dateien, text })) return 'geht-nicht'
  try {
    await navigator.share({ files: dateien, text })
    return 'geteilt'
  } catch (e) {
    return e instanceof DOMException && e.name === 'AbortError' ? 'abgebrochen' : 'geht-nicht'
  }
}

// Wartet die App auf eine Antwort von Claude? (Entwurf in IndexedDB, siehe entwurf.ts)
export { claudeWartet } from './entwurf'
