// Unterseiten: Darstellung, Erfassen & Scan, Claude, Trinken, Erinnerungen
import { useEffect, useState } from 'react'
import { HEUTE_KARTEN, type Akzent, type Einstellungen } from '../../db'
import { ListeGruppe, ListeZeile, Schalter, SchalterZeile, Segment } from '../../ui/Liste'
import Icon from '../../ui/Icon'
import ZahlFeld from '../../ui/ZahlFeld'
import FotoDownload from '../FotoDownload'
import { vorlageMitBild, vorlageOhneInfos } from '../../claudeApp'
import { icsErstellen } from '../../erinnerung'
import { herunterladen } from '../../sicherung'
import { toast, toastRueckgaengig } from '../../ui/toast'
import { fmt } from '../../ui/format'
import { setzen, Zuruecksetzen } from './gemeinsam'

const AKZENTE: { id: Akzent; name: string; farbe: string }[] = [
  { id: 'aurora', name: 'Aurora', farbe: 'linear-gradient(135deg, #8b5cf6, #0ea5e9)' },
  { id: 'lila', name: 'Lila', farbe: 'linear-gradient(135deg, #8b5cf6, #6d28d9)' },
  { id: 'tuerkis', name: 'Türkis', farbe: 'linear-gradient(135deg, #06b6d4, #0e7490)' },
  { id: 'pink', name: 'Pink', farbe: 'linear-gradient(135deg, #ec4899, #be185d)' },
  { id: 'gruen', name: 'Grün', farbe: 'linear-gradient(135deg, #10b981, #047857)' },
  { id: 'orange', name: 'Orange', farbe: 'linear-gradient(135deg, #f97316, #c2410c)' },
]
export const akzentName = (a: Akzent) => AKZENTE.find((x) => x.id === a)?.name ?? a

export function Darstellung({ e }: { e: Einstellungen }) {
  const karten = e.heute_karten
  const schieben = (i: number, r: -1 | 1) => {
    const neu = [...karten]
    const [x] = neu.splice(i, 1)
    neu.splice(i + r, 0, x)
    void setzen({ heute_karten: neu })
  }
  return (
    <>
      <ListeGruppe titel="Erscheinungsbild">
        <div className="lzeile block">
          <span className="lzeile-name">Hell / Dunkel</span>
          <Segment label="Hell oder Dunkel" wert={e.design} setWert={(design) => setzen({ design })}
            optionen={[['system', 'Automatisch'], ['hell', 'Hell'], ['dunkel', 'Dunkel']]} />
        </div>
        <div className="lzeile block">
          <span className="lzeile-name">Akzentfarbe</span>
          <div className="akzente" role="radiogroup" aria-label="Akzentfarbe">
            {AKZENTE.map((a) => (
              <button key={a.id} role="radio" aria-checked={e.akzent === a.id} aria-label={a.name} className={e.akzent === a.id ? 'akzent-knopf aktiv' : 'akzent-knopf'}
                style={{ background: a.farbe }} onClick={() => setzen({ akzent: a.id })}>
                {e.akzent === a.id && <Icon name="check" size={18} />}
              </button>
            ))}
          </div>
        </div>
        <div className="lzeile block">
          <span className="lzeile-name">Schriftgröße</span>
          <Segment label="Schriftgröße" wert={e.schrift} setWert={(schrift) => setzen({ schrift })}
            optionen={[['normal', 'Normal'], ['gross', 'Groß'], ['sehr-gross', 'Sehr groß']]} />
        </div>
        <SchalterZeile name="Animationen" unter="Aus = ruhiger, spart Akku" an={e.animationen} setAn={(animationen) => setzen({ animationen })} />
      </ListeGruppe>

      <ListeGruppe titel="Start & Woche">
        <div className="lzeile block">
          <span className="lzeile-name">Startseite</span>
          <Segment label="Startseite" wert={e.startseite} setWert={(startseite) => setzen({ startseite })}
            optionen={[['heute', 'Heute'], ['erfassen', 'Erfassen'], ['statistik', 'Verlauf']]} />
        </div>
        <div className="lzeile block">
          <span className="lzeile-name">Woche beginnt am</span>
          <Segment label="Wochenstart" wert={e.wochenstart} setWert={(wochenstart) => setzen({ wochenstart })}
            optionen={[['mo', 'Montag'], ['so', 'Sonntag']]} />
        </div>
      </ListeGruppe>

      <ListeGruppe titel="Karten auf „Heute“" fuss="Pfeile ändern die Reihenfolge, der Schalter blendet eine Karte aus.">
        {karten.map((k, i) => (
          <ListeZeile key={k.id} name={HEUTE_KARTEN.find((x) => x.id === k.id)?.name ?? k.id}
            rechts={
              <span className="karten-knoepfe">
                <button className="geist rund klein-rund" aria-label="Nach oben" disabled={i === 0} onClick={() => schieben(i, -1)}><Icon name="pfeil_hoch" size={18} /></button>
                <button className="geist rund klein-rund dreh180" aria-label="Nach unten" disabled={i === karten.length - 1} onClick={() => schieben(i, 1)}><Icon name="pfeil_hoch" size={18} /></button>
                <Schalter label={`${k.id} anzeigen`} an={k.an} setAn={(an) => setzen({ heute_karten: karten.map((x, j) => (j === i ? { ...x, an } : x)) })} />
              </span>
            } />
        ))}
        <SchalterZeile name="Vorschläge unter dem Ring" unter="Höchstens 2, passend zur Uhrzeit" an={e.vorschlaege_heute} setAn={(vorschlaege_heute) => setzen({ vorschlaege_heute })} />
        <SchalterZeile name="Serie anzeigen" unter="„5 Tage in Folge“" an={e.serie_zeigen} setAn={(serie_zeigen) => setzen({ serie_zeigen })} />
      </ListeGruppe>
      <Zuruecksetzen gruppe="darstellung" name="Darstellung" />
    </>
  )
}

const MAHLZEIT_ZEITEN = ['Frühstück', 'Mittag', 'Snack', 'Abend'] as const

export function ErfassenScan({ e }: { e: Einstellungen }) {
  return (
    <>
      <ListeGruppe titel="Foto-Scan">
        <SchalterZeile name="Automatisch scannen" unter="Startet direkt nach Foto oder Galerie" an={e.auto_scan} setAn={(auto_scan) => setzen({ auto_scan })} />
        <SchalterZeile name="Leuchten im Bild" unter="Zeigt, wo ein Treffer am ehesten liegt" an={e.leuchten} setAn={(leuchten) => setzen({ leuchten })} />
        <SchalterZeile name="Fotos speichern" unter="Fotos bleiben am Eintrag" an={e.fotos_speichern} setAn={(fotos_speichern) => setzen({ fotos_speichern })} />
        <div className="lzeile block">
          <span className="lzeile-name">Foto-Qualität</span>
          <Segment label="Foto-Qualität" wert={e.foto_qualitaet} setWert={(foto_qualitaet) => setzen({ foto_qualitaet })}
            optionen={[['klein', 'Klein'], ['mittel', 'Mittel'], ['hoch', 'Hoch']]} />
          <span className="klein">Klein ≈ 80 KB, Mittel ≈ 150 KB, Hoch ≈ 400 KB pro Foto</span>
        </div>
      </ListeGruppe>
      <ListeGruppe titel="Übliche Uhrzeiten" fuss="Bestimmen, welche Mahlzeit vorgeschlagen wird, und die Uhrzeit beim Nachtragen.">
        {MAHLZEIT_ZEITEN.map((t) => (
          <ListeZeile key={t} name={t} rechts={
            <input type="time" aria-label={`Uhrzeit ${t}`} value={e.uhrzeiten[t]} onChange={(ev) => ev.target.value && setzen({ uhrzeiten: { ...e.uhrzeiten, [t]: ev.target.value } })} />
          } />
        ))}
      </ListeGruppe>
      <div className="lgruppe-titel">Foto-Modell</div>
      <FotoDownload />
      <Zuruecksetzen gruppe="erfassen" name="Erfassen & Scan" />
    </>
  )
}

export function ClaudeSeite({ e }: { e: Einstellungen }) {
  const [hinweise, setHinweise] = useState(e.claude_hinweise)
  const [url, setUrl] = useState(e.proxy_url)
  const [token, setToken] = useState(e.proxy_token)
  // speichert sofort (kurz gebündelt)
  useEffect(() => {
    const t = window.setTimeout(() => { if (hinweise !== e.claude_hinweise) void setzen({ claude_hinweise: hinweise }) }, 400)
    return () => clearTimeout(t)
  }, [hinweise, e.claude_hinweise])
  useEffect(() => {
    const t = window.setTimeout(() => { if (url !== e.proxy_url || token !== e.proxy_token) void setzen({ proxy_url: url.trim(), proxy_token: token.trim() }) }, 400)
    return () => clearTimeout(t)
  }, [url, token, e.proxy_url, e.proxy_token])
  return (
    <>
      <ListeGruppe titel="Dauer-Hinweise" fuss="Gehen bei jeder Anfrage mit – bei beiden Wegen. Eine Zeile pro Hinweis.">
        <div className="lzeile block">
          <textarea rows={4} aria-label="Dauer-Hinweise für Claude" placeholder={'z. B. Ich brate meistens mit Öl.\nMilch ist immer 1,5 %.'} value={hinweise} onChange={(ev) => setHinweise(ev.target.value)} />
        </div>
      </ListeGruppe>
      <ListeGruppe titel="Vorschau der Anweisung">
        <details className="lzeile block vorschau-details">
          <summary>„Claude fragen ohne Infos“</summary>
          <pre className="anweisung-vorschau">{vorlageOhneInfos(hinweise)}</pre>
        </details>
        <details className="lzeile block vorschau-details">
          <summary>„Claude fragen mit Bild“</summary>
          <pre className="anweisung-vorschau">{vorlageMitBild({ hinweise, fotos: 1, text: '(deine Infos aus dem Suchfeld)' })}</pre>
        </details>
      </ListeGruppe>
      <ListeGruppe titel="Eigene API (optional, kostet pro Anfrage)"
        fuss={<>Gilt nur für „Claude fragen mit Bild“. „Ohne Infos“ geht immer über die Claude-App. Adresse und <code>APP_TOKEN</code> bleiben nur auf diesem Gerät. Einrichtung: siehe README (kalorien-proxy).</>}>
        <div className="lzeile block">
          <label className="feld" style={{ margin: 0 }}>Worker-URL
            <input type="url" placeholder="https://snapkcal-proxy.<name>.workers.dev" value={url} onChange={(ev) => setUrl(ev.target.value)} />
          </label>
        </div>
        <div className="lzeile block">
          <label className="feld" style={{ margin: 0 }}>App-Token
            <input type="password" value={token} onChange={(ev) => setToken(ev.target.value)} />
          </label>
        </div>
        {(url || token) && <ListeZeile name="API entfernen" gefahr onClick={() => { setUrl(''); setToken(''); toast('Eigene API entfernt') }} pfeil={false} />}
      </ListeGruppe>
      <Zuruecksetzen gruppe="claude" name="Claude" />
    </>
  )
}

export function TrinkenSeite({ e }: { e: Einstellungen }) {
  const gl = e.glaeser
  const aendern = (i: number, teil: Partial<{ name: string; ml: number }>) => setzen({ glaeser: gl.map((g, j) => (j === i ? { ...g, ...teil } : g)) })
  return (
    <>
      <ListeGruppe titel="Wasserziel" fuss="Wird aus dem Profil berechnet; hier kannst du es selbst festlegen.">
        <ListeZeile name="Pro Tag (ml)" rechts={
          <ZahlFeld className="kurz-feld" wert={e.wasser_ziel_ml} stellen={0} aria-label="Wasserziel in ml" setWert={(n) => n >= 250 && setzen({ wasser_ziel_ml: Math.round(n) })} />
        } />
      </ListeGruppe>
      <ListeGruppe titel="Gläser & Flaschen" fuss="Das erste ist der „+“-Knopf auf „Heute“. Alle erscheinen beim Trinken als Schnellknöpfe.">
        {gl.map((g, i) => (
          <div key={i} className="lzeile glas-zeile">
            <input aria-label="Name" value={g.name} onChange={(ev) => aendern(i, { name: ev.target.value })} />
            <ZahlFeld className="kurz-feld" wert={g.ml} stellen={0} aria-label={`${g.name} in ml`} setWert={(ml) => ml > 0 && aendern(i, { ml: Math.round(ml) })} />
            <span className="klein">ml</span>
            <button className="geist rund" aria-label={`${g.name} löschen`} disabled={gl.length <= 1} onClick={() => {
              void setzen({ glaeser: gl.filter((_, j) => j !== i) })
              toastRueckgaengig(`${g.name} gelöscht`, () => setzen({ glaeser: gl }))
            }}><Icon name="muell" size={18} /></button>
          </div>
        ))}
        {gl.length < 8 && <ListeZeile icon="plus" name="Glas oder Flasche hinzufügen" onClick={() => setzen({ glaeser: [...gl, { name: 'Becher', ml: 300 }] })} pfeil={false} />}
      </ListeGruppe>
      <Zuruecksetzen gruppe="trinken" name="Trinken" />
    </>
  )
}

const ERINNERUNGEN_KEY = 'snapkcal-erinnerungen'
const ERINNERUNGEN_START = [
  { an: true, titel: 'Frühstück eintragen', zeit: '09:00' },
  { an: true, titel: 'Mittagessen eintragen', zeit: '13:30' },
  { an: true, titel: 'Abendessen eintragen', zeit: '20:00' },
  { an: false, titel: 'Wasser trinken', zeit: '16:00' },
  { an: false, titel: 'Wiegen (morgens, nüchtern)', zeit: '07:00' },
]

export function Erinnerungen() {
  const [liste, setListe] = useState(() => {
    try { return JSON.parse(localStorage.getItem(ERINNERUNGEN_KEY) ?? '') as typeof ERINNERUNGEN_START } catch { return ERINNERUNGEN_START }
  })
  const setze = (l: typeof liste) => { setListe(l); localStorage.setItem(ERINNERUNGEN_KEY, JSON.stringify(l)) }
  return (
    <>
      <p className="klein">Web-Apps dürfen auf dem iPhone ohne Server keine Mitteilungen planen. Deshalb kommen die Erinnerungen in deinen Kalender: Datei laden → öffnen → „Alle hinzufügen“.</p>
      <ListeGruppe titel="Täglich">
        {liste.map((r, i) => (
          <ListeZeile key={r.titel} name={r.titel} rechts={
            <span className="karten-knoepfe">
              <input type="time" aria-label={`Uhrzeit ${r.titel}`} value={r.zeit} onChange={(x) => setze(liste.map((y, j) => (j === i ? { ...y, zeit: x.target.value } : y)))} />
              <Schalter label={r.titel} an={r.an} setAn={(an) => setze(liste.map((y, j) => (j === i ? { ...y, an } : y)))} />
            </span>
          } />
        ))}
      </ListeGruppe>
      <button className="voll" disabled={!liste.some((r) => r.an && r.zeit)} onClick={() => {
        const ics = icsErstellen(liste.filter((r) => r.an && r.zeit), location.href.split('#')[0])
        herunterladen(ics, 'text/calendar;charset=utf-8', 'snapkcal-erinnerungen.ics')
        toast('Kalender-Datei geladen – öffnen und hinzufügen')
      }}><Icon name="kalender" size={18} /> Zum Kalender hinzufügen ({fmt(liste.filter((r) => r.an).length)})</button>
      <p className="klein">Wieder loswerden: im Kalender einen Termin öffnen → „Termin löschen“ → „Alle zukünftigen“.</p>
    </>
  )
}
