// Vollbild-Scan: Foto wächst groß, Erkennung startet von selbst, Scan-Linie zeigt den Fortschritt,
// danach leuchtet das Erkannte nacheinander auf. Unter dem Foto die Liste „Erkannt“.
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import type { Einstellungen } from '../../db'
import type { Lebensmittel } from '../../erkennung/lebensmittel'
import { komponenteAus, textErkennen, type baueIndex } from '../../erkennung/text'
import { portionsAuswahl } from '../../erkennung/suche'
import { downloadAbo, downloadStand, DOWNLOAD_MB, modellHerunterladen, modellWarSchonGeladen } from '../../erkennung/foto'
import { leuchten, scannen } from '../../erkennung/scan'
import { Abgebrochen, type Abbruch, type FotoTreffer, type LeuchtKarte, type ScanMeldung } from '../../erkennung/fotoKern'
import { bildQualitaet } from '../../erkennung/bildqualitaet'
import { useBlobUrl } from '../FotoBild'
import Icon from '../../ui/Icon'
import { fmt } from '../../ui/format'
import { useEbene } from '../../ui/ebenen'
import { useOnline } from '../../ui/online'
import { fehlerText } from '../../ui/toast'
import type { KorbTeil } from '../../speichern'
import LeuchtBild from './LeuchtBild'
import AlternativenBlatt from './AlternativenBlatt'

const FARBEN = ['#f472b6', '#22d3ee', '#a3e635', '#fbbf24', '#c084fc', '#fb923c', '#34d399', '#60a5fa']

type Phase = 'pruefen' | 'modell' | 'bereit' | 'scan' | 'fertig' | 'problem' | 'fehler'
type Problem = 'dunkel' | 'unscharf' | 'nichts' | 'abgebrochen'

interface Teil {
  lm: Lebensmittel
  p: number
  sicher: boolean
  gramm: number
  start: number
  idx: number
  farbe: string
  gewaehlt: boolean
  karte?: LeuchtKarte
  /** selbst ergänzt („Fehlt etwas?“) */
  extra?: boolean
}

export function sicherheitWort(t: Pick<FotoTreffer, 'p' | 'sicher'>): 'sicher' | 'wahrscheinlich' | 'unsicher' {
  if (t.sicher && t.p >= 0.6) return 'sicher'
  if (t.sicher) return 'wahrscheinlich'
  return 'unsicher'
}

const PROBLEM_TEXT: Record<Problem, { titel: string; text: string }> = {
  dunkel: { titel: 'Das Foto ist sehr dunkel', text: 'Bei mehr Licht klappt die Erkennung deutlich besser.' },
  unscharf: { titel: 'Das Foto ist unscharf', text: 'Handy kurz ruhig halten oder etwas weiter weg gehen.' },
  nichts: { titel: 'Nichts sicher erkannt', text: 'Auf dem Foto war kein Essen eindeutig zu erkennen.' },
  abgebrochen: { titel: 'Scan abgebrochen', text: 'Du kannst neu starten, Claude fragen oder beschreiben, was drauf ist.' },
}

export default function ScanAnsicht({ foto, einst, index, extraLm, zu, uebernehmen, neuesFoto, claudeMitBild, beschreiben }: {
  foto: Blob
  einst: Einstellungen
  index: ReturnType<typeof baueIndex>
  extraLm: Lebensmittel[]
  zu: () => void
  uebernehmen: (teile: KorbTeil[]) => void
  neuesFoto: (f: File) => void
  claudeMitBild: () => void
  beschreiben: () => void
}) {
  const url = useBlobUrl(foto)
  const dl = useSyncExternalStore(downloadAbo, downloadStand)
  const online = useOnline()
  const modellDa = dl.phase === 'bereit' || modellWarSchonGeladen()
  const [phase, setPhase] = useState<Phase>('pruefen')
  const [problem, setProblem] = useState<Problem>()
  const [fehler, setFehler] = useState<string>()
  const [meldung, setMeldung] = useState<ScanMeldung>()
  const [teile, setTeile] = useState<Teil[]>([])
  const [sichtbar, setSichtbar] = useState(0)
  const [aktiv, setAktiv] = useState<number>()
  const [leuchtStatus, setLeuchtStatus] = useState<string>()
  const [alternativ, setAlternativ] = useState<number>()
  const [fehlt, setFehlt] = useState('')
  const [qualitaetOk, setQualitaetOk] = useState(false)
  const abbruch = useRef<Abbruch>({ abgebrochen: false })
  const listeRef = useRef<HTMLDivElement>(null)

  useEbene(true, zu)
  useEffect(() => () => { abbruch.current.abgebrochen = true }, [])

  // 1. Bild prüfen (dunkel/unscharf), 2. Modell da? → automatisch scannen
  useEffect(() => {
    let weg = false
    bildQualitaet(foto).then((q) => {
      if (weg) return
      if (q.problem) { setProblem(q.problem); setPhase('problem'); return }
      setQualitaetOk(true)
      weiter()
    }).catch(() => { if (!weg) { setQualitaetOk(true); weiter() } })
    return () => { weg = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [foto])

  function weiter() {
    if (!modellDa && dl.phase !== 'bereit') { setPhase('modell'); return }
    if (einst.auto_scan) void starten()
    else setPhase('bereit')
  }

  // Modell wurde hier geladen → von selbst scannen
  useEffect(() => {
    if (phase === 'modell' && dl.phase === 'bereit' && qualitaetOk) void starten()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dl.phase, phase])

  async function starten() {
    abbruch.current = { abgebrochen: false }
    setPhase('scan')
    setProblem(undefined)
    setFehler(undefined)
    setTeile([])
    setSichtbar(0)
    setAktiv(undefined)
    setMeldung({ phase: 'Starte Bilderkennung' })
    try {
      const t = await scannen(foto, (s) => setMeldung(s), abbruch.current)
      if (abbruch.current.abgebrochen) return
      if (!t.length || t.every((x) => x.p < 0.08)) { setProblem('nichts'); setPhase('problem'); return }
      const liste: Teil[] = t.map((x, i) => ({
        lm: x.lm, p: x.p, sicher: x.sicher, gramm: x.gramm, start: x.gramm, idx: x.idx, farbe: FARBEN[i % FARBEN.length], gewaehlt: x.sicher,
      }))
      setTeile(liste)
      setPhase('fertig')
      setMeldung(undefined)
      if (einst.leuchten) void leuchtenLaden(liste)
      else setSichtbar(liste.length)
    } catch (e) {
      if (e instanceof Abgebrochen || abbruch.current.abgebrochen) { setProblem('abgebrochen'); setPhase('problem'); return }
      setFehler(fehlerText(e))
      setPhase('fehler')
    }
  }

  // Treffer sofort zeigen, Leuchten nachladen: erst grob (vorhandene Ausschnitte), dann feiner
  async function leuchtenLaden(liste: Teil[]) {
    const idx = liste.map((t) => t.idx)
    const setzen = (k: LeuchtKarte[]) => setTeile((alt) => alt.map((t) => (t.extra ? t : { ...t, karte: k[idx.indexOf(t.idx)] ?? null })))
    try {
      setzen(await leuchten(idx, false))
      setLeuchtStatus('Suche die Stellen im Bild …')
      setzen(await leuchten(idx, true, undefined, abbruch.current))
    } catch {
      /* Leuchten ist Zugabe – Liste bleibt */
    } finally {
      setLeuchtStatus(undefined)
    }
  }

  // nacheinander aufleuchten
  useEffect(() => {
    if (phase !== 'fertig' || sichtbar >= teile.length) return
    const t = window.setTimeout(() => setSichtbar((s) => s + 1), sichtbar === 0 ? 150 : 420)
    return () => clearTimeout(t)
  }, [phase, sichtbar, teile.length])

  const andereLm = useMemo(() => teile.filter((_, i) => i !== alternativ).map((t) => t.lm), [teile, alternativ])
  const gewaehlt = teile.filter((t) => t.gewaehlt && t.gramm > 0)
  const summe = gewaehlt.reduce((a, t) => a + (t.lm.kcal * t.gramm) / 100, 0)
  const fehltErgebnis = useMemo(() => (fehlt.trim() ? textErkennen(fehlt, index) : undefined), [fehlt, index])

  const setze = (i: number, teil: Partial<Teil>) => setTeile((alt) => alt.map((t, j) => (j === i ? { ...t, ...teil } : t)))
  const imBildGetippt = (i?: number) => {
    setAktiv(i)
    if (i === undefined) return
    if (!teile[i]?.gewaehlt) setze(i, { gewaehlt: true })
    listeRef.current?.querySelector(`[data-teil="${i}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }

  function fehltHinzu() {
    if (!fehltErgebnis?.komponenten.length) return
    const neu: Teil[] = fehltErgebnis.komponenten.map((k, j) => {
      const lm: Lebensmittel = { id: k.lmId, name: k.name, syn: [], clip: '', portion: k.menge, getraenk: k.einheit === 'ml',
        kcal: k.pro100.kcal, eiweiss: k.pro100.eiweiss, kh: k.pro100.kh, fett: k.pro100.fett, mikro: k.mikro100 }
      return { lm, p: 1, sicher: true, gramm: k.menge, start: k.menge, idx: -1 - j, farbe: FARBEN[(teile.length + j) % FARBEN.length], gewaehlt: true, karte: null, extra: true }
    })
    setTeile((alt) => [...alt, ...neu])
    setSichtbar((s) => s + neu.length)
    setFehlt('')
  }

  function fertig() {
    uebernehmen(gewaehlt.map((t) => ({ k: komponenteAus(t.lm, Math.round(t.gramm), t.gramm !== t.start || !!t.extra), quelle: t.extra ? 'manuell' : 'Erkennung' })))
  }

  const scant = phase === 'scan'
  const bildTeile = teile.map((t) => ({ name: t.lm.name, farbe: t.farbe, karte: t.karte, an: t.gewaehlt }))
  const fotoKnopf = (
    <label className="btn sekundaer">
      <Icon name="kamera" size={18} /> Neues Foto
      <input type="file" accept="image/*" capture="environment" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) neuesFoto(f) }} />
    </label>
  )
  const ausweg = (
    <div className="scan-auswege">
      <button className="sekundaer" onClick={claudeMitBild}><Icon name="funken" size={18} /> Claude fragen</button>
      <button className="sekundaer" onClick={beschreiben}><Icon name="stift" size={18} /> Beschreiben</button>
    </div>
  )

  return createPortal(
    <div className="scan" role="dialog" aria-modal="true" aria-label="Foto-Scan">
      <header className="scan-kopf">
        <button className="geist rund scan-zu" aria-label="Schließen" onClick={zu}><Icon name="x" /></button>
        <b>Foto-Scan</b>
        <button className="geist scan-claude" onClick={claudeMitBild}><Icon name="funken" size={18} /> Claude</button>
      </header>

      <div className="scan-inhalt" ref={listeRef}>
        <div className="scan-bild-rahmen">
          {url && (
            <LeuchtBild url={url} teile={bildTeile} sichtbar={sichtbar} aktiv={aktiv} scannen={scant} box={meldung?.box}
              onTipp={phase === 'fertig' ? imBildGetippt : undefined} wachsen />
          )}
        </div>

        {scant && (
          <div className="scan-status" role="status" aria-live="polite">
            <span className="scan-punkt" />
            <span>{meldung?.phase ?? 'Erkenne'} …{meldung?.prozent !== undefined && meldung.prozent > 0 && meldung.prozent < 100 ? ` ${meldung.prozent} %` : ''}</span>
            <button className="geist klein-btn" onClick={() => { abbruch.current.abgebrochen = true; setProblem('abgebrochen'); setPhase('problem') }}>Abbrechen</button>
          </div>
        )}

        {phase === 'pruefen' && <div className="scan-status"><span className="scan-punkt" /> Foto wird vorbereitet …</div>}

        {phase === 'bereit' && (
          <div className="scan-karte">
            <button className="gross" onClick={() => void starten()}><Icon name="funken" size={20} /> Jetzt scannen</button>
            {ausweg}
          </div>
        )}

        {phase === 'modell' && (
          <div className="scan-karte">
            <h2>Foto-Erkennung fehlt noch</h2>
            {(dl.phase === 'aus' || dl.phase === 'fehler') && (
              <>
                <p className="klein">Einmalig ca. {DOWNLOAD_MB} MB laden, am besten im WLAN. Danach scannt die App von selbst – dein Foto bleibt hier.</p>
                {dl.phase === 'fehler' && <p className="fehler">Download hat nicht geklappt: {dl.text}</p>}
                <button className="gross" disabled={!online} onClick={() => modellHerunterladen().catch(() => {})}>
                  <Icon name="download" size={22} /> {online ? 'Jetzt laden' : 'Offline – später laden'}
                </button>
              </>
            )}
            {(dl.phase === 'laedt' || dl.phase === 'startet' || dl.phase === 'test') && (
              <div className="download">
                <div className="download-zeile">
                  <b>{dl.phase === 'laedt' ? 'Lädt Foto-Erkennung …' : dl.text ?? 'Starte …'}</b>
                  <span className="zahl-tab">{dl.phase === 'laedt' && dl.gesamt ? `${Math.round((dl.geladen / dl.gesamt) * 100)} %` : ''}</span>
                </div>
                <div className="download-bahn" role="progressbar" aria-valuemin={0} aria-valuemax={100}
                  aria-valuenow={dl.gesamt ? Math.round((dl.geladen / dl.gesamt) * 100) : undefined}>
                  <div className={dl.phase === 'laedt' ? 'download-fuell' : 'download-fuell unbestimmt'}
                    style={{ width: dl.phase === 'laedt' && dl.gesamt ? `${Math.min(100, (dl.geladen / dl.gesamt) * 100)}%` : '100%' }} />
                </div>
                <div className="klein">Solange kannst du auch Claude fragen oder beschreiben.</div>
              </div>
            )}
            {ausweg}
          </div>
        )}

        {phase === 'problem' && problem && (
          <div className="scan-karte">
            <h2>{PROBLEM_TEXT[problem].titel}</h2>
            <p className="klein">{PROBLEM_TEXT[problem].text}</p>
            <div className="scan-auswege">
              {fotoKnopf}
              {(problem === 'dunkel' || problem === 'unscharf' || problem === 'abgebrochen') && modellDa && (
                <button className="sekundaer" onClick={() => void starten()}>{problem === 'abgebrochen' ? 'Nochmal scannen' : 'Trotzdem scannen'}</button>
              )}
            </div>
            {ausweg}
          </div>
        )}

        {phase === 'fehler' && (
          <div className="scan-karte">
            <h2>Erkennung hat nicht geklappt</h2>
            <p className="fehler">{fehler}</p>
            <div className="scan-auswege">{fotoKnopf}<button className="sekundaer" onClick={() => void starten()}>Nochmal</button></div>
            {ausweg}
          </div>
        )}

        {phase === 'fertig' && (
          <div className="scan-liste">
            <div className="karte-kopf">
              <h2>Erkannt</h2>
              <span className="klein">{leuchtStatus ?? (!einst.leuchten ? '' : teile.some((t) => t.karte) ? 'Tippe aufs Bild oder die Liste' : 'Im ganzen Bild erkannt')}</span>
            </div>
            {teile.map((t, i) => {
              const wort = t.extra ? 'ergänzt' : sicherheitWort(t)
              const kcal = (t.lm.kcal * t.gramm) / 100
              const e = t.lm.getraenk ? 'ml' : 'g'
              const max = Math.max(t.lm.portion * 3, t.start * 2, 100)
              return (
                <div key={i} data-teil={i} className={`scan-teil${aktiv === i ? ' aktiv' : ''}${t.gewaehlt ? '' : ' aus'}`} style={{ ['--farbe' as string]: t.farbe }}>
                  <div className="scan-teil-zeile">
                    <label className="haken">
                      <input type="checkbox" checked={t.gewaehlt} aria-label={`${t.lm.name} übernehmen`} onChange={(ev) => setze(i, { gewaehlt: ev.target.checked })} />
                      <span aria-hidden="true"><Icon name="check" size={16} /></span>
                    </label>
                    <button className="scan-teil-name" onClick={() => setAlternativ(i)} aria-label={`${t.lm.name}: andere Lebensmittel wählen`}>
                      <i className="farb-punkt" />
                      <span>{t.lm.name}</span>
                      <Icon name="rechts" size={14} className="dreh" />
                    </button>
                    <button className="scan-teil-menge" onClick={() => setAktiv(aktiv === i ? undefined : i)} aria-expanded={aktiv === i}>
                      <span className={`wort w-${wort}`}>{wort}</span>
                      <span className="klein">{fmt(t.gramm)} {e} · <b>{fmt(kcal)} kcal</b></span>
                    </button>
                  </div>
                  {t.karte === null && !t.extra && aktiv === i && <div className="klein leise">Im ganzen Bild erkannt – keine eindeutige Stelle.</div>}
                  {aktiv === i && (
                    <div className="scan-menge" data-kein-wischen>
                      <input type="range" min={0} max={max} step={t.lm.getraenk ? 10 : 5} value={t.gramm} aria-label={`Menge ${t.lm.name} in ${e}`}
                        onChange={(ev) => setze(i, { gramm: Number(ev.target.value), gewaehlt: Number(ev.target.value) > 0 })} />
                      <div className="chips">
                        <button className={t.gramm === t.start ? 'chip aktiv' : 'chip'} onClick={() => setze(i, { gramm: t.start })}>
                          {fmt(t.start)} {e} <span className="klein">{t.extra ? 'deine Angabe' : 'typische Portion'}</span>
                        </button>
                        {[0.5, 1.5, 2].map((f) => (
                          <button key={f} className={t.gramm === Math.round(t.start * f) ? 'chip aktiv' : 'chip'} onClick={() => setze(i, { gramm: Math.round(t.start * f) })}>
                            {String(f).replace('.', ',')}×
                          </button>
                        ))}
                        {portionsAuswahl(t.lm).filter((p) => p.g !== t.start).slice(0, 3).map((p) => (
                          <button key={p.name} className={t.gramm === p.g ? 'chip aktiv' : 'chip'} onClick={() => setze(i, { gramm: p.g })}>{p.name}</button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
            {teile.some((t) => !t.sicher && !t.extra) && <p className="klein">Unsichere Treffer sind nur Vorschläge – zum Übernehmen abhaken.</p>}

            <div className="feld" style={{ marginTop: 12 }}>
              Fehlt etwas?
              <div className="plus-zeile">
                <input placeholder="z. B. 2 EL Soße, Cola 0,5 l" value={fehlt} enterKeyHint="done"
                  onChange={(e) => setFehlt(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && fehltHinzu()} />
                <button aria-label="Ergänzen" disabled={!fehltErgebnis?.komponenten.length} onClick={fehltHinzu}><Icon name="plus" size={20} /></button>
              </div>
              {fehltErgebnis && (
                <span className="klein">
                  {fehltErgebnis.komponenten.map((k) => `${k.name} ${fmt(k.menge)} ${k.einheit}`).join(', ') || 'Nichts erkannt'}
                  {fehltErgebnis.unbekannt.length > 0 && <> · unbekannt: {fehltErgebnis.unbekannt.join(', ')}</>}
                </span>
              )}
            </div>
            <div className="scan-auswege">
              {fotoKnopf}
              <button className="sekundaer" onClick={claudeMitBild}><Icon name="funken" size={18} /> Claude fragen</button>
            </div>
          </div>
        )}
      </div>

      {phase === 'fertig' && (
        <div className="scan-fuss">
          <button className="gross" disabled={!gewaehlt.length} onClick={fertig}>
            Übernehmen · {fmt(summe)} kcal{gewaehlt.length > 1 ? ` (${gewaehlt.length})` : ''}
          </button>
        </div>
      )}

      {alternativ !== undefined && teile[alternativ] && (
        <AlternativenBlatt
          aktuell={teile[alternativ].lm}
          andere={andereLm}
          extra={extraLm}
          zu={() => setAlternativ(undefined)}
          waehlen={(lm) => {
            const i = alternativ
            setTeile((alt) => alt.map((t, j) => (j === i ? { ...t, lm, gramm: lm.portion, start: lm.portion, gewaehlt: true, sicher: true, p: 1, karte: t.karte } : t)))
            setAlternativ(undefined)
          }}
        />
      )}
    </div>,
    document.body,
  )
}
