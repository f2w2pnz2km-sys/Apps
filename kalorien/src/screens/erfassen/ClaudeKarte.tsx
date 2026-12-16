// „Antwort einfügen“ – steht ganz oben, sobald ein Weg zu Claude läuft (auch nach Neustart durch iOS)
import { useState } from 'react'
import { antwortLesen, AnweisungStattAntwort, claudeOeffnen, kopieren, type ClaudeErgebnis } from '../../claudeApp'
import Icon from '../../ui/Icon'

export default function ClaudeKarte({ weg, anweisung, ergebnis, abbrechen }: {
  weg: 'mit-bild' | 'ohne-infos'
  /** Anweisung, falls das Kopieren nicht geklappt hat (dann zum Nochmal-Kopieren zeigen) */
  anweisung?: string
  ergebnis: (e: ClaudeErgebnis, roh: string) => void
  abbrechen: () => void
}) {
  const [text, setText] = useState('')
  const [fehler, setFehler] = useState<string>()
  const [anweisungFehler, setAnweisungFehler] = useState(false)
  const [kopiert, setKopiert] = useState(false)

  function lesen(t: string) {
    setFehler(undefined)
    setAnweisungFehler(false)
    try {
      ergebnis(antwortLesen(t), t)
    } catch (e) {
      setAnweisungFehler(e instanceof AnweisungStattAntwort)
      setFehler(e instanceof Error ? e.message : String(e))
    }
  }

  async function einfuegen() {
    try {
      const t = await navigator.clipboard.readText()
      setText(t)
      if (!t.trim()) throw new Error('leer')
      lesen(t)
    } catch {
      setFehler('Zwischenablage nicht lesbar oder leer – Antwort bitte unten ins Feld einfügen (lange tippen → Einsetzen).')
    }
  }

  return (
    <div className="karte claude-karte" role="region" aria-label="Antwort von Claude">
      <div className="karte-kopf">
        <h2><Icon name="funken" size={18} /> Antwort von Claude</h2>
        <button className="geist klein-btn" onClick={abbrechen}>Abbrechen</button>
      </div>
      {anweisung ? (
        <div className="kopier-fallback">
          <p className="klein" style={{ marginTop: 0 }}>Kopieren hat nicht geklappt. Hier ist die Anweisung – kopieren, in Claude einfügen und {weg === 'ohne-infos' ? 'dein Essen dazuschreiben' : 'Foto anhängen'}:</p>
          <textarea readOnly rows={4} value={anweisung} onFocus={(e) => e.target.select()} aria-label="Anweisung für Claude" />
          <div className="aktionen reihe">
            <button className="sekundaer" onClick={async () => setKopiert(await kopieren(anweisung))}>
              <Icon name="kopieren" size={18} /> {kopiert ? 'Kopiert' : 'Nochmal kopieren'}
            </button>
            <button className="sekundaer" onClick={claudeOeffnen}>Claude öffnen</button>
          </div>
        </div>
      ) : (
        <ol className="schritte">
          {weg === 'ohne-infos'
            ? <li>In Claude die Anweisung einfügen und dazuschreiben, was du gegessen hast (Bilder gern anhängen).</li>
            : <li>In Claude senden (Foto ist angehängt, die Anweisung steht im Text).</li>}
          <li>Den Codeblock der Antwort kopieren und hier einfügen.</li>
        </ol>
      )}
      <button className="gross" onClick={einfuegen}><Icon name="einfuegen" size={20} /> Antwort einfügen</button>
      {fehler && <p className={anweisungFehler ? 'tipp warn' : 'fehler'} role="alert">{fehler}</p>}
      <textarea rows={2} placeholder="…oder Antwort hier hineinkopieren" value={text} aria-label="Antwort von Claude"
        onChange={(e) => setText(e.target.value)} />
      <button className="sekundaer voll" disabled={!text.trim()} onClick={() => lesen(text)}>Übernehmen</button>
    </div>
  )
}
