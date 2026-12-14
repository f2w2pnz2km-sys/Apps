import { useEffect, useMemo, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, datumKey, favoritAlsLebensmittel, ladeEinstellungen, MAHLZEIT_TYPEN, type MahlzeitTyp } from '../db'
import { verkleinern } from '../bild'
import { schaetzen } from '../ki'
import { baueIndex, komponenteAus, textErkennen } from '../erkennung/text'
import { fotoErkennen, modellWarSchonGeladen, type FotoTreffer } from '../erkennung/foto'
import { barcodeAusFoto, produktLaden } from '../erkennung/barcode'
import { antwortLesen, claudePrompt, entwurfLaden, entwurfSpeichern } from '../claudeApp'
import Pruefen, { type Entwurf } from './Pruefen'
import { useBlobUrl } from './FotoBild'
import Icon from '../ui/Icon'
import { fmt, tagTitel, zuDatum } from '../ui/format'

function typNachUhrzeit(): MahlzeitTyp {
  const h = new Date().getHours()
  if (h < 10) return 'Frühstück'
  if (h < 15) return 'Mittag'
  if (h >= 17 && h < 22) return 'Abend'
  return 'Snack'
}

// Typische Uhrzeit, wenn ein vergangener Tag nachgetragen wird
const UHRZEIT: Record<MahlzeitTyp, [number, number]> = {
  Frühstück: [8, 0], Mittag: [12, 30], Abend: [19, 0], Snack: [16, 0], Getränk: [12, 0],
}

const ML_SCHNELL = [250, 330, 500]
const gross = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export default function Erfassen({ fertig, typStart, tag }: { fertig: () => void; typStart?: MahlzeitTyp; tag: string }) {
  const nachtragen = tag !== datumKey()
  const einst = useLiveQuery(ladeEinstellungen)
  const favs = useLiveQuery(() => db.favoriten.orderBy('anzahl').reverse().toArray(), []) ?? []
  const [foto, setFoto] = useState<Blob>()
  const [text, setText] = useState('')
  const [typ, setTyp] = useState<MahlzeitTyp>(typStart ?? typNachUhrzeit())
  const [typGewaehlt, setTypGewaehlt] = useState(!!typStart)
  const [ml, setMl] = useState<number>(330)
  const [laedt, setLaedt] = useState(false)
  const [fehler, setFehler] = useState<string>()
  const [entwurf, setEntwurf] = useState<Entwurf>()
  const vorschau = useBlobUrl(foto)

  // Foto-Erkennung
  const [treffer, setTreffer] = useState<FotoTreffer[]>()
  const [fotoStatus, setFotoStatus] = useState<string>()
  const fotoLauf = useRef(0)

  // Claude-App (Abo)
  const [claudeOffen, setClaudeOffen] = useState(false)
  const [antwort, setAntwort] = useState('')
  const [kopiert, setKopiert] = useState(false)

  // Barcode
  const [barcodeOffen, setBarcodeOffen] = useState(false)
  const [code, setCode] = useState('')

  const index = useMemo(() => baueIndex(favs.map(favoritAlsLebensmittel)), [favs])
  const ergebnis = useMemo(
    () => (text.trim() ? textErkennen(text, index, { getraenkMl: typ === 'Getränk' ? ml : undefined }) : undefined),
    [text, index, typ, ml],
  )

  // Nur Getränke erkannt → Typ „Getränk“ vorschlagen
  useEffect(() => {
    if (typGewaehlt || !ergebnis?.komponenten.length) return
    const alleGetraenke = ergebnis.komponenten.every((k) => k.einheit === 'ml')
    if (alleGetraenke && typ !== 'Getränk') setTyp('Getränk')
    if (!alleGetraenke && typ === 'Getränk') setTyp(typNachUhrzeit())
  }, [ergebnis, typGewaehlt, typ])

  // Nach Rückkehr aus der Claude-App den Entwurf wiederherstellen
  useEffect(() => {
    entwurfLaden().then((d) => {
      if (!d) return
      setText(d.text)
      setTyp(d.typ)
      setMl(d.ml)
      if (d.foto) setFoto(d.foto)
      if (d.wartetAufClaude) setClaudeOffen(true)
    })
  }, [])

  async function erkenneFoto(b: Blob) {
    const lauf = ++fotoLauf.current
    setTreffer(undefined)
    setFotoStatus('Erkenne …')
    try {
      const t = await fotoErkennen(b, ({ phase, prozent }) => {
        if (lauf === fotoLauf.current) setFotoStatus(prozent !== undefined && prozent < 100 ? `${phase} … ${prozent} %` : `${phase} …`)
      })
      if (lauf !== fotoLauf.current) return
      setTreffer(t)
      setFotoStatus(undefined)
      // Sicherer Treffer und noch kein Text → direkt eintragen
      setText((alt) => (alt.trim() || t[0].p < 0.45 ? alt : t[0].lm.name.replace(/\s*\(.*\)/, '')))
    } catch (e) {
      if (lauf === fotoLauf.current) setFotoStatus(`Bilderkennung fehlgeschlagen: ${e instanceof Error ? e.message : e}`)
    }
  }

  async function fotoGewaehlt(f?: File) {
    if (!f) return
    setFehler(undefined)
    try {
      const klein = await verkleinern(f)
      setFoto(klein)
      if (modellWarSchonGeladen()) erkenneFoto(klein)
      else setTreffer(undefined)
    } catch (e) {
      setFehler(String(e))
    }
  }

  function trefferWaehlen(t: FotoTreffer) {
    const name = t.lm.name.replace(/\s*\(.*\)/, '')
    setText((alt) => (alt.trim() ? `${alt.trim()}, ${name}` : name))
  }

  const zeitpunktFuer = (t: MahlzeitTyp) => {
    if (!nachtragen) return Date.now()
    const d = zuDatum(tag)
    d.setHours(...UHRZEIT[t])
    return d.getTime()
  }

  const basis = (): Entwurf => ({
    foto,
    typ,
    zeitpunkt: zeitpunktFuer(typ),
    name: gross(text.trim().slice(0, 60)) || (typ === 'Getränk' ? 'Getränk' : 'Mahlzeit'),
    beschreibung: text,
    ml: typ === 'Getränk' ? ml : undefined,
    kcal: 0, eiweiss_g: 0, kohlenhydrate_g: 0, fett_g: 0,
    quelle: 'manuell',
    bestandteile: [],
  })

  function uebernehmen() {
    if (!ergebnis?.komponenten.length) return
    const k = ergebnis.komponenten
    const aktiv = k.filter((x) => !x.enthalten && x.menge > 0)
    const g = aktiv.filter((x) => x.einheit === 'g').reduce((a, x) => a + x.menge, 0)
    const m = aktiv.filter((x) => x.einheit === 'ml').reduce((a, x) => a + x.menge, 0)
    setEntwurf({
      ...basis(),
      ...ergebnis.summe,
      // Mehrere Bestandteile → kurzer Name „Döner + Cola“; einzelne behalten den Text (Größe wird mitgelernt)
      name: aktiv.length > 1 ? aktiv.map((x) => x.name.replace(/\s*\(.*\)/, '')).join(' + ').slice(0, 60) : basis().name,
      gramm: g || undefined,
      ml: m || undefined,
      quelle: 'Erkennung',
      ki_sicherheit: ergebnis.sicherheit,
      komponenten: k,
      rueckfrage: ergebnis.unbekannt.length
        ? `Nicht erkannt: „${ergebnis.unbekannt.join(', ')}“ – unten bei „Etwas ergänzen“ anders formulieren oder Werte anpassen.`
        : undefined,
    })
  }

  // ── Claude-App übers Abo ───────────────────────────────────────
  function claudeStarten() {
    const prompt = claudePrompt({ text, typ, ml: typ === 'Getränk' ? ml : undefined, mitFoto: !!foto })
    // Entwurf sichern: iOS lädt die App beim Zurückkehren evtl. neu
    entwurfSpeichern({ text, typ, ml, foto, wartetAufClaude: true })
    setClaudeOffen(true)
    navigator.clipboard?.writeText(prompt).then(() => setKopiert(true)).catch(() => {})
    const datei = foto ? new File([foto], 'essen.jpg', { type: 'image/jpeg' }) : undefined
    if (datei && navigator.canShare?.({ files: [datei], text: prompt })) {
      // Teilen-Menü → „Claude“ wählen: Foto + Text landen direkt im Chat
      navigator.share({ files: [datei], text: prompt }).catch(() => {})
    } else {
      window.open('https://claude.ai/new', '_blank')
    }
  }

  async function antwortEinfuegen() {
    try {
      const t = await navigator.clipboard.readText()
      setAntwort(t)
      claudeUebernehmen(t)
    } catch {
      setFehler('Zwischenablage nicht lesbar – Antwort bitte unten ins Feld einfügen.')
    }
  }

  function claudeUebernehmen(t = antwort) {
    setFehler(undefined)
    try {
      const s = antwortLesen(t)
      setEntwurf({
        ...basis(),
        name: s.name,
        portion: s.portion,
        gramm: s.gramm ?? undefined,
        ml: s.ml ?? (typ === 'Getränk' ? ml : undefined),
        kcal: s.kcal, eiweiss_g: s.eiweiss_g, kohlenhydrate_g: s.kohlenhydrate_g, fett_g: s.fett_g,
        quelle: 'Claude',
        ki_sicherheit: s.sicherheit,
        bestandteile: s.bestandteile,
        rueckfrage: s.rueckfrage ?? undefined,
        ki_roh: t,
      })
    } catch (e) {
      setFehler(e instanceof Error ? e.message : String(e))
    }
  }

  // ── Barcode ────────────────────────────────────────────────────
  async function barcodeSuchen(c: string) {
    setLaedt(true)
    setFehler(undefined)
    try {
      const lm = await produktLaden(c)
      const k = komponenteAus(lm, lm.stueck ?? lm.portion)
      setEntwurf({
        ...basis(),
        typ: lm.getraenk ? 'Getränk' : typ,
        zeitpunkt: zeitpunktFuer(lm.getraenk ? 'Getränk' : typ),
        name: lm.name,
        beschreibung: `Barcode ${c}`,
        kcal: k.kcal, eiweiss_g: k.eiweiss_g, kohlenhydrate_g: k.kohlenhydrate_g, fett_g: k.fett_g,
        gramm: k.einheit === 'g' ? k.menge : undefined,
        ml: k.einheit === 'ml' ? k.menge : undefined,
        quelle: 'Barcode',
        ki_sicherheit: 'hoch',
        komponenten: [k],
      })
    } catch (e) {
      setFehler(e instanceof Error ? e.message : String(e))
    } finally {
      setLaedt(false)
    }
  }

  async function barcodeFoto(f?: File) {
    if (!f) return
    setLaedt(true)
    setFehler(undefined)
    try {
      const c = await barcodeAusFoto(f)
      if (!c) throw new Error('Kein Barcode erkannt – näher ran, scharf und gerade fotografieren oder Nummer eintippen.')
      setCode(c)
      await barcodeSuchen(c)
    } catch (e) {
      setFehler(e instanceof Error ? e.message : String(e))
      setLaedt(false)
    }
  }

  // ── API (optional, kostenpflichtig) ────────────────────────────
  async function apiSchaetzen() {
    if (!einst) return
    setLaedt(true)
    setFehler(undefined)
    try {
      const { schaetzung: s, roh } = await schaetzen(einst, { foto, text, typ, ml: typ === 'Getränk' ? ml : undefined })
      setEntwurf({
        ...basis(), name: s.name, portion: s.portion, gramm: s.gramm ?? undefined,
        ml: s.ml ?? (typ === 'Getränk' ? ml : undefined), kcal: s.kcal, eiweiss_g: s.eiweiss_g,
        kohlenhydrate_g: s.kohlenhydrate_g, fett_g: s.fett_g, quelle: 'KI', ki_sicherheit: s.sicherheit,
        bestandteile: s.bestandteile, rueckfrage: s.rueckfrage ?? undefined, ki_roh: roh,
      })
    } catch (e) {
      setFehler(e instanceof Error ? e.message : String(e))
    } finally {
      setLaedt(false)
    }
  }

  if (entwurf) return <Pruefen entwurf={entwurf} fertig={fertig} zurueck={() => setEntwurf(undefined)} />

  const k = ergebnis?.komponenten ?? []

  return (
    <section>
      <h1>{typStart ? `${typStart} erfassen` : 'Erfassen'}</h1>
      {nachtragen && <p className="unterzeile">Wird für {tagTitel(tag) === 'Gestern' ? 'gestern' : zuDatum(tag).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })} nachgetragen.</p>}

      {/* Foto */}
      <div className="karte">
        {vorschau ? (
          <div className="foto-gross-wrap">
            <img src={vorschau} className="foto-gross" alt="Vorschau" />
            <button className="sekundaer klein-btn" onClick={() => { setFoto(undefined); setTreffer(undefined); fotoLauf.current++ ; setFotoStatus(undefined) }}>Foto entfernen</button>
          </div>
        ) : (
          <div className="foto-wahl drei">
            <label className="btn">
              <Icon name="kamera" size={26} />
              Kamera
              <input type="file" accept="image/*" capture="environment" hidden onChange={(e) => fotoGewaehlt(e.target.files?.[0])} />
            </label>
            <label className="btn sekundaer">
              <Icon name="bild" size={26} />
              Galerie
              <input type="file" accept="image/*" hidden onChange={(e) => fotoGewaehlt(e.target.files?.[0])} />
            </label>
            <button className="sekundaer" onClick={() => setBarcodeOffen((x) => !x)}>
              <Icon name="barcode" size={26} />
              Barcode
            </button>
          </div>
        )}

        {foto && !treffer && !fotoStatus && (
          <button className="sekundaer voll" onClick={() => erkenneFoto(foto)}>
            <Icon name="funken" size={18} /> Foto erkennen{modellWarSchonGeladen() ? '' : ' (beim 1. Mal ca. 150 MB laden, WLAN)'}
          </button>
        )}
        {fotoStatus && <p className="klein">{fotoStatus}</p>}
        {treffer && (
          <div>
            <div className="klein">Auf dem Foto erkannt – antippen zum Hinzufügen:</div>
            <div className="chips">
              {treffer.filter((t, i) => i === 0 || t.p >= 0.05).map((t) => (
                <button key={t.lm.id} className="chip" onClick={() => trefferWaehlen(t)}>
                  {t.lm.name.replace(/\s*\(.*\)/, '')} <span className="klein">{Math.round(t.p * 100)} %</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Barcode */}
      {barcodeOffen && !vorschau && (
        <div className="karte">
          <h2>Barcode</h2>
          <label className="btn voll">
            <Icon name="kamera" size={18} /> Barcode fotografieren
            <input type="file" accept="image/*" capture="environment" hidden onChange={(e) => barcodeFoto(e.target.files?.[0])} />
          </label>
          <div className="plus-zeile">
            <input inputMode="numeric" placeholder="oder Nummer eintippen" value={code} onChange={(e) => setCode(e.target.value)} />
            <button disabled={laedt || code.replace(/\D/g, '').length < 8} onClick={() => barcodeSuchen(code)}>Suchen</button>
          </div>
          <p className="klein">Daten von Open Food Facts (frei, kostenlos). Menge danach anpassen.</p>
        </div>
      )}

      {/* Text */}
      <div className="karte">
        <label className="feld">
          Was ist es? (mit Menge, wenn du sie weißt)
          <textarea
            rows={2}
            value={text}
            placeholder="z. B. Döner mit Kräutersauce, groß · 2 Brötchen mit Käse · Cola 0,5 l"
            onChange={(e) => setText(e.target.value)}
          />
        </label>

        {!text.trim() && favs.length > 0 && (
          <div>
            <div className="klein">Deine häufigsten (1 Tipp = eintragen):</div>
            <div className="chips">
              {favs.slice(0, 8).map((f) => (
                <button key={f.id} className="chip" onClick={() => setEntwurf({
                  ...basis(), typ: typGewaehlt ? typ : f.typ, zeitpunkt: zeitpunktFuer(typGewaehlt ? typ : f.typ), name: f.name, beschreibung: f.name,
                  kcal: f.kcal, eiweiss_g: f.eiweiss_g, kohlenhydrate_g: f.kohlenhydrate_g, fett_g: f.fett_g,
                  gramm: f.einheit === 'g' ? f.menge : undefined, ml: f.einheit === 'ml' ? f.menge : undefined,
                  quelle: 'Favorit', ki_sicherheit: 'hoch',
                })}>{f.name} <span className="klein">{f.kcal}</span></button>
              ))}
            </div>
          </div>
        )}

        {ergebnis && (
          <div className="erkannt">
            {k.map((x, i) => (
              <div key={i} className={x.enthalten ? 'erkannt-zeile enthalten' : 'erkannt-zeile'}>
                <span>{x.menge < 0 ? '− ' : ''}{x.name}</span>
                <span className="klein">
                  {x.enthalten ? 'enthalten' : `${Math.abs(x.menge)} ${x.einheit}${x.explizit ? '' : ' (typisch)'} · ${x.kcal} kcal`}
                </span>
              </div>
            ))}
            {ergebnis.unbekannt.length > 0 && (
              <div className="erkannt-zeile unbekannt">
                <span>Nicht erkannt: {ergebnis.unbekannt.join(', ')}</span>
              </div>
            )}
            {k.length > 0 && (
              <div className="erkannt-summe">
                <span>≈ {fmt(ergebnis.summe.kcal)} kcal</span>
                <span className="klein">
                  E {Math.round(ergebnis.summe.eiweiss_g)} g · KH {Math.round(ergebnis.summe.kohlenhydrate_g)} g · F {Math.round(ergebnis.summe.fett_g)} g
                </span>
              </div>
            )}
          </div>
        )}

        <div className="chips">
          {MAHLZEIT_TYPEN.map((t) => (
            <button key={t} className={t === typ ? 'chip aktiv' : 'chip'} onClick={() => { setTyp(t); setTypGewaehlt(true) }}>{t}</button>
          ))}
        </div>

        {typ === 'Getränk' && (
          <div className="chips">
            {ML_SCHNELL.map((m) => (
              <button key={m} className={m === ml ? 'chip aktiv' : 'chip'} onClick={() => setMl(m)}>{m} ml</button>
            ))}
            <input type="number" inputMode="numeric" className="ml-feld" value={ml} onChange={(e) => setMl(Number(e.target.value))} />
          </div>
        )}
      </div>

      {fehler && <p className="fehler">{fehler}</p>}

      <div className="aktionen">
        <button className="gross" disabled={!k.length || laedt} onClick={uebernehmen}>
          {k.length ? `Übernehmen · ${fmt(ergebnis!.summe.kcal)} kcal` : 'Übernehmen'}
        </button>
        <button className="sekundaer" disabled={laedt || (!foto && !text.trim())} onClick={claudeStarten}>
          <Icon name="funken" size={18} /> Genauer mit Claude-App (Abo)
        </button>
        {einst?.proxy_url && (
          <button className="sekundaer" disabled={laedt} onClick={apiSchaetzen}>
            {laedt ? 'Schätze …' : 'KI-Schätzung (API)'}
          </button>
        )}
        <button className="geist" disabled={laedt} onClick={() => setEntwurf(basis())}>
          <Icon name="stift" size={18} /> Werte selbst eintragen
        </button>
      </div>

      {claudeOffen && (
        <div className="karte">
          <h2>Claude-App</h2>
          <ol className="schritte">
            <li>{foto ? 'Im Teilen-Menü „Claude“ wählen (oder Foto in Claude anhängen).' : 'Claude öffnet sich.'} {kopiert ? 'Die Anfrage ist kopiert – ins Chatfeld einfügen und senden.' : ''}</li>
            <li>Claudes Antwort (den Codeblock) kopieren.</li>
            <li>Hierher zurück und einfügen:</li>
          </ol>
          <button className="voll" onClick={antwortEinfuegen}><Icon name="download" size={18} /> Antwort einfügen</button>
          <textarea rows={3} placeholder="…oder hier hineinkopieren" value={antwort} onChange={(e) => setAntwort(e.target.value)} />
          <div className="aktionen">
            <button className="sekundaer" disabled={!antwort.trim()} onClick={() => claudeUebernehmen()}>Übernehmen</button>
          </div>
        </div>
      )}
    </section>
  )
}
