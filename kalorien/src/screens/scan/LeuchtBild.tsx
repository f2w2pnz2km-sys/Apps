// Foto mit Scan-Linie, hellem Prüf-Ausschnitt und weichem Leuchten je Lebensmittel.
// Keine scharfen Rahmen: das Leuchten zeigt nur, wo ein Treffer am ehesten liegt.
import { useEffect, useRef } from 'react'
import { KARTE, karteMitte, type Box, type LeuchtKarte } from '../../erkennung/fotoKern'

export interface LeuchtTeil {
  name: string
  farbe: string
  /** undefined = wird noch berechnet, null = kein eindeutiger Bereich */
  karte?: LeuchtKarte
  /** ausgewählt (nur ausgewählte oder angetippte leuchten) */
  an: boolean
}

const SCHWELLE = 0.55

function staerke(v: number) {
  return Math.max(0, Math.min(1, (v - SCHWELLE) / 0.4))
}

export default function LeuchtBild({ url, teile, sichtbar, aktiv, scannen, box, onTipp, onLaden, wachsen }: {
  url: string
  teile: LeuchtTeil[]
  /** wie viele Teile schon aufleuchten (nacheinander) */
  sichtbar: number
  aktiv?: number
  scannen: boolean
  box?: Box
  onTipp?: (i: number | undefined) => void
  onLaden?: () => void
  wachsen?: boolean
}) {
  const glanz = useRef<HTMLCanvasElement>(null)
  const dunkel = useRef<HTMLCanvasElement>(null)
  const zeigen = teile.slice(0, sichtbar).map((t, i) => ({ ...t, i })).filter((t) => t.karte && (t.an || t.i === aktiv))

  useEffect(() => {
    const g = glanz.current?.getContext('2d')
    const d = dunkel.current?.getContext('2d')
    if (!g || !d) return
    const W = glanz.current!.width, H = glanz.current!.height
    g.clearRect(0, 0, W, H)
    d.clearRect(0, 0, W, H)
    if (!zeigen.length) return
    const cw = W / KARTE, ch = H / KARTE
    d.globalCompositeOperation = 'source-over'
    d.fillStyle = 'rgba(0,0,0,0.5)'
    d.fillRect(0, 0, W, H)
    d.globalCompositeOperation = 'destination-out'
    for (const t of zeigen) {
      const k = t.karte!
      const faktor = aktiv === undefined || aktiv === t.i ? 1 : 0.28
      g.fillStyle = t.farbe
      for (let y = 0; y < KARTE; y++) for (let x = 0; x < KARTE; x++) {
        const a = staerke(k[y * KARTE + x])
        if (!a) continue
        g.globalAlpha = a * 0.75 * faktor
        g.fillRect(x * cw - 1, y * ch - 1, cw + 2, ch + 2)
        d.globalAlpha = a * faktor
        d.fillRect(x * cw - 1, y * ch - 1, cw + 2, ch + 2)
      }
    }
    g.globalAlpha = 1
    d.globalAlpha = 1
  }, [zeigen.map((t) => t.i).join(','), aktiv, teile]) // eslint-disable-line react-hooks/exhaustive-deps

  const tippen = (ev: React.MouseEvent<HTMLDivElement>) => {
    if (!onTipp) return
    const r = ev.currentTarget.getBoundingClientRect()
    const x = Math.floor(((ev.clientX - r.left) / r.width) * KARTE)
    const y = Math.floor(((ev.clientY - r.top) / r.height) * KARTE)
    let best: number | undefined, bestV = 0.5
    // auch nicht ausgewählte Treffer: Tipp auf ihren Bereich wählt sie aus
    for (const t of teile.slice(0, sichtbar).map((x, i) => ({ ...x, i })).filter((x) => x.karte)) {
      const v = t.karte![Math.max(0, Math.min(KARTE - 1, y)) * KARTE + Math.max(0, Math.min(KARTE - 1, x))]
      if (v > bestV) { bestV = v; best = t.i }
    }
    onTipp(best)
  }

  return (
    <div className={wachsen ? 'leucht-bild wachsen' : 'leucht-bild'} onClick={tippen}>
      <img src={url} alt="Dein Foto" onLoad={onLaden} draggable={false} />
      <canvas ref={dunkel} className="leucht-dunkel" width={240} height={240} aria-hidden="true" />
      <canvas ref={glanz} className="leucht-glanz" width={240} height={240} aria-hidden="true" />
      {scannen && <div className="scan-linie" aria-hidden="true" />}
      {scannen && box && (
        <div className="scan-box" aria-hidden="true"
          style={{ left: `${box.x * 100}%`, top: `${box.y * 100}%`, width: `${box.b * 100}%`, height: `${box.h * 100}%` }} />
      )}
      {zeigen.map((t) => {
        const m = karteMitte(t.karte!)
        return (
          <button key={t.i} type="button" className={aktiv === t.i ? 'leucht-schild aktiv' : 'leucht-schild'}
            style={{ left: `${Math.min(78, Math.max(22, m.x * 100))}%`, top: `${Math.min(90, Math.max(10, m.y * 100))}%`, ['--farbe' as string]: t.farbe }}
            onClick={(e) => { e.stopPropagation(); onTipp?.(t.i) }}>
            <i />{t.name}
          </button>
        )
      })}
    </div>
  )
}
