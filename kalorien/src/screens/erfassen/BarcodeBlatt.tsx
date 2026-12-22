// Barcode mit Live-Kamera: Rahmen, automatische Erkennung. Ersatz: Foto vom Barcode oder Nummer eintippen.
import { useEffect, useRef, useState } from 'react'
import Blatt from '../../ui/Blatt'
import Icon from '../../ui/Icon'
import { barcodeAusFoto, barcodeAusVideo, produktLaden, ProduktUnbekannt } from '../../erkennung/barcode'
import type { Lebensmittel } from '../../erkennung/lebensmittel'
import { fehlerText } from '../../ui/toast'
import { useOnline } from '../../ui/online'

export default function BarcodeBlatt({ gefunden, zu, anlegen }: {
  gefunden: (lm: Lebensmittel) => void
  zu: () => void
  /** Produkt unbekannt → selbst anlegen und zum Barcode merken */
  anlegen: (code: string) => void
}) {
  const video = useRef<HTMLVideoElement>(null)
  const [kamera, setKamera] = useState<'startet' | 'an' | 'aus'>('startet')
  const [fehler, setFehler] = useState<string>()
  const [code, setCode] = useState('')
  const [laedt, setLaedt] = useState(false)
  const [unbekannt, setUnbekannt] = useState<string>()
  const online = useOnline()
  const fertig = useRef(false)

  async function suchen(c: string) {
    if (laedt) return
    setLaedt(true)
    setFehler(undefined)
    setUnbekannt(undefined)
    try {
      const lm = await produktLaden(c)
      fertig.current = true
      navigator.vibrate?.(30)
      gefunden(lm)
    } catch (e) {
      setFehler(`${c}: ${fehlerText(e)}`)
      setCode(c)
      if (e instanceof ProduktUnbekannt) setUnbekannt(c.replace(/\D/g, ''))
    } finally {
      setLaedt(false)
    }
  }

  // Kamera starten und laufend nach Barcodes suchen
  useEffect(() => {
    let stream: MediaStream | undefined
    let weg = false
    let timer: number | undefined
    let zuletzt = ''
    ;(async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('Keine Live-Kamera in diesem Browser'), { name: 'NotFoundError' })
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false })
        if (weg) return stream.getTracks().forEach((t) => t.stop())
        const v = video.current!
        v.srcObject = stream
        await v.play().catch(() => {})
        setKamera('an')
        const schritt = async () => {
          if (weg || fertig.current) return
          try {
            const c = await barcodeAusVideo(v)
            // zweimal gleich gelesen = sicher (vermeidet Lesefehler)
            if (c && c === zuletzt) { await suchen(c); if (fertig.current) return }
            zuletzt = c ?? ''
          } catch { /* nächstes Bild */ }
          timer = window.setTimeout(schritt, 180)
        }
        schritt()
      } catch (e) {
        if (!weg) {
          setKamera('aus')
          setFehler(fehlerText(e))
        }
      }
    })()
    return () => {
      weg = true
      clearTimeout(timer)
      stream?.getTracks().forEach((t) => t.stop())
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function ausFoto(f?: File) {
    if (!f) return
    setLaedt(true)
    setFehler(undefined)
    try {
      const c = await barcodeAusFoto(f)
      setLaedt(false)
      if (!c) throw new Error('Kein Barcode erkannt – näher ran, scharf und gerade fotografieren oder Nummer eintippen.')
      await suchen(c)
    } catch (e) {
      setFehler(fehlerText(e))
      setLaedt(false)
    }
  }

  return (
    <Blatt titel="Barcode" unter="Strichcode in den Rahmen halten" zu={zu}>
      <div className="barcode-kamera">
        <video ref={video} playsInline muted aria-label="Kamerabild" />
        {kamera === 'an' && <div className="barcode-rahmen" aria-hidden="true"><span className="barcode-linie" /></div>}
        {kamera === 'startet' && <div className="barcode-info">Kamera startet …</div>}
        {kamera === 'aus' && <div className="barcode-info"><Icon name="kamera" size={28} />Live-Kamera nicht verfügbar</div>}
        {laedt && <div className="barcode-info">Suche Produkt …</div>}
      </div>
      {fehler && <p className="fehler">{fehler}</p>}
      {unbekannt && (
        <button className="gross" style={{ marginBottom: 10 }} onClick={() => anlegen(unbekannt)}><Icon name="plus" size={20} /> Selbst anlegen und merken</button>
      )}
      <label className="btn sekundaer voll">
        <Icon name="kamera" size={18} /> Barcode fotografieren
        <input type="file" accept="image/*" capture="environment" hidden onChange={(e) => { ausFoto(e.target.files?.[0]); e.target.value = '' }} />
      </label>
      <div className="plus-zeile" style={{ marginTop: 10 }}>
        <input inputMode="numeric" aria-label="Barcode-Nummer" placeholder="oder Nummer eintippen" value={code} onChange={(e) => setCode(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && code.replace(/\D/g, '').length >= 8 && suchen(code)} />
        <button disabled={laedt || code.replace(/\D/g, '').length < 8} onClick={() => suchen(code)}>Suchen</button>
      </div>
      <p className="klein">{online ? 'Daten von Open Food Facts (frei, kostenlos). Gefundene Produkte merkt sich die App – auch offline.' : 'Offline: nur schon gespeicherte Produkte werden gefunden.'}</p>
    </Blatt>
  )
}
