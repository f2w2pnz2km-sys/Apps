import { useEffect, useMemo, useState } from 'react'
import { eintraegeLoeschen, mischungEintragen, type Quelle } from '../db'
import type { Lebensmittel } from '../erkennung/lebensmittel'
import { volVon } from '../erkennung/alkohol'
import { getraenkeIn, type Gruppe } from '../erkennung/getraenkeGruppen'
import { portionsAuswahl, suchen } from '../erkennung/suche'
import { antwortLesen, claudeOeffnen, kopieren, vorlageGetraenk } from '../claudeApp'
import { anteilSetzen, MAX_ZUTATEN, mischungAusClaude, mischungLaden, mischungMerken, mischungName, mischungRechnen, zutatDazu, zutatWeg } from '../mischen'
import Blatt from '../ui/Blatt'
import Icon from '../ui/Icon'
import ZahlFeld from '../ui/ZahlFeld'
import { fmt } from '../ui/format'
import { fehlerText, toastRueckgaengig } from '../ui/toast'

const GRUPPEN: Gruppe[] = ['Schnaps & Likör', 'Bier', 'Wein & Sekt', 'Longdrinks', 'Cocktails', 'Cola & Limo', 'Energy', 'Saft & Schorle', 'Eistee', 'Wasser']
const GLAESER = [200, 250, 300, 400, 500]

/** Alkohol eintragen: pur oder selbst gemischt, Anteile per Schieberegler */
export default function AlkoholBlatt({ tag, extra, hinweise, zu }: {
  tag: string
  /** eigene und gelernte Getränke für die Suche */
  extra: Lebensmittel[]
  hinweise: string
  zu: () => void
}) {
  const [m, setM] = useState(mischungLaden)
  const [auswahl, setAuswahl] = useState(!m.zutaten.length)
  const [gruppe, setGruppe] = useState<Gruppe>('Schnaps & Likör')
  const [suche, setSuche] = useState('')
  const [anzahl, setAnzahl] = useState(1)
  const [claude, setClaude] = useState(false)
  const [antwort, setAntwort] = useState('')
  const [fehler, setFehler] = useState<string>()
  const [quelle, setQuelle] = useState<Quelle>('manuell')
  const [laeuft, setLaeuft] = useState(false)
  useEffect(() => mischungMerken(m), [m])

  const { zutaten, ml } = m
  const r = mischungRechnen(m)
  const liste = useMemo(
    () => (suche.trim() ? suchen(suche, extra, undefined, 80).map((t) => t.lm).filter((l) => l.getraenk).slice(0, 24) : getraenkeIn(gruppe)),
    [suche, extra, gruppe],
  )
  const groessen = zutaten.length === 1
    ? [...new Set(portionsAuswahl(zutaten[0].lm).map((p) => p.g))].filter((g) => g <= 1500).slice(0, 6)
    : GLAESER

  function nehmen(lm: Lebensmittel) {
    const neu = zutatDazu(zutaten, lm)
    // pur: übliche Größe · gemischt: aus dem Shot wird ein Glas
    setM({ zutaten: neu, ml: neu.length === 1 ? lm.portion : zutaten.length === 1 && ml < 200 ? 300 : ml })
    setSuche('')
    setAuswahl(false)
    if (neu.length === 1) setGruppe('Cola & Limo')
  }

  function leeren() {
    setM({ zutaten: [], ml: 300 })
    setAnzahl(1)
    setQuelle('manuell')
    setGruppe('Schnaps & Likör')
    setAuswahl(true)
  }

  async function fragen() {
    setFehler(undefined)
    const kopie = kopieren(vorlageGetraenk(hinweise))
    claudeOeffnen()
    if (!(await kopie)) setFehler('Kopieren hat nicht geklappt. Bitte nochmal auf „Claude fragen“ tippen.')
  }

  function lesen(text: string) {
    setFehler(undefined)
    try {
      const e = antwortLesen(text)
      const neu = mischungAusClaude(e)
      if (!neu) throw new Error(e.rueckfrage ? `Claude fragt: ${e.rueckfrage}` : 'In der Antwort steht kein Getränk in ml.')
      setM(neu)
      setQuelle('Claude')
      setClaude(false)
      setAuswahl(false)
      setAntwort('')
    } catch (e) {
      setFehler(fehlerText(e))
    }
  }

  async function einfuegen() {
    let t = ''
    try { t = await navigator.clipboard.readText() } catch { /* nicht erlaubt */ }
    if (!t.trim()) return setFehler('Zwischenablage nicht lesbar oder leer – Antwort bitte unten ins Feld einfügen.')
    setAntwort(t)
    lesen(t)
  }

  async function eintragen() {
    if (laeuft) return
    setLaeuft(true)
    try {
      const name = mischungName(zutaten)
      const ids = await mischungEintragen({ name, komponenten: r.komponenten }, { datum: tag, anzahl, quelle })
      toastRueckgaengig(`${anzahl > 1 ? `${anzahl} × ` : ''}${name} · ${fmt(r.kcal * anzahl)} kcal`, async () => { await eintraegeLoeschen(ids) })
      zu()
    } catch (e) {
      setFehler(fehlerText(e))
      setLaeuft(false)
    }
  }

  return (
    <Blatt titel="Alkohol" unter="Pur oder selbst gemischt" zu={zu} klasse="alkohol-blatt">
      {zutaten.map((z, i) => (
        <div key={i} className="misch-zutat">
          <div className="misch-kopf">
            <b>{z.lm.name}</b>
            <label className="misch-vol">
              <ZahlFeld wert={z.vol} aria-label={`Alkoholgehalt ${z.lm.name} in Vol-%`} placeholder="0"
                setWert={(v) => setM({ ...m, zutaten: zutaten.map((x, j) => (j === i ? { ...x, vol: Math.min(96, v) } : x)) })} />
              <span>% Vol</span>
            </label>
            <button className="geist rund" aria-label={`${z.lm.name} entfernen`}
              onClick={() => (zutaten.length === 1 ? leeren() : setM({ ...m, zutaten: zutatWeg(zutaten, i) }))}><Icon name="x" size={16} /></button>
          </div>
          {zutaten.length > 1 && (
            <div className="misch-regler" data-kein-wischen>
              <input type="range" min={1} max={99} step={1} value={Math.round(z.anteil)} aria-label={`Anteil ${z.lm.name} in Prozent`}
                onChange={(ev) => setM({ ...m, zutaten: anteilSetzen(zutaten, i, Number(ev.target.value)) })} />
              <span className="misch-anteil"><b>{Math.round(z.anteil)} %</b><span className="klein">{fmt((ml * z.anteil) / 100)} ml</span></span>
            </div>
          )}
        </div>
      ))}

      {auswahl ? (
        <div className="misch-auswahl">
          <input type="search" value={suche} placeholder="Suchen, z. B. Berentzen, Fanta Rot …" aria-label="Getränk suchen" autoComplete="off" onChange={(ev) => setSuche(ev.target.value)} />
          {!suche.trim() && (
            <div className="chips regal-chips" data-kein-wischen>
              {GRUPPEN.map((g) => <button key={g} className={g === gruppe ? 'chip aktiv' : 'chip'} onClick={() => setGruppe(g)}>{g}</button>)}
            </div>
          )}
          <div className="kachel-raster misch-liste">
            {liste.map((lm) => {
              const v = lm.vol ?? volVon(lm.id, lm.name)
              return (
                <button key={lm.id} className="getraenk-kachel" onClick={() => nehmen(lm)}>
                  <span className="kachel-name">{lm.name}</span>
                  <span className="kachel-unter">{v ? `${fmt(v, 1)} % Vol` : 'ohne Alkohol'}</span>
                </button>
              )
            })}
          </div>
          {!liste.length && <p className="klein">Nichts gefunden – unten kannst du Claude fragen.</p>}
          {zutaten.length > 0 && <button className="geist voll" onClick={() => { setAuswahl(false); setSuche('') }}>Doch nichts dazu</button>}
        </div>
      ) : (
        <div className="misch-knoepfe">
          {zutaten.length < MAX_ZUTATEN && <button className="sekundaer" onClick={() => setAuswahl(true)}><Icon name="plus" size={18} /> Getränk dazu</button>}
          <button className="geist" onClick={leeren}>Neu anfangen</button>
        </div>
      )}

      {zutaten.length > 0 && !auswahl && (
        <>
          <div className="chips mengen-chips">
            {groessen.map((g) => <button key={g} className={g === ml ? 'chip aktiv' : 'chip'} onClick={() => setM({ ...m, ml: g })}>{g} ml</button>)}
          </div>
          <div className="mengen-zeile">
            <label>
              <span className="klein">Glas in ml</span>
              <ZahlFeld wert={ml} stellen={0} setWert={(n) => setM({ ...m, ml: Math.min(5000, n) })} aria-label="Glasgröße in ml" />
            </label>
            <div>
              <span className="klein">Wie viele davon?</span>
              <div className="stepper">
                <button className="sekundaer rund" aria-label="Ein Glas weniger" disabled={anzahl <= 1} onClick={() => setAnzahl(anzahl - 1)}>−</button>
                <span className="stepper-wert">{anzahl}</span>
                <button className="sekundaer rund" aria-label="Ein Glas mehr" disabled={anzahl >= 20} onClick={() => setAnzahl(anzahl + 1)}>+</button>
              </div>
            </div>
          </div>
          <div className="erkannt-summe blatt-summe">
            <span>{fmt(r.kcal * anzahl)} kcal</span>
            <span className="klein misch-ergebnis">{fmt(r.vol, 1)} % Vol im Glas · {fmt(r.alkoholG * anzahl, 1)} g reiner Alkohol</span>
          </div>
          <button className="gross" disabled={ml <= 0 || laeuft} onClick={eintragen}><Icon name="check" size={20} /> Eintragen</button>
        </>
      )}

      <button className="geist voll" aria-expanded={claude} onClick={() => setClaude(!claude)}><Icon name="funken" size={18} /> Über Claude eingeben</button>
      {claude && (
        <div className="misch-claude">
          <p className="klein">„Claude fragen“ kopiert die Anweisung. In Claude einfügen, dein Getränk dazuschreiben, den Codeblock kopieren und hier einfügen. Danach kannst du die Regler noch anpassen.</p>
          <div className="misch-knoepfe">
            <button className="sekundaer" onClick={fragen}>Claude fragen</button>
            <button className="sekundaer" onClick={einfuegen}><Icon name="einfuegen" size={18} /> Antwort einfügen</button>
          </div>
          <textarea rows={2} placeholder="…oder Antwort hier hineinkopieren" value={antwort} aria-label="Antwort von Claude" onChange={(ev) => setAntwort(ev.target.value)} />
          {antwort.trim() && <button className="sekundaer voll" onClick={() => lesen(antwort)}>Übernehmen</button>}
        </div>
      )}
      {fehler && <p className="fehler" role="alert">{fehler}</p>}
    </Blatt>
  )
}
