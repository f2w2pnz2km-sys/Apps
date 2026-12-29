// Erfassen: Vorschläge, Foto-Scan, Barcode, Suche, beide Claude-Wege und der Mahlzeit-Korb.
// Die angefangene Mahlzeit wird laufend gesichert (entwurf.ts) und nach Neustart wiederhergestellt.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  db, datumKey, eigenesAlsLebensmittel, eintraegeLoeschen, favoritAlsLebensmittel, ladeEinstellungen, MAHLZEIT_TYPEN,
  type MahlzeitTyp, type Quelle,
} from '../../db'
import { verkleinern } from '../../bild'
import { schaetzen } from '../../ki'
import { baueIndex, komponenteAus, norm, type Komponente } from '../../erkennung/text'
import type { Lebensmittel } from '../../erkennung/lebensmittel'
import {
  alsKomponente, antwortLesen, AnweisungStattAntwort, claudeOeffnen, ergebnisSumme, kopieren, mitBildTeilen, vorlageMitBild, vorlageOhneInfos,
  type ClaudeErgebnis,
} from '../../claudeApp'
import { entwurfJetztSpeichern, entwurfLaden, entwurfLoeschen, entwurfMerken } from '../../entwurf'
import { korbSpeichern, mengenSumme, nameAus, ohneKlammer, type KorbTeil } from '../../speichern'
import { typNachUhrzeit, zeitpunktFuer } from '../../mahlzeit'
import Pruefen, { type Entwurf } from '../Pruefen'
import { useBlobUrl } from '../../ui/blobUrl'
import MengenBlatt from '../MengenBlatt'
import EigenesBlatt from '../EigenesBlatt'
import RezeptBlatt from '../RezeptBlatt'
import ScanAnsicht from '../scan/ScanAnsicht'
import BarcodeBlatt from './BarcodeBlatt'
import ClaudeKarte, { ABLAGE_FEHLER } from './ClaudeKarte'
import Suche from './Suche'
import Korb from './Korb'
import Vorschlaege from './Vorschlaege'
import Icon from '../../ui/Icon'
import { tagTitel, zuDatum } from '../../ui/format'
import { fehlerText, toast, toastRueckgaengig } from '../../ui/toast'
import { useEbene } from '../../ui/ebenen'
import { useOnline } from '../../ui/online'
import { summieren } from '../../erkennung/text'

const MAX_FOTOS = 4

function Vorschau({ blob, onClick, weg }: { blob: Blob; onClick: () => void; weg: () => void }) {
  const url = useBlobUrl(blob)
  return (
    <span className="foto-daumen">
      <button className="foto-daumen-bild" onClick={onClick} aria-label="Foto ansehen und scannen">{url && <img src={url} alt="" />}</button>
      <button className="foto-daumen-weg" aria-label="Foto entfernen" onClick={weg}><Icon name="x" size={14} /></button>
    </span>
  )
}

export default function Erfassen({ fertig, typStart, tag: tagStart }: { fertig: () => void; typStart?: MahlzeitTyp; tag: string }) {
  const einst = useLiveQuery(ladeEinstellungen)
  const favs = useLiveQuery(() => db.favoriten.toArray(), [])
  const eigene = useLiveQuery(() => db.eigene.orderBy('name').toArray(), [])
  const online = useOnline()
  const [tag, setTag] = useState(tagStart)
  // Mahlzeit: selbst gewählt, sonst nach Uhrzeit (nur Getränke im Korb → „Getränk“)
  const [typWahl, setTypWahl] = useState<MahlzeitTyp | undefined>(typStart)
  const [eingabe, setEingabe] = useState('')
  const [korb, setKorb] = useState<KorbTeil[]>([])
  const [fotos, setFotos] = useState<Blob[]>([])
  const [geladen, setGeladen] = useState(false)
  const [auswahl, setAuswahl] = useState<{ lm: Lebensmittel; quelle: Quelle; index?: number; g?: number }>()
  const [eigenesOffen, setEigenesOffen] = useState<string>()
  const [neuerCode, setNeuerCode] = useState<string>()
  const [schnellOffen, setSchnellOffen] = useState(false)
  const [rezeptOffen, setRezeptOffen] = useState(false)
  const [barcodeOffen, setBarcodeOffen] = useState(false)
  const [scanFoto, setScanFoto] = useState<Blob>()
  const [entwurf, setEntwurf] = useState<Entwurf>()
  const [claude, setClaude] = useState<'mit-bild' | 'ohne-infos'>()
  const [claudeAnweisung, setClaudeAnweisung] = useState<string>()
  const [einfuegeVersuch, setEinfuegeVersuch] = useState<{ nr: number; text: string; fehler: string; warnung: boolean }>()
  const [claudeNachFoto, setClaudeNachFoto] = useState(false)
  const [laedt, setLaedt] = useState(false)
  const [fehler, setFehler] = useState<string>()
  const sucheRef = useRef<HTMLInputElement>(null)
  const claudeFotoRef = useRef<HTMLInputElement>(null)
  const heute = datumKey()
  const nachtragen = tag !== heute

  useEbene(!!entwurf, () => setEntwurf(undefined))
  const typGewaehlt = typWahl !== undefined
  const typ: MahlzeitTyp = typWahl ?? (korb.length && korb.every((t) => t.k.einheit === 'ml') ? 'Getränk' : typNachUhrzeit(einst?.uhrzeiten))


  // Angefangene Mahlzeit wiederherstellen (Neustart, App-Wechsel, Update)
  useEffect(() => {
    entwurfLaden().then((d) => {
      if (d) {
        setEingabe(d.text)
        setKorb(d.korb)
        setFotos(d.fotos)
        setClaude(d.claude)
        if (!typStart && d.typGewaehlt) setTypWahl(d.typ)
        if (d.tag && d.tag <= heute) setTag(d.tag)
        if (d.korb.length || d.text || d.fotos.length) toast('Angefangene Mahlzeit wiederhergestellt')
      }
      setGeladen(true)
    }).catch(() => setGeladen(true))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // laufend sichern
  useEffect(() => {
    if (!geladen) return
    entwurfMerken({ tag, typ, typGewaehlt, text: eingabe, korb, fotos, claude })
  }, [geladen, tag, typ, typGewaehlt, eingabe, korb, fotos, claude])
  // beim Verlassen sofort schreiben
  useEffect(() => {
    const weg = () => { if (document.visibilityState === 'hidden') void entwurfJetztSpeichern() }
    document.addEventListener('visibilitychange', weg)
    return () => { document.removeEventListener('visibilitychange', weg); void entwurfJetztSpeichern() }
  }, [])

  const favLm = useMemo(() => (favs ?? []).map(favoritAlsLebensmittel), [favs])
  const eigeneLm = useMemo(() => (eigene ?? []).map(eigenesAlsLebensmittel), [eigene])
  const index = useMemo(() => baueIndex([...favLm, ...eigeneLm]), [favLm, eigeneLm])
  const q = eingabe.trim()
  const zp = (t: MahlzeitTyp = typ) => zeitpunktFuer(tag, t, einst?.uhrzeiten, heute)
  const hinweise = einst?.claude_hinweise ?? ''

  // ── Korb ───────────────────────────────────────────────────────
  const inKorb = (teile: KorbTeil[]) => {
    setKorb((k) => [...k, ...teile])
    toast(teile.length === 1 ? `${ohneKlammer(teile[0].k.name)} hinzugefügt` : `${teile.length} Teile hinzugefügt`)
  }

  async function alleFertig() {
    await entwurfLoeschen()
    fertig()
  }

  async function eintragen() {
    try {
      const id = await korbSpeichern(korb, { typ, zeitpunkt: zp(), text: q, fotos })
      const alterKorb = korb
      await entwurfLoeschen()
      toastRueckgaengig(`${nameAus(alterKorb.map((t) => t.k))} eingetragen`, async () => { await eintraegeLoeschen([id]) })
      fertig()
    } catch (e) {
      setFehler(fehlerText(e))
    }
  }

  function pruefen() {
    const k = korb.map((t) => t.k)
    const aktiv = k.filter((x) => !x.enthalten)
    const quellen = new Set(korb.map((t) => t.quelle))
    setEntwurf({
      fotos, typ, zeitpunkt: zp(), name: nameAus(k), beschreibung: q || nameAus(k),
      ...mengenSumme(k), ...summieren(aktiv),
      quelle: quellen.size === 1 ? [...quellen][0] : 'Erkennung',
      ki_sicherheit: aktiv.every((x) => x.explizit) ? 'hoch' : 'mittel',
      bestandteile: [], komponenten: k,
    })
  }

  // Menge wählen: zuletzt selbst gegessene Menge vorbelegen
  function waehlen(lm: Lebensmittel, quelle: Quelle, g?: number) {
    if (g === undefined && !lm.id.startsWith('fav:')) {
      const f = favs?.find((x) => norm(x.name) === norm(lm.name))
      if (f) g = f.menge
    }
    setAuswahl({ lm, quelle, g })
  }

  // ── Fotos ──────────────────────────────────────────────────────
  async function fotoGewaehlt(f: File | undefined, scan = true) {
    if (!f) return
    setFehler(undefined)
    try {
      const q2 = einst?.foto_qualitaet ?? 'mittel'
      const klein = await verkleinern(f, q2 === 'klein' ? 768 : q2 === 'hoch' ? 1600 : 1024, q2 === 'hoch' ? 0.88 : 0.82)
      setFotos((alt) => [...alt, klein].slice(-MAX_FOTOS))
      if (scan) setScanFoto(klein)
      return klein
    } catch (e) {
      setFehler(fehlerText(e))
    }
  }

  // ── Claude ─────────────────────────────────────────────────────
  async function claudeLos(weg: 'mit-bild' | 'ohne-infos', anweisung: string, teilen?: Blob[]) {
    setClaude(weg)
    setClaudeAnweisung(undefined)
    setEinfuegeVersuch(undefined)
    setClaudeNachFoto(false)
    entwurfMerken({ tag, typ, typGewaehlt, text: eingabe, korb, fotos, claude: weg })
    // erst kopieren (im Tipp), dann öffnen/teilen
    const kopie = kopieren(anweisung)
    if (teilen?.length) {
      void entwurfJetztSpeichern()
      const r = await mitBildTeilen(teilen, anweisung)
      if (r === 'geht-nicht') claudeOeffnen()
      if (r === 'abgebrochen') toast('Teilen abgebrochen – die Anweisung ist kopiert')
    } else {
      claudeOeffnen()
      void entwurfJetztSpeichern()
    }
    if (!(await kopie)) setClaudeAnweisung(anweisung)
  }

  /** a) Claude fragen mit Bild – ohne Foto zuerst die Fotoauswahl */
  async function claudeMitBild() {
    if (!fotos.length) {
      setClaudeNachFoto(true)
      claudeFotoRef.current?.click()
      return
    }
    setScanFoto(undefined)
    if (einst?.proxy_url && online) return apiSchaetzen()
    await claudeLos('mit-bild', vorlageMitBild({ hinweise, text: q, fotos: fotos.length }), fotos)
  }

  /** b) Claude fragen ohne Infos – nur die Anweisung kopieren und Claude öffnen */
  function claudeOhneInfos() {
    void claudeLos('ohne-infos', vorlageOhneInfos(hinweise))
  }

  /** c) Antwort aus dem laufenden Claude-Chat direkt einfügen – ohne Claude zu öffnen */
  async function claudeEinfuegen() {
    let text = ''
    try {
      text = await navigator.clipboard.readText()
    } catch { /* nicht erlaubt → Karte mit Eingabefeld */ }
    try {
      if (!text.trim()) throw new Error(ABLAGE_FEHLER)
      claudeErgebnis(antwortLesen(text), text)
      setEinfuegeVersuch(undefined)
    } catch (e) {
      setEinfuegeVersuch((v) => ({ nr: (v?.nr ?? 0) + 1, text, fehler: fehlerText(e), warnung: e instanceof AnweisungStattAntwort }))
    }
  }

  function claudeErgebnis(e: ClaudeErgebnis, roh: string) {
    const s = ergebnisSumme(e)
    const komponenten = e.altFormat ? undefined : e.lebensmittel.map(alsKomponente)
    const alt = e.altFormat ? e.lebensmittel[0] : undefined
    setEntwurf({
      fotos, typ, zeitpunkt: zp(), beschreibung: q, name: e.name, portion: e.portion,
      ...(komponenten ? mengenSumme(komponenten) : { gramm: alt?.einheit === 'g' ? alt.menge || undefined : undefined, ml: alt?.einheit === 'ml' ? alt.menge || undefined : undefined }),
      ...s, quelle: 'Claude', ki_sicherheit: e.sicherheit, bestandteile: e.bestandteile ?? [], komponenten,
      rueckfrage: e.rueckfrage ?? undefined, ki_roh: roh, mikro: alt?.mikro, claudeJson: e.json,
    })
  }

  async function apiSchaetzen() {
    if (!einst) return
    setLaedt(true)
    setFehler(undefined)
    try {
      const { ergebnis, roh } = await schaetzen(einst, { fotos, text: q })
      claudeErgebnis(ergebnis, roh)
      setEntwurf((x) => (x ? { ...x, quelle: 'KI' } : x))
    } catch (e) {
      setFehler(fehlerText(e))
    } finally {
      setLaedt(false)
    }
  }

  if (entwurf) {
    return (
      <Pruefen
        entwurf={entwurf}
        fertig={alleFertig}
        zurueck={() => setEntwurf(undefined)}
        nochmalGefragt={() => { setEntwurf(undefined); setClaude('ohne-infos') }}
        fotosGeaendert={(f) => setFotos(f)}
      />
    )
  }

  const tagText = tagTitel(tag) === 'Gestern' ? 'gestern' : zuDatum(tag).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })

  return (
    <section className={korb.length ? 'mit-korb' : ''}>
      <h1>{typStart ? `${typStart} erfassen` : 'Erfassen'}</h1>
      {nachtragen && <p className="unterzeile">Wird für {tagText} nachgetragen.</p>}

      {(claude || einfuegeVersuch) && (
        <ClaudeKarte key={einfuegeVersuch?.nr ?? 0} weg={claude ?? 'direkt'} anweisung={claudeAnweisung} versuch={einfuegeVersuch} ergebnis={claudeErgebnis}
          abbrechen={() => { setClaude(undefined); setClaudeAnweisung(undefined); setEinfuegeVersuch(undefined) }} />
      )}

      <div className="chips typ-chips" role="radiogroup" aria-label="Mahlzeit">
        {MAHLZEIT_TYPEN.map((t) => (
          <button key={t} role="radio" aria-checked={t === typ} className={t === typ ? 'chip aktiv' : 'chip'} onClick={() => setTypWahl(t)}>{t}</button>
        ))}
      </div>

      {!q && !korb.length && <Vorschlaege typ={typ} tag={tag} fertig={alleFertig} />}

      {/* Die schnellen Wege */}
      <div className="wege">
        <label className="weg">
          <Icon name="kamera" size={24} />Foto
          <input type="file" accept="image/*" capture="environment" hidden onChange={(e) => { void fotoGewaehlt(e.target.files?.[0]); e.target.value = '' }} />
        </label>
        <label className="weg">
          <Icon name="bild" size={24} />Galerie
          <input type="file" accept="image/*" hidden onChange={(e) => { void fotoGewaehlt(e.target.files?.[0]); e.target.value = '' }} />
        </label>
        <button className="weg" onClick={() => setBarcodeOffen(true)}>
          <Icon name="barcode" size={24} />Barcode
        </button>
        <button className="weg" onClick={() => setSchnellOffen(true)}>
          <Icon name="flamme" size={24} />Schnell
        </button>
      </div>

      {/* Drei Wege zu Claude – gut sichtbar */}
      <div className="claude-wege">
        <button className="claude-weg" onClick={claudeMitBild} disabled={laedt}>
          <Icon name="kamera" size={20} />
          <span><b>Claude fragen mit Bild</b><span className="klein">{laedt ? 'Schätze …' : fotos.length ? `${fotos.length} Foto${fotos.length > 1 ? 's' : ''}${q ? ' + deine Infos' : ''}` : 'Foto wählen, dann teilen'}</span></span>
        </button>
        <button className="claude-weg" onClick={claudeOhneInfos}>
          <Icon name="funken" size={20} />
          <span><b>Claude fragen ohne Infos</b><span className="klein">Anweisung kopieren, Claude öffnen</span></span>
        </button>
        <button className="claude-weg" onClick={claudeEinfuegen}>
          <Icon name="einfuegen" size={20} />
          <span><b>Claude Infos einfügen</b><span className="klein">Kopierten Code direkt übernehmen</span></span>
        </button>
        <input ref={claudeFotoRef} type="file" accept="image/*" hidden onChange={async (e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (f) await fotoGewaehlt(f, false)
        }} />
      </div>
      {!online && <p className="klein hinweis">Offline: Claude, Online-Suche und Barcode-Abfrage brauchen Internet. Alles andere geht.</p>}

      {claudeNachFoto && fotos.length > 0 && (
        <div className="karte claude-senden">
          <div className="klein">Foto ist bereit. Optional oben ins Suchfeld schreiben, was drauf ist.</div>
          <button className="gross" onClick={claudeMitBild}><Icon name="teilen" size={20} /> An Claude senden</button>
        </div>
      )}

      {fotos.length > 0 && (
        <div className="fotos-zeile" data-kein-wischen>
          {fotos.map((f, i) => (
            <Vorschau key={i} blob={f} onClick={() => setScanFoto(f)} weg={() => setFotos(fotos.filter((_, j) => j !== i))} />
          ))}
          {fotos.length < MAX_FOTOS && (
            <label className="foto-daumen plus" aria-label="Weiteres Foto (Packung, Nährwerttabelle)">
              <Icon name="plus" size={20} />
              <input type="file" accept="image/*" hidden onChange={(e) => { void fotoGewaehlt(e.target.files?.[0], false); e.target.value = '' }} />
            </label>
          )}
          <span className="klein">Bis zu {MAX_FOTOS} Fotos – werden mit gespeichert</span>
        </div>
      )}

      {/* Suchen oder beschreiben */}
      <div className="suchfeld">
        <Icon name="suche" size={20} />
        <input
          ref={sucheRef}
          type="search" enterKeyHint="search" autoComplete="off" aria-label="Suchen oder beschreiben"
          placeholder="Suchen oder beschreiben …"
          value={eingabe}
          onChange={(e) => setEingabe(e.target.value)}
        />
        {eingabe && <button className="geist rund" aria-label="Eingabe löschen" onClick={() => setEingabe('')}><Icon name="x" size={18} /></button>}
      </div>
      {!q && <p className="klein suche-beispiel">z. B. „Döner groß, Cola 0,5“ oder „2 Brötchen mit Käse“</p>}

      {fehler && <p className="fehler" role="alert">{fehler}</p>}

      <Suche
        q={q} favs={favs ?? []} eigene={eigene ?? []} eigeneLm={eigeneLm} favLm={favLm} index={index}
        waehlen={waehlen}
        plus={(lm, quelle, g) => inKorb([{ k: komponenteAus(lm, g), quelle }])}
        alleHinzu={(k: Komponente[]) => { inKorb(k.map((x) => ({ k: x, quelle: 'Erkennung' as Quelle }))); setEingabe('') }}
        eigenesAnlegen={(n) => setEigenesOffen(n)}
        rezeptAnlegen={() => setRezeptOffen(true)}
        claudeMitText={(text) => void claudeLos('ohne-infos', vorlageOhneInfos(hinweise) + text)}
      />

      <details className="karte weitere">
        <summary><b>Weitere Wege</b> <span className="klein">{einst?.proxy_url ? 'eigene API, ' : ''}alles selbst</span></summary>
        {einst?.proxy_url && (
          <button className="sekundaer voll" disabled={laedt || (!fotos.length && !q) || !online} onClick={apiSchaetzen}>
            {laedt ? 'Schätze …' : 'KI-Schätzung (eigene API)'}
          </button>
        )}
        <button className="sekundaer voll" onClick={() => setEntwurf({
          fotos, typ, zeitpunkt: zp(), name: q || 'Mahlzeit', beschreibung: q,
          kcal: 0, eiweiss_g: 0, kohlenhydrate_g: 0, fett_g: 0, quelle: 'manuell', bestandteile: [],
        })}><Icon name="stift" size={18} /> Alle Werte selbst eintippen</button>
      </details>

      <Korb
        korb={korb}
        bearbeiten={(i) => {
          const t = korb[i]
          if (t.k.einheit === '%') return
          const lm: Lebensmittel = { id: t.k.lmId, name: t.k.name, syn: [], clip: '', portion: t.k.menge, getraenk: t.k.einheit === 'ml',
            kcal: t.k.pro100.kcal, eiweiss: t.k.pro100.eiweiss, kh: t.k.pro100.kh, fett: t.k.pro100.fett, mikro: t.k.mikro100 }
          setAuswahl({ lm, quelle: t.quelle, index: i })
        }}
        entfernen={(i) => {
          const weg = korb[i]
          setKorb(korb.filter((_, j) => j !== i))
          toastRueckgaengig(`${ohneKlammer(weg.k.name)} entfernt`, () => setKorb((k) => [...k.slice(0, i), weg, ...k.slice(i)]))
        }}
        eintragen={eintragen}
        pruefen={pruefen}
      />

      {scanFoto && einst && (
        <ScanAnsicht
          key={fotos.indexOf(scanFoto)}
          foto={scanFoto}
          einst={einst}
          index={index}
          extraLm={[...eigeneLm, ...favLm]}
          zu={() => setScanFoto(undefined)}
          uebernehmen={(teile) => { setScanFoto(undefined); if (teile.length) inKorb(teile) }}
          neuesFoto={(f) => {
            setFotos((alt) => alt.filter((x) => x !== scanFoto))
            setScanFoto(undefined)
            void fotoGewaehlt(f)
          }}
          claudeMitBild={claudeMitBild}
          beschreiben={() => { setScanFoto(undefined); window.setTimeout(() => sucheRef.current?.focus(), 250) }}
        />
      )}
      {auswahl && (
        <MengenBlatt
          key={auswahl.lm.id + (auswahl.index ?? '')}
          lm={auswahl.lm}
          start={auswahl.index !== undefined ? korb[auswahl.index]?.k.menge : auswahl.g}
          ersetzen={auswahl.index !== undefined}
          zu={() => setAuswahl(undefined)}
          direkt={auswahl.index === undefined && !korb.length ? async (k) => {
            setAuswahl(undefined)
            try {
              const id = await korbSpeichern([{ k, quelle: auswahl.quelle }], { typ, zeitpunkt: zp(), text: '', fotos })
              await entwurfLoeschen()
              toastRueckgaengig(`${ohneKlammer(k.name)} eingetragen`, async () => { await eintraegeLoeschen([id]) })
              fertig()
            } catch (e) { setFehler(fehlerText(e)) }
          } : undefined}
          hinzu={(k) => {
            if (auswahl.index !== undefined) {
              const i = auswahl.index
              setKorb((alt) => alt.map((t, j) => (j === i ? { ...t, k } : t)))
            } else inKorb([{ k, quelle: auswahl.quelle }])
            setAuswahl(undefined)
          }}
        />
      )}
      {barcodeOffen && (
        <BarcodeBlatt zu={() => setBarcodeOffen(false)} gefunden={(lm) => { setBarcodeOffen(false); setAuswahl({ lm, quelle: 'Barcode' }) }}
          anlegen={(code) => { setBarcodeOffen(false); setNeuerCode(code); setEigenesOffen('') }} />
      )}
      {eigenesOffen !== undefined && (
        <EigenesBlatt
          name={eigenesOffen}
          barcode={neuerCode}
          zu={() => { setEigenesOffen(undefined); setNeuerCode(undefined) }}
          gespeichert={(lm) => { setEigenesOffen(undefined); setNeuerCode(undefined); setAuswahl({ lm, quelle: 'manuell' }) }}
        />
      )}
      {rezeptOffen && (
        <RezeptBlatt
          index={index}
          zu={() => setRezeptOffen(false)}
          gespeichert={(lm) => { setRezeptOffen(false); setAuswahl({ lm, quelle: 'manuell' }) }}
        />
      )}
      {schnellOffen && (
        <EigenesBlatt
          schnell
          name={q}
          zu={() => setSchnellOffen(false)}
          gespeichert={(lm) => {
            setSchnellOffen(false)
            inKorb([{ k: { ...komponenteAus(lm, 100), lmId: 'schnell', einheit: '%' }, quelle: 'manuell' }])
          }}
        />
      )}
    </section>
  )
}
