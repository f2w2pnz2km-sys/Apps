import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  db, datumKey, eintragLoeschen, favoritAlsLebensmittel, favoritMerken, fotoIdsVon, ladeEinstellungen, MAHLZEIT_TYPEN,
  type Eintrag, type MahlzeitTyp, type Quelle, type Sicherheit,
} from '../db'
import { baueIndex, mitMenge, summieren, textErkennen, type Komponente } from '../erkennung/text'
import { claudeOeffnen, kopieren, vorlageNochmal } from '../claudeApp'
import { entwurfLoeschen } from '../entwurf'
import { eintragNeu, mengenSumme } from '../speichern'
import { eintraegeAufTag } from '../vorlagen'
import { verkleinern } from '../bild'
import FotoBild from './FotoBild'
import { useBlobUrl } from '../ui/blobUrl'
import Icon from '../ui/Icon'
import { fehlerText, toast, toastRueckgaengig } from '../ui/toast'
import { frage } from '../ui/dialoge'
import Blatt from '../ui/Blatt'
import { mikroSkalieren, NAEHRSTOFFE, type Mikro } from '../mikro'
import { eintragMikro } from '../mikroTag'
import MikroListe from '../ui/MikroListe'
import { fmt, mikroZahl } from '../ui/format'
import ZahlFeld from '../ui/ZahlFeld'
import { zahlLesen } from '../ui/zahl'

export interface Entwurf {
  fotos?: Blob[]
  typ: MahlzeitTyp
  name: string
  beschreibung: string
  portion?: string
  gramm?: number
  ml?: number
  kcal: number
  eiweiss_g: number
  kohlenhydrate_g: number
  fett_g: number
  quelle: Quelle
  ki_sicherheit?: Sicherheit
  bestandteile: string[]
  komponenten?: Komponente[]
  rueckfrage?: string
  ki_roh?: string
  zeitpunkt?: number
  /** Mikronährstoffe absolut (nur ohne Bestandteile, z. B. altes Claude-Format) */
  mikro?: Mikro
  /** von Claude gelesener Codeblock (für „Nochmal fragen“) */
  claudeJson?: string
}

const FAKTOREN = [0.5, 1, 1.5, 2]
const r1 = (n: number) => Math.round(n * 10) / 10
const QUELLE_TEXT: Record<Quelle, string> = {
  Erkennung: 'Automatisch erkannt', Claude: 'Geschätzt von Claude', KI: 'KI-Schätzung (eigene API)',
  Favorit: 'Aus deinen Lebensmitteln', Barcode: 'Barcode (Open Food Facts)', manuell: 'Manuell',
}
const SICHERHEIT_TEXT: Record<Sicherheit, string> = { hoch: 'sicher', mittel: 'wahrscheinlich', niedrig: 'unsicher' }

function zuLokalInput(ms: number) {
  const d = new Date(ms)
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().slice(0, 16)
}

function Daumen({ blob, weg }: { blob: Blob; weg: () => void }) {
  const url = useBlobUrl(blob)
  return (
    <span className="foto-daumen">
      <span className="foto-daumen-bild">{url && <img src={url} alt="" />}</span>
      <button className="foto-daumen-weg" aria-label="Foto entfernen" onClick={weg}><Icon name="x" size={14} /></button>
    </span>
  )
}

/** Werte eines Bestandteils selbst ändern (für genau diese Menge) */
function KompBlatt({ k, zu, fertig }: { k: Komponente; zu: () => void; fertig: (k: Komponente) => void }) {
  const [name, setName] = useState(k.name)
  const [menge, setMenge] = useState(k.menge)
  const [kcal, setKcal] = useState(k.kcal)
  const [e, setE] = useState(k.eiweiss_g)
  const [kh, setKh] = useState(k.kohlenhydrate_g)
  const [f, setF] = useState(k.fett_g)
  const einheit = k.einheit === '%' ? '%' : k.einheit
  return (
    <Blatt titel="Bestandteil ändern" zu={zu}>
      <label className="feld">Name<input value={name} onChange={(ev) => setName(ev.target.value)} /></label>
      <div className="naehr-gitter">
        <label className="feld">Menge ({einheit})<ZahlFeld wert={menge} stellen={0} setWert={setMenge} /></label>
        <label className="feld">kcal<ZahlFeld wert={kcal} stellen={0} setWert={setKcal} /></label>
        <label className="feld">Eiweiß g<ZahlFeld wert={e} setWert={setE} /></label>
        <label className="feld">KH g<ZahlFeld wert={kh} setWert={setKh} /></label>
        <label className="feld">Fett g<ZahlFeld wert={f} setWert={setF} /></label>
      </div>
      <p className="klein">Werte gelten für die angegebene Menge.</p>
      <button className="gross" disabled={menge <= 0} onClick={() => {
        const faktor = 100 / (menge || 100)
        fertig({
          ...k, name: name.trim() || k.name, menge: Math.round(menge), kcal: Math.round(kcal), eiweiss_g: r1(e), kohlenhydrate_g: r1(kh), fett_g: r1(f),
          explizit: true,
          pro100: { kcal: kcal * faktor, eiweiss: e * faktor, kh: kh * faktor, fett: f * faktor },
          mikro100: k.menge > 0 && menge !== k.menge ? k.mikro100 : k.mikro100,
        })
      }}>Übernehmen</button>
    </Blatt>
  )
}

type Props =
  | { entwurf: Entwurf; eintragId?: undefined; fertig: () => void; zurueck: () => void; nochmalGefragt?: () => void; fotosGeaendert?: (f: Blob[]) => void }
  | { eintragId: number; entwurf?: undefined; fertig: () => void; zurueck?: undefined; nochmalGefragt?: undefined; fotosGeaendert?: undefined }

export default function Pruefen(props: Props) {
  const neu = !!props.entwurf
  const [e, setE] = useState<Entwurf | undefined>(props.entwurf)
  const [original, setOriginal] = useState<Eintrag>()
  const [zeit, setZeit] = useState(() => zuLokalInput(props.entwurf?.zeitpunkt ?? Date.now()))
  const [faktor, setFaktor] = useState(1)
  const [geaendert, setGeaendert] = useState(false)
  const [plus, setPlus] = useState('')
  const [antwort, setAntwort] = useState('')
  const [neueFotos, setNeueFotos] = useState<Blob[]>([])
  const [fotosWeg, setFotosWeg] = useState<number[]>([])
  const [kompOffen, setKompOffen] = useState<number>()
  const [fehler, setFehler] = useState<string>()
  const favs = useLiveQuery(() => db.favoriten.toArray(), [])
  const index = useMemo(() => baueIndex((favs ?? []).map(favoritAlsLebensmittel)), [favs])
  const plusErgebnis = useMemo(() => (plus.trim() ? textErkennen(plus, index) : undefined), [plus, index])
  const einst = useLiveQuery(ladeEinstellungen)

  useEffect(() => {
    if (props.eintragId === undefined) return
    db.eintraege.get(props.eintragId).then((x) => {
      if (!x) return props.fertig()
      setOriginal(x)
      setZeit(zuLokalInput(x.zeitpunkt))
      setE({
        typ: x.typ, name: x.name, beschreibung: x.beschreibung, gramm: x.gramm, ml: x.ml,
        kcal: x.kcal, eiweiss_g: x.eiweiss_g, kohlenhydrate_g: x.kohlenhydrate_g, fett_g: x.fett_g,
        quelle: x.quelle, ki_sicherheit: x.ki_sicherheit, bestandteile: [], ki_roh: x.ki_roh,
        komponenten: x.komponenten, mikro: x.mikro,
      })
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.eintragId])

  if (!e) return <section><div className="platzhalter" style={{ height: 360 }} /></section>

  const fotos = [...(e.fotos ?? []), ...neueFotos]
  const alteFotoIds = original ? fotoIdsVon(original).filter((id) => !fotosWeg.includes(id)) : []

  const setze = <K extends keyof Entwurf>(k: K, v: Entwurf[K]) => {
    setE({ ...e, [k]: v })
    setGeaendert(true)
  }

  // Bestandteile ändern → Summen neu rechnen
  const setzeKomponenten = (k: Komponente[]) => {
    const s = summieren(k.filter((x) => !x.enthalten))
    setE({ ...e, komponenten: k, ...s, ...mengenSumme(k) })
    setGeaendert(true)
  }

  const zahl = (k: 'kcal' | 'eiweiss_g' | 'kohlenhydrate_g' | 'fett_g' | 'gramm' | 'ml', label: string) => (
    <label className="feld zahl">
      {label}
      <input
        type="number" inputMode="decimal" min={0}
        value={e[k] ?? ''}
        onChange={(ev) => setze(k, ev.target.value === '' ? (k === 'gramm' || k === 'ml' ? undefined : 0) : Number(ev.target.value))}
      />
    </label>
  )

  function skalieren(neuF: number) {
    const f = neuF / faktor
    if (e!.komponenten?.length) {
      setzeKomponenten(e!.komponenten.map((k) => (k.enthalten ? k : mitMenge(k, k.menge * f))))
    } else {
      setE({
        ...e!,
        kcal: Math.round(e!.kcal * f),
        eiweiss_g: r1(e!.eiweiss_g * f),
        kohlenhydrate_g: r1(e!.kohlenhydrate_g * f),
        fett_g: r1(e!.fett_g * f),
        gramm: e!.gramm ? Math.round(e!.gramm * f) : e!.gramm,
        ml: e!.ml ? Math.round(e!.ml * f) : e!.ml,
        mikro: mikroSkalieren(e!.mikro, f),
      })
      setGeaendert(true)
    }
    setFaktor(neuF)
  }

  function hinzufuegen() {
    if (!plusErgebnis?.komponenten.length) return
    setzeKomponenten([...(e!.komponenten ?? []), ...plusErgebnis.komponenten])
    setPlus('')
  }

  async function fotoHinzu(f?: File) {
    if (!f) return
    try {
      const klein = await verkleinern(f)
      if (neu) {
        const alle = [...(e!.fotos ?? []), klein].slice(0, 4)
        setE({ ...e!, fotos: alle })
        props.fotosGeaendert?.(alle)
      } else setNeueFotos((n) => [...n, klein].slice(0, 4 - alteFotoIds.length))
    } catch (err) {
      setFehler(fehlerText(err))
    }
  }

  async function speichern() {
    setFehler(undefined)
    const zp = new Date(zeit).getTime() || Date.now()
    const daten = {
      zeitpunkt: zp,
      typ: e!.typ,
      name: e!.name.trim() || 'Eintrag',
      beschreibung: e!.beschreibung,
      gramm: e!.gramm,
      ml: e!.ml,
      kcal: e!.kcal,
      eiweiss_g: e!.eiweiss_g,
      kohlenhydrate_g: e!.kohlenhydrate_g,
      fett_g: e!.fett_g,
      quelle: e!.quelle,
      ki_sicherheit: e!.ki_sicherheit,
      ki_roh: e!.ki_roh,
      komponenten: e!.komponenten,
      mikro: e!.komponenten?.length ? undefined : e!.mikro,
    }
    try {
      if (original?.id !== undefined) {
        const korrigiert = original.korrigiert || geaendert
        const ids = [...alteFotoIds]
        await db.transaction('rw', db.eintraege, db.fotos, async () => {
          if (fotosWeg.length) await db.fotos.bulkDelete(fotosWeg)
          for (const blob of neueFotos) ids.push((await db.fotos.add({ blob })) as number)
          await db.eintraege.update(original.id!, { ...daten, datum: datumKey(zp), korrigiert, fotoId: ids[0], fotoIds: ids.length ? ids : undefined })
        })
        await favoritMerken({ ...daten, datum: datumKey(zp), korrigiert }, { zaehlen: false })
      } else {
        await eintragNeu({ ...daten, fotos: e!.fotos, korrigiert: e!.quelle !== 'manuell' && geaendert })
        await entwurfLoeschen()
      }
      toast(neu ? `${daten.name} gespeichert` : 'Änderung gespeichert')
      props.fertig()
    } catch (err) {
      setFehler(fehlerText(err))
    }
  }

  async function loeschen() {
    if (original?.id === undefined) return
    if (!(await frage({ titel: 'Eintrag löschen?', text: `„${original.name}“ wird gelöscht. Du kannst es direkt danach rückgängig machen.`, ok: 'Löschen', gefahr: true }))) return
    const zurueck = await eintragLoeschen(original.id)
    toastRueckgaengig(`„${original.name}“ gelöscht`, zurueck)
    props.fertig()
  }

  async function nochmalFragen() {
    const text = vorlageNochmal({ hinweise: einst?.claude_hinweise, bisher: e!.claudeJson ?? e!.ki_roh ?? '', antwort })
    const kopie = kopieren(text)
    claudeOeffnen()
    if (!(await kopie)) setFehler('Kopieren hat nicht geklappt. Bitte in Claude deine Antwort direkt schreiben.')
    props.nochmalGefragt?.()
  }

  const komp = e.komponenten ?? []
  const mikro = eintragMikro({ name: e.name, kcal: e.kcal, komponenten: e.komponenten, mikro: e.mikro })
  const mikroSelbst = !komp.length
  const mikroSetzen = (k: keyof Mikro, text: string) => {
    const n = zahlLesen(text)
    const neuM: Mikro = { ...e.mikro }
    if (text.trim() === '' || !Number.isFinite(n) || n < 0) delete neuM[k]
    else neuM[k] = n
    setze('mikro', neuM)
  }

  return (
    <section>
      <header className="tag-kopf">
        <button className="pfeil" aria-label="Zurück" onClick={() => (props.zurueck ? props.zurueck() : props.fertig())}><Icon name="links" /></button>
        <h1>{neu ? 'Prüfen' : 'Bearbeiten'}</h1>
        <span className="pfeil" />
      </header>

      <div className="karte">
        {(fotos.length > 0 || alteFotoIds.length > 0) && (
          <div className="pruefen-fotos" data-kein-wischen>
            {alteFotoIds.map((id) => (
              <span key={id} className="alt-foto">
                <FotoBild fotoId={id} className={alteFotoIds.length + fotos.length === 1 ? 'foto-gross' : 'foto-mittel'} />
                <button className="foto-daumen-weg" aria-label="Foto entfernen" onClick={() => {
                  setFotosWeg((w) => [...w, id])
                  toastRueckgaengig('Foto wird beim Speichern entfernt', () => setFotosWeg((w) => w.filter((x) => x !== id)))
                }}><Icon name="x" size={14} /></button>
              </span>
            ))}
            {fotos.length === 1 && !alteFotoIds.length
              ? <FotoGross blob={fotos[0]} />
              : fotos.map((b, i) => <Daumen key={i} blob={b} weg={() => {
                if (neu) { const alle = (e.fotos ?? []).filter((_, j) => j !== i); setE({ ...e, fotos: alle }); props.fotosGeaendert?.(alle) }
                else setNeueFotos(neueFotos.filter((x) => x !== b))
              }} />)}
          </div>
        )}
        {alteFotoIds.length + fotos.length < 4 && (
          <label className="btn geist voll foto-hinzu">
            <Icon name="kamera" size={18} /> Foto hinzufügen{e.quelle === 'Claude' ? ' (Bilder aus Claude kennt die App nicht)' : ''}
            <input type="file" accept="image/*" hidden onChange={(ev) => { void fotoHinzu(ev.target.files?.[0]); ev.target.value = '' }} />
          </label>
        )}

        <div className={`sicherheit s-${e.ki_sicherheit ?? 'keine'}`}>
          {QUELLE_TEXT[e.quelle]}
          {e.ki_sicherheit && <> · {SICHERHEIT_TEXT[e.ki_sicherheit]}</>}
          {e.portion && <> · {e.portion}</>}
        </div>
        <div className="erkannt-summe" style={{ paddingTop: 0 }}>
          <span>{fmt(e.kcal)} kcal</span>
          <span className="klein">E {Math.round(e.eiweiss_g)} g · KH {Math.round(e.kohlenhydrate_g)} g · F {Math.round(e.fett_g)} g</span>
        </div>
        {e.rueckfrage && (
          <div className="rueckfrage-karte">
            <p className="rueckfrage"><b>Claude fragt:</b> {e.rueckfrage}</p>
            {neu && (
              <div className="plus-zeile">
                <input placeholder="Deine Antwort" aria-label="Antwort auf Claudes Rückfrage" value={antwort} onChange={(ev) => setAntwort(ev.target.value)} />
                <button disabled={!antwort.trim()} onClick={nochmalFragen}>Nochmal fragen</button>
              </div>
            )}
            <p className="klein">Du kannst auch einfach so speichern und die Werte unten anpassen.</p>
          </div>
        )}
        {e.bestandteile.length > 0 && !komp.length && (
          <div className="chips">
            {e.bestandteile.map((b) => <span key={b} className="chip statisch">{b}</span>)}
          </div>
        )}

        <label className="feld">
          Name
          <input value={e.name} onChange={(ev) => setze('name', ev.target.value)} />
        </label>

        {komp.length > 0 && (
          <div className="feld">
            Bestandteile <span className="klein">– antippen zum Ändern</span>
            <div className="komponenten">
              {komp.map((k, i) => (
                <div key={i} className={k.enthalten ? 'komp enthalten' : 'komp'}>
                  <button className="komp-name komp-knopf" onClick={() => !k.enthalten && setKompOffen(i)}>
                    {k.menge < 0 ? '− ' : ''}{k.name}
                    <span className="klein">{k.enthalten ? 'schon enthalten' : `${fmt(k.kcal)} kcal · E ${fmt(k.eiweiss_g)} · KH ${fmt(k.kohlenhydrate_g)} · F ${fmt(k.fett_g)}`}</span>
                  </button>
                  {k.enthalten ? <span /> : (
                    <label className="komp-menge">
                      <input
                        type="number" inputMode="numeric" value={k.menge} aria-label={`Menge ${k.name}`}
                        onChange={(ev) => setzeKomponenten(komp.map((x, j) => (j === i ? mitMenge(x, Number(ev.target.value) || 0) : x)))}
                      />
                      <span>{k.einheit}</span>
                    </label>
                  )}
                  <button className="komp-weg" aria-label={`${k.name} entfernen`} onClick={() => {
                    const alt = komp
                    setzeKomponenten(komp.filter((_, j) => j !== i))
                    toastRueckgaengig(`${k.name} entfernt`, () => setzeKomponenten(alt))
                  }}><Icon name="x" size={18} /></button>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="feld">
          Etwas ergänzen
          <div className="plus-zeile">
            <input placeholder="z. B. 2 EL Mayo, Cola 0,5 l" value={plus} onChange={(ev) => setPlus(ev.target.value)}
              onKeyDown={(ev) => ev.key === 'Enter' && hinzufuegen()} />
            <button aria-label="Ergänzen" disabled={!plusErgebnis?.komponenten.length} onClick={hinzufuegen}><Icon name="plus" size={20} /></button>
          </div>
          {plusErgebnis && (
            <div className="klein">
              {plusErgebnis.komponenten.map((k) => `${k.name} ${k.menge} ${k.einheit}`).join(', ') || 'Nichts erkannt'}
              {plusErgebnis.unbekannt.length > 0 && <> · unbekannt: {plusErgebnis.unbekannt.join(', ')}</>}
            </div>
          )}
        </div>

        <div className="feld">
          Portion
          <div className="chips">
            {FAKTOREN.map((f) => (
              <button key={f} className={f === faktor ? 'chip aktiv' : 'chip'} onClick={() => skalieren(f)}>
                {String(f).replace('.', ',')}×
              </button>
            ))}
          </div>
        </div>

        {!komp.length && (
          <div className="raster">
            {zahl('kcal', 'kcal')}
            {zahl('eiweiss_g', 'Eiweiß g')}
            {zahl('kohlenhydrate_g', 'KH g')}
            {zahl('fett_g', 'Fett g')}
            {e.typ === 'Getränk' ? zahl('ml', 'Menge ml') : zahl('gramm', 'Menge g')}
          </div>
        )}

        <details className="mikro-details">
          <summary>Vitamine & Mineralstoffe{mikro ? '' : ' (keine Werte)'}</summary>
          {mikro && <MikroListe mikro={mikro} geschlecht={einst?.geschlecht ?? ''} anteil />}
          {mikroSelbst && (
            <>
              <p className="klein">
                {e.quelle === 'Claude' || e.quelle === 'KI'
                  ? 'Von Claude geschätzt. Du kannst die Werte hier korrigieren oder ergänzen (für die ganze Portion).'
                  : 'Werte für die ganze Portion eintragen, z. B. von der Packung oder von Claude. Leer = unbekannt.'}
              </p>
              <div className="raster">
                {NAEHRSTOFFE.map((n) => (
                  <label key={n.key} className="feld zahl">
                    {n.name} {n.einheit}
                    <input type="text" inputMode="decimal" placeholder="–"
                      defaultValue={e.mikro?.[n.key] !== undefined ? mikroZahl(e.mikro[n.key]!).replace(/\./g, '') : ''}
                      key={`${n.key}:${faktor}`}
                      onChange={(ev) => mikroSetzen(n.key, ev.target.value)} />
                  </label>
                ))}
              </div>
            </>
          )}
          {!mikroSelbst && <p className="klein">Berechnet aus den Bestandteilen (Richtwerte bzw. Claudes Schätzung).</p>}
        </details>

        <div className="feld" style={{ marginTop: 12 }}>
          Mahlzeit
          <div className="chips" role="radiogroup" aria-label="Mahlzeit">
            {MAHLZEIT_TYPEN.map((t) => (
              <button key={t} role="radio" aria-checked={t === e.typ} className={t === e.typ ? 'chip aktiv' : 'chip'} onClick={() => setze('typ', t)}>{t}</button>
            ))}
          </div>
        </div>

        <label className="feld">
          Zeitpunkt
          <input type="datetime-local" value={zeit} onChange={(ev) => setZeit(ev.target.value)} />
        </label>
      </div>

      {fehler && <p className="fehler" role="alert">{fehler}</p>}
      <div className="aktionen">
        <button className="gross" onClick={speichern}>Speichern</button>
        {!neu && original && (
          <button className="sekundaer" onClick={async () => {
            const ids = await eintraegeAufTag([original], datumKey())
            toastRueckgaengig(`„${original.name}“ heute nochmal eingetragen`, async () => { await db.eintraege.bulkDelete(ids) })
            props.fertig()
          }}><Icon name="plus" size={18} /> Heute nochmal essen</button>
        )}
        {!neu && <button className="gefahr" onClick={loeschen}><Icon name="muell" size={18} /> Löschen</button>}
      </div>

      {kompOffen !== undefined && komp[kompOffen] && (
        <KompBlatt k={komp[kompOffen]} zu={() => setKompOffen(undefined)}
          fertig={(k) => { setzeKomponenten(komp.map((x, j) => (j === kompOffen ? k : x))); setKompOffen(undefined) }} />
      )}
    </section>
  )
}

function FotoGross({ blob }: { blob: Blob }) {
  const url = useBlobUrl(blob)
  return url ? <img src={url} className="foto-gross" alt="Foto zur Mahlzeit" /> : null
}
