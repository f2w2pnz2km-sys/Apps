import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  db, datumKey, eintraegeKopieren, eintragLoeschen, favoritAlsLebensmittel, favoritMerken, ladeEinstellungen, MAHLZEIT_TYPEN,
  type Eintrag, type MahlzeitTyp, type Quelle, type Sicherheit,
} from '../db'
import { baueIndex, mitMenge, summieren, textErkennen, type Komponente } from '../erkennung/text'
import { entwurfLoeschen } from '../claudeApp'
import FotoBild, { useBlobUrl } from './FotoBild'
import Icon from '../ui/Icon'
import { toast } from '../ui/toast'
import { mikroSkalieren, NAEHRSTOFFE, type Mikro } from '../mikro'
import { eintragMikro } from '../mikroTag'
import MikroListe from '../ui/MikroListe'
import { mikroZahl } from '../ui/format'
import { zahlLesen } from '../ui/ZahlFeld'

export interface Entwurf {
  foto?: Blob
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
  /** Mikronährstoffe absolut (nur ohne Bestandteile, z. B. von Claude) */
  mikro?: Mikro
}

const FAKTOREN = [0.5, 1, 1.5, 2]
const r1 = (n: number) => Math.round(n * 10) / 10
const QUELLE_TEXT: Record<Quelle, string> = {
  Erkennung: 'Automatisch erkannt', Claude: 'Geschätzt von Claude', KI: 'KI-Schätzung',
  Favorit: 'Aus deinen Lebensmitteln', Barcode: 'Barcode (Open Food Facts)', manuell: 'Manuell',
}

function zuLokalInput(ms: number) {
  const d = new Date(ms)
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().slice(0, 16)
}

function mengenSumme(k: Komponente[]) {
  const aktiv = k.filter((x) => !x.enthalten && x.menge > 0)
  const g = aktiv.filter((x) => x.einheit === 'g').reduce((a, x) => a + x.menge, 0)
  const ml = aktiv.filter((x) => x.einheit === 'ml').reduce((a, x) => a + x.menge, 0)
  return { gramm: g || undefined, ml: ml || undefined }
}

type Props =
  | { entwurf: Entwurf; eintragId?: undefined; fertig: () => void; zurueck: () => void }
  | { eintragId: number; entwurf?: undefined; fertig: () => void; zurueck?: undefined }

export default function Pruefen(props: Props) {
  const neu = !!props.entwurf
  const [e, setE] = useState<Entwurf | undefined>(props.entwurf)
  const [original, setOriginal] = useState<Eintrag>()
  const [zeit, setZeit] = useState(zuLokalInput(props.entwurf?.zeitpunkt ?? Date.now()))
  const [faktor, setFaktor] = useState(1)
  const [geaendert, setGeaendert] = useState(false)
  const [plus, setPlus] = useState('')
  const vorschau = useBlobUrl(props.entwurf?.foto)
  const favs = useLiveQuery(() => db.favoriten.toArray(), []) ?? []
  const index = useMemo(() => baueIndex(favs.map(favoritAlsLebensmittel)), [favs])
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

  if (!e) return null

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

  async function speichern() {
    const zp = new Date(zeit).getTime() || Date.now()
    const daten = {
      zeitpunkt: zp,
      datum: datumKey(zp),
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
    let korrigiert: boolean
    if (original?.id !== undefined) {
      korrigiert = original.korrigiert || geaendert
      await db.eintraege.update(original.id, { ...daten, korrigiert })
    } else {
      korrigiert = e!.quelle !== 'manuell' && geaendert
      await db.transaction('rw', db.eintraege, db.fotos, async () => {
        const fotoId = e!.foto ? await db.fotos.add({ blob: e!.foto }) : undefined
        await db.eintraege.add({ ...daten, fotoId, korrigiert })
      })
      entwurfLoeschen()
    }
    // Merken: beim nächsten Mal reicht der Name (mit deinen Werten)
    await favoritMerken({ ...daten, korrigiert })
    props.fertig()
  }

  async function loeschen() {
    if (original?.id === undefined) return
    if (!confirm('Eintrag löschen?')) return
    await eintragLoeschen(original.id)
    props.fertig()
  }

  const komp = e.komponenten ?? []
  const mikro = eintragMikro({ name: e.name, kcal: e.kcal, komponenten: e.komponenten, mikro: e.mikro })
  const mikroSelbst = !komp.length
  const mikroSetzen = (k: keyof Mikro, text: string) => {
    const n = zahlLesen(text)
    const neu: Mikro = { ...e.mikro }
    if (text.trim() === '' || !Number.isFinite(n) || n < 0) delete neu[k]
    else neu[k] = n
    setze('mikro', neu)
  }

  return (
    <section>
      <header className="tag-kopf">
        <button className="pfeil" aria-label="Zurück" onClick={() => (props.zurueck ? props.zurueck() : props.fertig())}><Icon name="links" /></button>
        <h1>{neu ? 'Prüfen' : 'Bearbeiten'}</h1>
        <span className="pfeil" />
      </header>

      <div className="karte">
        {neu ? (
          vorschau && <img src={vorschau} className="foto-gross" alt="" />
        ) : (
          original?.fotoId && <FotoBild fotoId={original.fotoId} className="foto-gross" />
        )}

        <div className={`sicherheit s-${e.ki_sicherheit ?? 'keine'}`}>
          {QUELLE_TEXT[e.quelle]}
          {e.ki_sicherheit && <> · Sicherheit {e.ki_sicherheit}</>}
          {e.portion && <> · {e.portion}</>}
        </div>
        <div className="erkannt-summe" style={{ paddingTop: 0 }}>
          <span>{Math.round(e.kcal).toLocaleString('de-DE')} kcal</span>
          <span className="klein">E {Math.round(e.eiweiss_g)} g · KH {Math.round(e.kohlenhydrate_g)} g · F {Math.round(e.fett_g)} g</span>
        </div>
        {e.rueckfrage && <p className="rueckfrage">{e.rueckfrage}</p>}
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
            Bestandteile
            <div className="komponenten">
              {komp.map((k, i) => (
                <div key={i} className={k.enthalten ? 'komp enthalten' : 'komp'}>
                  <div className="komp-name">
                    {k.menge < 0 ? '− ' : ''}{k.name}
                    <div className="klein">{k.enthalten ? 'schon enthalten' : `${k.kcal} kcal`}</div>
                  </div>
                  {k.enthalten ? <span /> : (
                    <label className="komp-menge">
                      <input
                        type="number" inputMode="numeric" value={k.menge}
                        onChange={(ev) => setzeKomponenten(komp.map((x, j) => (j === i ? mitMenge(x, Number(ev.target.value) || 0) : x)))}
                      />
                      <span>{k.einheit}</span>
                    </label>
                  )}
                  <button className="komp-weg" aria-label="Entfernen" onClick={() => setzeKomponenten(komp.filter((_, j) => j !== i))}><Icon name="x" size={18} /></button>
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

        <div className="raster">
          {zahl('kcal', 'kcal')}
          {zahl('eiweiss_g', 'Eiweiß g')}
          {zahl('kohlenhydrate_g', 'KH g')}
          {zahl('fett_g', 'Fett g')}
          {e.typ === 'Getränk' ? zahl('ml', 'Menge ml') : zahl('gramm', 'Menge g')}
        </div>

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
          {!mikroSelbst && <p className="klein">Aus der Datenbank, berechnet aus den Bestandteilen (Richtwerte).</p>}
        </details>

        <div className="chips">
          {MAHLZEIT_TYPEN.map((t) => (
            <button key={t} className={t === e.typ ? 'chip aktiv' : 'chip'} onClick={() => setze('typ', t)}>{t}</button>
          ))}
        </div>

        <label className="feld">
          Zeitpunkt
          <input type="datetime-local" value={zeit} onChange={(ev) => setZeit(ev.target.value)} />
        </label>
      </div>

      <div className="aktionen">
        <button className="gross" onClick={speichern}>Speichern</button>
        {!neu && original && (
          <button className="sekundaer" onClick={async () => {
            await eintraegeKopieren([original], datumKey())
            toast(`„${original.name}“ heute nochmal eingetragen`)
            props.fertig()
          }}><Icon name="plus" size={18} /> Heute nochmal essen</button>
        )}
        {!neu && <button className="gefahr" onClick={loeschen}><Icon name="muell" size={18} /> Löschen</button>}
      </div>
    </section>
  )
}
