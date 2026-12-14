import { useEffect, useState } from 'react'
import { db, datumKey, eintragLoeschen, MAHLZEIT_TYPEN, type Eintrag, type MahlzeitTyp, type Quelle, type Sicherheit } from '../db'
import FotoBild, { useBlobUrl } from './FotoBild'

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
  rueckfrage?: string
  ki_roh?: string
}

const FAKTOREN = [0.5, 1, 1.5, 2]
const r1 = (n: number) => Math.round(n * 10) / 10

function zuLokalInput(ms: number) {
  const d = new Date(ms)
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().slice(0, 16)
}

type Props =
  | { entwurf: Entwurf; eintragId?: undefined; fertig: () => void; zurueck: () => void }
  | { eintragId: number; entwurf?: undefined; fertig: () => void; zurueck?: undefined }

export default function Pruefen(props: Props) {
  const neu = !!props.entwurf
  const [e, setE] = useState<Entwurf | undefined>(props.entwurf)
  const [original, setOriginal] = useState<Eintrag>()
  const [zeit, setZeit] = useState(zuLokalInput(Date.now()))
  const [faktor, setFaktor] = useState(1)
  const [geaendert, setGeaendert] = useState(false)
  const vorschau = useBlobUrl(props.entwurf?.foto)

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
      })
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.eintragId])

  if (!e) return null

  const setze = <K extends keyof Entwurf>(k: K, v: Entwurf[K]) => {
    setE({ ...e, [k]: v })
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
    setE({
      ...e!,
      kcal: Math.round(e!.kcal * f),
      eiweiss_g: r1(e!.eiweiss_g * f),
      kohlenhydrate_g: r1(e!.kohlenhydrate_g * f),
      fett_g: r1(e!.fett_g * f),
      gramm: e!.gramm ? Math.round(e!.gramm * f) : e!.gramm,
      ml: e!.ml ? Math.round(e!.ml * f) : e!.ml,
    })
    setFaktor(neuF)
    if (neuF !== 1) setGeaendert(true)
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
    }
    if (original?.id !== undefined) {
      await db.eintraege.update(original.id, { ...daten, korrigiert: original.korrigiert || (e!.quelle === 'KI' && geaendert) })
    } else {
      await db.transaction('rw', db.eintraege, db.fotos, async () => {
        const fotoId = e!.foto ? await db.fotos.add({ blob: e!.foto }) : undefined
        await db.eintraege.add({ ...daten, fotoId, korrigiert: e!.quelle === 'KI' && geaendert })
      })
    }
    props.fertig()
  }

  async function loeschen() {
    if (original?.id === undefined) return
    if (!confirm('Eintrag löschen?')) return
    await eintragLoeschen(original.id)
    props.fertig()
  }

  return (
    <section>
      <header className="tag-kopf">
        <button className="pfeil" onClick={() => (props.zurueck ? props.zurueck() : props.fertig())}>‹</button>
        <h1>{neu ? 'Prüfen' : 'Bearbeiten'}</h1>
        <span className="pfeil" />
      </header>

      <div className="karte">
        {neu ? (
          vorschau && <img src={vorschau} className="foto-gross" alt="" />
        ) : (
          original?.fotoId && <FotoBild fotoId={original.fotoId} className="foto-gross" />
        )}

        {e.quelle === 'KI' && (
          <div className={`sicherheit s-${e.ki_sicherheit}`}>
            KI-Schätzung · Sicherheit {e.ki_sicherheit ?? '?'}
            {e.portion && <> · {e.portion}</>}
          </div>
        )}
        {e.rueckfrage && <p className="rueckfrage">❓ {e.rueckfrage}</p>}
        {e.bestandteile.length > 0 && (
          <div className="chips">
            {e.bestandteile.map((b) => <span key={b} className="chip statisch">{b}</span>)}
          </div>
        )}

        <label className="feld">
          Name
          <input value={e.name} onChange={(ev) => setze('name', ev.target.value)} />
        </label>

        {neu && (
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
        )}

        <div className="raster">
          {zahl('kcal', 'kcal')}
          {zahl('eiweiss_g', 'Eiweiß g')}
          {zahl('kohlenhydrate_g', 'KH g')}
          {zahl('fett_g', 'Fett g')}
          {e.typ === 'Getränk' ? zahl('ml', 'Menge ml') : zahl('gramm', 'Menge g')}
        </div>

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
        {!neu && <button className="gefahr" onClick={loeschen}>Löschen</button>}
      </div>
    </section>
  )
}
