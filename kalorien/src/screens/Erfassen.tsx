import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  db, datumKey, eigenesAlsLebensmittel, favoritAlsLebensmittel, ladeEinstellungen, MAHLZEIT_TYPEN,
  type MahlzeitTyp, type Quelle,
} from '../db'
import { verkleinern } from '../bild'
import { schaetzen } from '../ki'
import { baueIndex, komponenteAus, summieren, textErkennen, type Komponente } from '../erkennung/text'
import { altesModellDa, downloadAbo, downloadStand, DOWNLOAD_MB, fotoErkennen, modellHerunterladen, modellWarSchonGeladen, type FotoTreffer } from '../erkennung/foto'
import { barcodeAusFoto, produktLaden, produkteSuchen } from '../erkennung/barcode'
import { suchen } from '../erkennung/suche'
import type { Lebensmittel } from '../erkennung/lebensmittel'
import { antwortLesen, claudePrompt, entwurfLaden, entwurfLoeschen, entwurfSpeichern } from '../claudeApp'
import Pruefen, { type Entwurf } from './Pruefen'
import { useBlobUrl } from './FotoBild'
import MengenBlatt from './MengenBlatt'
import EigenesBlatt from './EigenesBlatt'
import RezeptBlatt from './RezeptBlatt'
import Icon from '../ui/Icon'
import { fmt, tagTitel, zuDatum } from '../ui/format'
import { toast } from '../ui/toast'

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

type Reiter = 'zuletzt' | 'haeufig' | 'meine'
interface KorbTeil { k: Komponente; quelle: Quelle }

const ohneKlammer = (s: string) => s.replace(/\s*\(.*\)/, '')
const quelleVon = (lm: Lebensmittel): Quelle =>
  lm.id.startsWith('eigen:') ? 'manuell' : lm.id.startsWith('fav:') ? 'Favorit' : lm.id.startsWith('off:') ? 'Barcode' : 'Erkennung'

export default function Erfassen({ fertig, typStart, tag }: { fertig: () => void; typStart?: MahlzeitTyp; tag: string }) {
  const nachtragen = tag !== datumKey()
  const einst = useLiveQuery(ladeEinstellungen)
  const favs = useLiveQuery(() => db.favoriten.toArray(), [])
  const eigene = useLiveQuery(() => db.eigene.orderBy('name').toArray(), [])
  const [typ, setTyp] = useState<MahlzeitTyp>(typStart ?? typNachUhrzeit())
  const [typGewaehlt, setTypGewaehlt] = useState(!!typStart)
  const [eingabe, setEingabe] = useState('')
  const [korb, setKorb] = useState<KorbTeil[]>([])
  const [reiter, setReiter] = useState<Reiter>('zuletzt')
  const [auswahl, setAuswahl] = useState<{ lm: Lebensmittel; quelle: Quelle; index?: number; g?: number }>()
  const [eigenesOffen, setEigenesOffen] = useState<string>() // Name zum Vorbelegen
  const [schnellOffen, setSchnellOffen] = useState(false)
  const [rezeptOffen, setRezeptOffen] = useState(false)
  const [entwurf, setEntwurf] = useState<Entwurf>()
  const [laedt, setLaedt] = useState(false)
  const [fehler, setFehler] = useState<string>()

  // Foto
  const [foto, setFoto] = useState<Blob>()
  const vorschau = useBlobUrl(foto)
  const [treffer, setTreffer] = useState<FotoTreffer[]>()
  const [fotoStatus, setFotoStatus] = useState<string>()
  const [fotoBenutzt, setFotoBenutzt] = useState(false) // Vorschlag übernommen → Foto-Karte klein
  const fotoLauf = useRef(0)
  const dl = useSyncExternalStore(downloadAbo, downloadStand)
  const modellDa = dl.phase === 'bereit' || modellWarSchonGeladen()

  // Barcode & Online
  const [barcodeOffen, setBarcodeOffen] = useState(false)
  const [code, setCode] = useState('')
  const [online, setOnline] = useState<{ q: string; liste: Lebensmittel[] }>()

  // Claude-App (Abo)
  const [claudeOffen, setClaudeOffen] = useState(false)
  const [antwort, setAntwort] = useState('')
  const [kopiert, setKopiert] = useState(false)

  const favLm = useMemo(() => (favs ?? []).map(favoritAlsLebensmittel), [favs])
  const eigeneLm = useMemo(() => (eigene ?? []).map(eigenesAlsLebensmittel), [eigene])
  const index = useMemo(() => baueIndex([...favLm, ...eigeneLm]), [favLm, eigeneLm])
  const haeufig = useMemo(() => new Map((favs ?? []).map((f) => [f.name.toLowerCase(), f.anzahl])), [favs])

  const q = eingabe.trim()
  const beschreibung = useMemo(() => (q ? textErkennen(q, index) : undefined), [q, index])
  const ergebnisse = useMemo(() => (q ? suchen(q, [...eigeneLm, ...favLm], haeufig, 25) : []), [q, eigeneLm, favLm, haeufig])
  // „Aus deiner Beschreibung“ nur zeigen, wenn sie mehr kann als die Suche: mehrere Teile oder eine Mengenangabe
  const beschreibungZeigen = !!beschreibung?.komponenten.length &&
    (beschreibung.komponenten.length > 1 || /\d/.test(q) || beschreibung.komponenten.some((k) => k.explizit))

  // Nur Getränke im Korb → Typ „Getränk“ vorschlagen
  useEffect(() => {
    if (typGewaehlt || !korb.length) return
    const alleGetraenke = korb.every((t) => t.k.einheit === 'ml')
    if (alleGetraenke && typ !== 'Getränk') setTyp('Getränk')
    if (!alleGetraenke && typ === 'Getränk') setTyp(typNachUhrzeit())
  }, [korb, typGewaehlt, typ])

  // Nach Rückkehr aus der Claude-App den Entwurf wiederherstellen
  useEffect(() => {
    entwurfLaden().then((d) => {
      if (!d) return
      setEingabe(d.text)
      setTyp(d.typ)
      if (d.foto) setFoto(d.foto)
      if (d.wartetAufClaude) setClaudeOffen(true)
    })
  }, [])

  const zeitpunktFuer = (t: MahlzeitTyp) => {
    if (!nachtragen) return Date.now()
    const d = zuDatum(tag)
    d.setHours(...UHRZEIT[t])
    return d.getTime()
  }

  // ── Korb ───────────────────────────────────────────────────────
  const inKorb = (teile: KorbTeil[]) => {
    setKorb((k) => [...k, ...teile])
    if (foto) setFotoBenutzt(true)
    toast(teile.length === 1 ? `${ohneKlammer(teile[0].k.name)} hinzugefügt` : `${teile.length} Teile hinzugefügt`)
  }
  const korbSumme = summieren(korb.map((t) => t.k))

  function weiter() {
    const k = korb.map((t) => t.k)
    const aktiv = k.filter((x) => !x.enthalten && x.menge > 0)
    const g = aktiv.filter((x) => x.einheit === 'g').reduce((a, x) => a + x.menge, 0)
    const m = aktiv.filter((x) => x.einheit === 'ml').reduce((a, x) => a + x.menge, 0)
    const quellen = new Set(korb.map((t) => t.quelle))
    const namen = [...new Set(aktiv.map((x) => ohneKlammer(x.name)))]
    setEntwurf({
      foto, typ, zeitpunkt: zeitpunktFuer(typ),
      name: namen.length <= 3 ? namen.join(' + ') : `${namen.slice(0, 2).join(' + ')} + ${namen.length - 2} weitere`,
      beschreibung: q || namen.join(', '),
      gramm: g || undefined, ml: m || undefined,
      ...korbSumme,
      quelle: quellen.size === 1 ? [...quellen][0] : 'Erkennung',
      ki_sicherheit: aktiv.every((x) => x.explizit) ? 'hoch' : 'mittel',
      bestandteile: [],
      komponenten: k,
    })
  }

  // ── Foto ───────────────────────────────────────────────────────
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
      setFotoBenutzt(false)
      setTreffer(undefined)
      setFotoStatus(undefined)
      if (modellWarSchonGeladen() || downloadStand().phase === 'bereit') erkenneFoto(klein)
    } catch (e) {
      setFehler(String(e))
    }
  }

  function fotoWeg() {
    fotoLauf.current++
    entwurfLoeschen()
    setFotoBenutzt(false)
    setFoto(undefined)
    setTreffer(undefined)
    setFotoStatus(undefined)
  }

  // ── Barcode & Online ──────────────────────────────────────────
  async function barcodeSuchen(c: string) {
    setLaedt(true)
    setFehler(undefined)
    try {
      const lm = await produktLaden(c)
      setAuswahl({ lm, quelle: 'Barcode' })
      setBarcodeOffen(false)
      setCode('')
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

  async function onlineSuchen() {
    setLaedt(true)
    setFehler(undefined)
    try {
      setOnline({ q, liste: await produkteSuchen(q) })
    } catch (e) {
      setFehler(e instanceof Error ? e.message : String(e))
    } finally {
      setLaedt(false)
    }
  }

  // ── Claude-App übers Abo ──────────────────────────────────────
  function claudeStarten() {
    const prompt = claudePrompt({ text: q, typ, mitFoto: !!foto })
    entwurfSpeichern({ text: q, typ, ml: 0, foto, wartetAufClaude: true })
    setClaudeOffen(true)
    navigator.clipboard?.writeText(prompt).then(() => setKopiert(true)).catch(() => {})
    const datei = foto ? new File([foto], 'essen.jpg', { type: 'image/jpeg' }) : undefined
    if (datei && navigator.canShare?.({ files: [datei], text: prompt })) {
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
      setFehler('Zwischenablage nicht lesbar – Antwort bitte ins Feld einfügen.')
    }
  }

  function claudeUebernehmen(t = antwort) {
    setFehler(undefined)
    try {
      const s = antwortLesen(t)
      setEntwurf({
        foto, typ, zeitpunkt: zeitpunktFuer(typ), beschreibung: q,
        name: s.name, portion: s.portion, gramm: s.gramm ?? undefined, ml: s.ml ?? undefined,
        kcal: s.kcal, eiweiss_g: s.eiweiss_g, kohlenhydrate_g: s.kohlenhydrate_g, fett_g: s.fett_g,
        quelle: 'Claude', ki_sicherheit: s.sicherheit, bestandteile: s.bestandteile,
        rueckfrage: s.rueckfrage ?? undefined, ki_roh: t, mikro: s.mikro,
      })
    } catch (e) {
      setFehler(e instanceof Error ? e.message : String(e))
    }
  }

  async function apiSchaetzen() {
    if (!einst) return
    setLaedt(true)
    setFehler(undefined)
    try {
      const { schaetzung: s, roh } = await schaetzen(einst, { foto, text: q, typ })
      setEntwurf({
        foto, typ, zeitpunkt: zeitpunktFuer(typ), beschreibung: q,
        name: s.name, portion: s.portion, gramm: s.gramm ?? undefined, ml: s.ml ?? undefined,
        kcal: s.kcal, eiweiss_g: s.eiweiss_g, kohlenhydrate_g: s.kohlenhydrate_g, fett_g: s.fett_g,
        quelle: 'KI', ki_sicherheit: s.sicherheit, bestandteile: s.bestandteile, rueckfrage: s.rueckfrage ?? undefined, ki_roh: roh,
        mikro: s.mikro,
      })
    } catch (e) {
      setFehler(e instanceof Error ? e.message : String(e))
    } finally {
      setLaedt(false)
    }
  }

  if (entwurf) return <Pruefen entwurf={entwurf} fertig={fertig} zurueck={() => setEntwurf(undefined)} />

  const zeile = (lm: Lebensmittel, quelle: Quelle, marke?: string, g = lm.portion, stueck?: number) => (
    <div key={lm.id + ':' + g} className="ergebnis">
      <button className="ergebnis-text" onClick={() => setAuswahl({ lm, quelle, g: g !== lm.portion ? g : undefined })}>
        <span className="ergebnis-name">{lm.name}{marke && <span className="marke">{marke}</span>}</span>
        <span className="klein">{stueck ? `${stueck} Stück · ` : ''}{fmt(g)} {lm.getraenk ? 'ml' : 'g'} · {fmt((lm.kcal * g) / 100)} kcal{lm.kategorie && lm.kategorie !== 'Eigene' ? ` · ${lm.kategorie}` : ''}</span>
      </button>
      <button className="plus-rund" aria-label={`${lm.name} hinzufügen`} onClick={() => inKorb([{ k: komponenteAus(lm, g), quelle }])}>
        <Icon name="plus" size={20} />
      </button>
    </div>
  )

  const zuletzt = [...(favs ?? [])].sort((a, b) => b.zuletzt - a.zuletzt).slice(0, 15)
  const oft = [...(favs ?? [])].sort((a, b) => b.anzahl - a.anzahl).slice(0, 15)
  const liste = reiter === 'zuletzt' ? zuletzt : oft

  return (
    <section className={korb.length ? 'mit-korb' : ''}>
      <h1>{typStart ? `${typStart} erfassen` : 'Erfassen'}</h1>
      {nachtragen && (
        <p className="unterzeile">
          Wird für {tagTitel(tag) === 'Gestern' ? 'gestern' : zuDatum(tag).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })} nachgetragen.
        </p>
      )}

      <div className="chips typ-chips">
        {MAHLZEIT_TYPEN.map((t) => (
          <button key={t} className={t === typ ? 'chip aktiv' : 'chip'} onClick={() => { setTyp(t); setTypGewaehlt(true) }}>{t}</button>
        ))}
      </div>

      {/* Die vier schnellen Wege */}
      <div className="wege">
        <label className="weg">
          <Icon name="kamera" size={24} />Foto
          <input type="file" accept="image/*" capture="environment" hidden onChange={(e) => { fotoGewaehlt(e.target.files?.[0]); e.target.value = '' }} />
        </label>
        <label className="weg">
          <Icon name="bild" size={24} />Galerie
          <input type="file" accept="image/*" hidden onChange={(e) => { fotoGewaehlt(e.target.files?.[0]); e.target.value = '' }} />
        </label>
        <button className={barcodeOffen ? 'weg aktiv' : 'weg'} onClick={() => setBarcodeOffen((x) => !x)}>
          <Icon name="barcode" size={24} />Barcode
        </button>
        <button className="weg" onClick={() => setSchnellOffen(true)}>
          <Icon name="flamme" size={24} />Schnell
        </button>
      </div>

      {barcodeOffen && (
        <div className="karte">
          <label className="btn voll" style={{ marginTop: 0 }}>
            <Icon name="kamera" size={18} /> Barcode fotografieren
            <input type="file" accept="image/*" capture="environment" hidden onChange={(e) => { barcodeFoto(e.target.files?.[0]); e.target.value = '' }} />
          </label>
          <div className="plus-zeile">
            <input inputMode="numeric" placeholder="oder Nummer eintippen" value={code} onChange={(e) => setCode(e.target.value)} />
            <button disabled={laedt || code.replace(/\D/g, '').length < 8} onClick={() => barcodeSuchen(code)}>Suchen</button>
          </div>
          <p className="klein" style={{ marginBottom: 0 }}>Daten von Open Food Facts (frei, kostenlos).</p>
        </div>
      )}

      {/* Foto + Erkennung */}
      {vorschau && fotoBenutzt && (
        <div className="foto-mini">
          <img src={vorschau} alt="Dein Foto" />
          <span className="klein">Foto wird mit gespeichert</span>
          <button className="geist" onClick={() => setFotoBenutzt(false)}>Vorschläge</button>
          <button className="geist rund" aria-label="Foto entfernen" onClick={fotoWeg}><Icon name="x" size={18} /></button>
        </div>
      )}
      {vorschau && !fotoBenutzt && (
        <div className="karte">
          <div className="foto-kopf">
            <img src={vorschau} className="foto-klein" alt="Dein Foto" />
            <div style={{ flex: 1, minWidth: 0 }}>
              <b>Dein Foto</b>
              <div className="klein">
                {fotoStatus ?? (treffer
                  ? treffer.some((t) => t.sicher) ? 'Menge ist geschätzt – antippen zum Anpassen, + zum Übernehmen.' : 'Nicht ganz sicher – das könnte drauf sein:'
                  : 'Lass es erkennen oder beschreib unten, was drauf ist.')}
              </div>
            </div>
            <button className="geist rund" aria-label="Foto entfernen" onClick={fotoWeg}><Icon name="x" /></button>
          </div>
          {!treffer && !fotoStatus && modellDa && (
            <button className="sekundaer voll" onClick={() => erkenneFoto(foto!)}>
              <Icon name="funken" size={18} /> Foto erkennen
            </button>
          )}
          {!treffer && !fotoStatus && !modellDa && (dl.phase === 'aus' || dl.phase === 'fehler') && (
            <>
              {dl.phase === 'fehler' && <p className="fehler">Download hat nicht geklappt: {dl.text}</p>}
              <button className="sekundaer voll" onClick={() => modellHerunterladen().then(() => foto && erkenneFoto(foto)).catch(() => {})}>
                <Icon name="download" size={18} /> {altesModellDa() ? `Neue, bessere Foto-Erkennung laden (ca. ${DOWNLOAD_MB} MB, WLAN)` : `Foto-Erkennung laden (einmalig ca. ${DOWNLOAD_MB} MB, WLAN)`}
              </button>
            </>
          )}
          {!modellDa && (dl.phase === 'laedt' || dl.phase === 'startet' || dl.phase === 'test') && (
            <div className="download">
              <div className="download-zeile">
                <b>{dl.phase === 'laedt' ? 'Lädt Foto-Erkennung …' : dl.text ?? 'Starte …'}</b>
                <span className="zahl-tab">{dl.phase === 'laedt' && dl.gesamt ? `${Math.round((dl.geladen / dl.gesamt) * 100)} %` : ''}</span>
              </div>
              <div className="download-bahn"><div className={dl.phase === 'laedt' ? 'download-fuell' : 'download-fuell unbestimmt'}
                style={{ width: dl.phase === 'laedt' && dl.gesamt ? `${Math.min(100, (dl.geladen / dl.gesamt) * 100)}%` : '100%' }} /></div>
              {dl.phase === 'laedt' && <div className="klein zahl-tab">{fmt(dl.geladen / 1e6)} von {fmt(dl.gesamt / 1e6)} MB · App offen lassen</div>}
            </div>
          )}
          {treffer && (() => {
            const sicher = treffer.filter((t) => t.sicher)
            const weitere = treffer.filter((t) => !t.sicher)
            return (
              <>
                {sicher.length > 0 && (
                  <>
                    <div className="foto-abschnitt">Erkannt</div>
                    <div className="ergebnisse">
                      {sicher.map((t) => zeile(t.lm, 'Erkennung', `${Math.round(t.p * 100)} %`, t.gramm, t.stueck))}
                    </div>
                    {sicher.length > 1 && (
                      <button className="voll" style={{ marginTop: 8 }}
                        onClick={() => inKorb(sicher.map((t) => ({ k: komponenteAus(t.lm, t.gramm, false), quelle: 'Erkennung' as Quelle })))}>
                        <Icon name="plus" size={18} /> Alle {sicher.length} übernehmen · {fmt(sicher.reduce((a, t) => a + (t.lm.kcal * t.gramm) / 100, 0))} kcal
                      </button>
                    )}
                  </>
                )}
                {weitere.length > 0 && (
                  <>
                    <div className="foto-abschnitt">{sicher.length ? 'Vielleicht auch' : 'Das könnte drauf sein'}</div>
                    <div className="ergebnisse">
                      {weitere.map((t) => zeile(t.lm, 'Erkennung', `${t.beilage ? 'Beilage? ' : ''}${Math.round(t.p * 100)} %`, t.gramm, t.stueck))}
                    </div>
                  </>
                )}
              </>
            )
          })()}
        </div>
      )}

      {/* Suchen oder beschreiben */}
      <div className="suchfeld">
        <Icon name="stift" size={20} />
        <input
          type="search" enterKeyHint="search" autoComplete="off" aria-label="Suchen oder beschreiben"
          placeholder="Suchen oder beschreiben, z. B. „Döner groß, Cola 0,5“"
          value={eingabe}
          onChange={(e) => { setEingabe(e.target.value); setOnline(undefined) }}
        />
        {eingabe && <button className="geist rund" aria-label="Eingabe löschen" onClick={() => setEingabe('')}><Icon name="x" size={18} /></button>}
      </div>

      {fehler && <p className="fehler">{fehler}</p>}

      {!q ? (
        <div className="karte">
          <div className="segment" style={{ display: 'flex', marginBottom: 8 }}>
            {([['zuletzt', 'Zuletzt'], ['haeufig', 'Häufig'], ['meine', 'Meine']] as const).map(([r, t]) => (
              <button key={r} style={{ flex: 1 }} className={reiter === r ? 'aktiv' : ''} onClick={() => setReiter(r)}>{t}</button>
            ))}
          </div>
          {reiter !== 'meine' ? (
            liste.length ? (
              <div className="ergebnisse">
                {liste.map((f) => zeile(favoritAlsLebensmittel(f), 'Favorit', reiter === 'haeufig' ? `${f.anzahl}×` : undefined, f.menge))}
              </div>
            ) : (
              <div className="leer">Noch nichts gespeichert. Alles, was du einträgst, taucht hier auf – mit deinen Mengen.</div>
            )
          ) : (
            <>
              {eigeneLm.length ? (
                <div className="ergebnisse">{eigeneLm.map((lm) => zeile(lm, 'manuell'))}</div>
              ) : (
                <div className="leer">Hier landen deine Rezepte und Lebensmittel, die du selbst anlegst – z. B. Omas Lasagne oder dein Müsli.</div>
              )}
              <button className="sekundaer voll" onClick={() => setRezeptOffen(true)}><Icon name="stift" size={18} /> Rezept aus Zutaten anlegen</button>
              <button className="geist voll" onClick={() => setEigenesOffen('')}><Icon name="plus" size={18} /> Eigenes Lebensmittel (Packungswerte)</button>
            </>
          )}
        </div>
      ) : (
        <>
          {beschreibungZeigen && beschreibung && (
            <div className="karte">
              <div className="karte-kopf">
                <h2>Aus deiner Beschreibung</h2>
                <span className={`sicherheit-punkt s-${beschreibung.sicherheit}`}>
                  {beschreibung.sicherheit === 'hoch' ? 'genau' : beschreibung.sicherheit === 'mittel' ? 'typische Mengen' : 'unsicher'}
                </span>
              </div>
              <div className="erkannt">
                {beschreibung.komponenten.map((x, i) => (
                  <div key={i} className={x.enthalten ? 'erkannt-zeile enthalten' : 'erkannt-zeile'}>
                    <span>{x.name}</span>
                    <span className="klein">{x.enthalten ? 'enthalten' : `${fmt(x.menge)} ${x.einheit}${x.explizit ? '' : ' (typisch)'} · ${fmt(x.kcal)} kcal`}</span>
                  </div>
                ))}
                {beschreibung.unbekannt.length > 0 && (
                  <div className="erkannt-zeile unbekannt"><span>Nicht erkannt: {beschreibung.unbekannt.join(', ')}</span></div>
                )}
                <div className="erkannt-summe">
                  <span>≈ {fmt(beschreibung.summe.kcal)} kcal</span>
                  <span className="klein">E {Math.round(beschreibung.summe.eiweiss_g)} g · KH {Math.round(beschreibung.summe.kohlenhydrate_g)} g · F {Math.round(beschreibung.summe.fett_g)} g</span>
                </div>
              </div>
              <button className="voll" style={{ marginTop: 0 }} onClick={() => {
                inKorb(beschreibung.komponenten.map((k) => ({ k, quelle: 'Erkennung' as Quelle })))
                setEingabe('')
              }}><Icon name="plus" size={18} /> Alles hinzufügen</button>
            </div>
          )}

          <div className="karte">
            <div className="karte-kopf">
              <h2>{ergebnisse.length ? 'Lebensmittel' : 'Nichts gefunden'}</h2>
              {ergebnisse.length > 0 && <span className="klein">{fmt(ergebnisse.length)} Treffer</span>}
            </div>
            {ergebnisse.length > 0 && (
              <div className="ergebnisse">
                {ergebnisse.map((t) => zeile(t.lm, quelleVon(t.lm),
                  t.lm.id.startsWith('fav:') ? 'deins' : t.lm.id.startsWith('eigen:') ? 'eigenes' : undefined))}
              </div>
            )}
            {online?.q === q ? (
              <>
                <h3 style={{ marginTop: 14 }}>Open Food Facts</h3>
                {online.liste.length ? (
                  <div className="ergebnisse">{online.liste.map((lm) => zeile(lm, 'Barcode'))}</div>
                ) : <div className="leer">Online auch nichts gefunden.</div>}
              </>
            ) : (
              <button className="sekundaer voll" disabled={laedt || q.length < 3} onClick={onlineSuchen}>
                <Icon name="barcode" size={18} /> {laedt ? 'Suche …' : 'Markenprodukte online suchen'}
              </button>
            )}
            <button className="geist voll" onClick={() => setEigenesOffen(q)}>
              <Icon name="plus" size={18} /> „{q.length > 24 ? q.slice(0, 24) + '…' : q}“ selbst anlegen
            </button>
          </div>
        </>
      )}

      <details className="karte weitere">
        <summary><b>Weitere Wege</b> <span className="klein">Claude-App, KI, alles selbst</span></summary>
        <button className="sekundaer voll" disabled={laedt || (!foto && !q)} onClick={claudeStarten}>
          <Icon name="funken" size={18} /> Genauer mit Claude-App (Abo)
        </button>
        {einst?.proxy_url && (
          <button className="sekundaer voll" disabled={laedt || (!foto && !q)} onClick={apiSchaetzen}>
            {laedt ? 'Schätze …' : 'KI-Schätzung (API)'}
          </button>
        )}
        <button className="sekundaer voll" onClick={() => setEntwurf({
          foto, typ, zeitpunkt: zeitpunktFuer(typ), name: q || 'Mahlzeit', beschreibung: q,
          kcal: 0, eiweiss_g: 0, kohlenhydrate_g: 0, fett_g: 0, quelle: 'manuell', bestandteile: [],
        })}><Icon name="stift" size={18} /> Alle Werte selbst eintippen</button>
      </details>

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
          <button className="sekundaer voll" disabled={!antwort.trim()} onClick={() => claudeUebernehmen()}>Übernehmen</button>
        </div>
      )}

      {/* Mahlzeit-Korb */}
      {korb.length > 0 && createPortal(
        <div className="korb" role="region" aria-label="Deine Mahlzeit">
          <div className="korb-teile">
            {korb.map((t, i) => (
              <span key={i} className={t.k.enthalten ? 'korb-teil enthalten' : 'korb-teil'}>
                <button className="korb-name" onClick={() => {
                  if (t.k.einheit === '%') return
                  const lm: Lebensmittel = { id: t.k.lmId, name: t.k.name, syn: [], clip: '', portion: t.k.menge, getraenk: t.k.einheit === 'ml',
                    kcal: t.k.pro100.kcal, eiweiss: t.k.pro100.eiweiss, kh: t.k.pro100.kh, fett: t.k.pro100.fett }
                  setAuswahl({ lm, quelle: t.quelle, index: i })
                }}>
                  {ohneKlammer(t.k.name)} <span className="klein">{t.k.enthalten ? 'inkl.' : t.k.einheit === '%' ? `${fmt(t.k.kcal)} kcal` : `${fmt(t.k.menge)} ${t.k.einheit}`}</span>
                </button>
                <button className="korb-weg" aria-label={`${t.k.name} entfernen`} onClick={() => setKorb(korb.filter((_, j) => j !== i))}><Icon name="x" size={14} /></button>
              </span>
            ))}
          </div>
          <button className="gross" onClick={weiter}>Weiter · {fmt(korbSumme.kcal)} kcal</button>
        </div>,
        document.body,
      )}

      {auswahl && (
        <MengenBlatt
          key={auswahl.lm.id + (auswahl.index ?? '')}
          lm={auswahl.lm}
          start={auswahl.index !== undefined ? korb[auswahl.index]?.k.menge : auswahl.g}
          ersetzen={auswahl.index !== undefined}
          zu={() => setAuswahl(undefined)}
          hinzu={(k) => {
            if (auswahl.index !== undefined) {
              const i = auswahl.index
              setKorb((alt) => alt.map((t, j) => (j === i ? { ...t, k } : t)))
            } else inKorb([{ k, quelle: auswahl.quelle }])
            setAuswahl(undefined)
          }}
        />
      )}
      {eigenesOffen !== undefined && (
        <EigenesBlatt
          name={eigenesOffen}
          zu={() => setEigenesOffen(undefined)}
          gespeichert={(lm) => { setEigenesOffen(undefined); setAuswahl({ lm, quelle: 'manuell' }) }}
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
