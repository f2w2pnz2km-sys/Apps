// „Mehr“: gruppierte Liste wie die iPhone-Einstellungen. Unterseiten gleiten von rechts rein,
// Zurück (Taste/Geste) geht zur Liste. Oben eine Suche über alle Einstellungen.
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, ladeEinstellungen } from '../../db'
import { downloadAbo, downloadStand } from '../../erkennung/foto'
import { ListeGruppe, ListeZeile } from '../../ui/Liste'
import Icon from '../../ui/Icon'
import { useEbene } from '../../ui/ebenen'
import { fmt } from '../../ui/format'
import { norm } from '../../erkennung/text'
import { Unterseite } from './gemeinsam'
import { akzentName } from './akzente'
import { ClaudeSeite, Darstellung, ErfassenScan, Erinnerungen, TrinkenSeite } from './Seiten'
import { EigeneListe, Gelernt, Vorlagen } from './Listen'
import Daten from './Daten'
import Hilfe, { Datenschutz } from './Hilfe'

type Seite = 'darstellung' | 'erfassen' | 'claude' | 'trinken' | 'erinnerungen' | 'gelernt' | 'eigene' | 'vorlagen' | 'daten' | 'hilfe' | 'datenschutz'

const TITEL: Record<Seite, string> = {
  darstellung: 'Darstellung', erfassen: 'Erfassen & Scan', claude: 'Claude', trinken: 'Trinken', erinnerungen: 'Erinnerungen',
  gelernt: 'Gelernte Lebensmittel', eigene: 'Eigene Lebensmittel', vorlagen: 'Vorlagen', daten: 'Daten & Sicherung', hilfe: 'Hilfe', datenschutz: 'Datenschutz',
}

/** Suchbare Einstellungen: Name → Unterseite */
const SUCHE: { name: string; seite: Seite; worte?: string }[] = [
  { name: 'Hell / Dunkel', seite: 'darstellung', worte: 'design theme modus nacht' },
  { name: 'Akzentfarbe', seite: 'darstellung', worte: 'farbe' },
  { name: 'Schriftgröße', seite: 'darstellung', worte: 'text groß lesen' },
  { name: 'Animationen', seite: 'darstellung', worte: 'bewegung' },
  { name: 'Startseite', seite: 'darstellung', worte: 'start öffnen' },
  { name: 'Karten auf „Heute“', seite: 'darstellung', worte: 'reihenfolge sortieren ausblenden' },
  { name: 'Zeit seit der letzten Mahlzeit', seite: 'darstellung', worte: 'fasten uhr pause gegessen' },
  { name: 'Wochenstart', seite: 'darstellung', worte: 'montag sonntag woche' },
  { name: 'Vorschläge unter dem Ring', seite: 'darstellung', worte: 'vorschlag' },
  { name: 'Serie anzeigen', seite: 'darstellung', worte: 'tage in folge' },
  { name: 'Automatisch scannen', seite: 'erfassen', worte: 'scan foto auto' },
  { name: 'Leuchten im Bild', seite: 'erfassen', worte: 'scan markieren' },
  { name: 'Fotos speichern', seite: 'erfassen', worte: 'bild' },
  { name: 'Foto-Qualität', seite: 'erfassen', worte: 'bild größe' },
  { name: 'Uhrzeiten der Mahlzeiten', seite: 'erfassen', worte: 'frühstück mittag abend snack zeit' },
  { name: 'Foto-Modell verwalten', seite: 'erfassen', worte: 'download erkennung laden löschen' },
  { name: 'Dauer-Hinweise für Claude', seite: 'claude', worte: 'öl hinweis immer' },
  { name: 'Vorschau der Anweisung', seite: 'claude', worte: 'prompt' },
  { name: 'Eigene API', seite: 'claude', worte: 'proxy worker token schlüssel' },
  { name: 'Wasserziel', seite: 'trinken', worte: 'wasser liter' },
  { name: 'Gläser & Flaschen', seite: 'trinken', worte: 'glas flasche ml' },
  { name: 'Erinnerungen (Kalender)', seite: 'erinnerungen', worte: 'erinnerung kalender mitteilung' },
  { name: 'Gelernte Lebensmittel', seite: 'gelernt', worte: 'favoriten' },
  { name: 'Eigene Lebensmittel', seite: 'eigene', worte: 'rezept' },
  { name: 'Vorlagen', seite: 'vorlagen', worte: 'mahlzeit frühstück' },
  { name: 'Speicher', seite: 'daten', worte: 'platz mb' },
  { name: 'Alte Fotos löschen', seite: 'daten', worte: 'speicher' },
  { name: 'Sicherung', seite: 'daten', worte: 'backup export import einspielen' },
  { name: 'CSV-Export', seite: 'daten', worte: 'excel' },
  { name: 'Alle Daten löschen', seite: 'daten', worte: 'zurücksetzen' },
  { name: 'Hilfe: Gesten, Scan, Claude', seite: 'hilfe', worte: 'wischen anleitung' },
  { name: 'Datenschutz', seite: 'datenschutz', worte: 'privat daten' },
]

export default function EinstellungenScreen() {
  const e = useLiveQuery(ladeEinstellungen)
  const zahlen = useLiveQuery(async () => ({ favs: await db.favoriten.count(), eigene: await db.eigene.count(), vorlagen: await db.vorlagen.count() }), [])
  const dl = useSyncExternalStore(downloadAbo, downloadStand)
  const [seite, setSeite] = useState<Seite>()
  const [q, setQ] = useState('')
  useEbene(!!seite, () => setSeite(undefined))
  // Tipp auf den aktiven Tab „Mehr“ → zurück zur Liste
  useEffect(() => {
    const zur = () => setSeite(undefined)
    window.addEventListener('snapkcal-tab-erneut', zur)
    return () => window.removeEventListener('snapkcal-tab-erneut', zur)
  }, [])
  const treffer = useMemo(() => {
    const n = norm(q)
    if (!n) return []
    return SUCHE.filter((s) => norm(`${s.name} ${s.worte ?? ''} ${TITEL[s.seite]}`).includes(n))
  }, [q])

  if (!e) return <section><div className="platzhalter" style={{ height: 48 }} /><div className="platzhalter" style={{ height: 300 }} /></section>

  const oeffnen = (s: Seite) => { setSeite(s); window.scrollTo(0, 0) }

  if (seite) {
    return (
      <section>
        <Unterseite titel={TITEL[seite]} zurueck={() => setSeite(undefined)}>
          {seite === 'darstellung' && <Darstellung e={e} />}
          {seite === 'erfassen' && <ErfassenScan e={e} />}
          {seite === 'claude' && <ClaudeSeite e={e} />}
          {seite === 'trinken' && <TrinkenSeite e={e} />}
          {seite === 'erinnerungen' && <Erinnerungen />}
          {seite === 'gelernt' && <Gelernt />}
          {seite === 'eigene' && <EigeneListe />}
          {seite === 'vorlagen' && <Vorlagen />}
          {seite === 'daten' && <Daten />}
          {seite === 'hilfe' && <Hilfe />}
          {seite === 'datenschutz' && <Datenschutz />}
        </Unterseite>
      </section>
    )
  }

  const design = e.design === 'system' ? 'Automatisch' : e.design === 'hell' ? 'Hell' : 'Dunkel'
  return (
    <section>
      <h1>Mehr</h1>
      <div className="suche-einst">
        <Icon name="suche" size={18} />
        <input type="search" aria-label="Einstellungen durchsuchen" placeholder="Einstellungen durchsuchen" value={q} onChange={(ev) => setQ(ev.target.value)} />
      </div>

      {q.trim() ? (
        treffer.length ? (
          <ListeGruppe titel="Treffer">
            {treffer.map((t) => <ListeZeile key={t.name} name={t.name} unter={TITEL[t.seite]} onClick={() => { setQ(''); oeffnen(t.seite) }} />)}
          </ListeGruppe>
        ) : <div className="leer">Keine Einstellung gefunden. Probier z. B. „Farbe“, „Sicherung“ oder „Uhrzeit“.</div>
      ) : (
        <>
          <ListeGruppe titel="App">
            <ListeZeile icon="palette" farbe="linear-gradient(135deg,#a78bfa,#7c3aed)" name="Darstellung" wert={`${design} · ${akzentName(e.akzent)}`} onClick={() => oeffnen('darstellung')} />
            <ListeZeile icon="kamera" farbe="linear-gradient(135deg,#f472b6,#db2777)" name="Erfassen & Scan"
              wert={dl.phase === 'bereit' ? (e.auto_scan ? 'Auto-Scan an' : 'Auto-Scan aus') : 'Modell fehlt'} onClick={() => oeffnen('erfassen')} />
            <ListeZeile icon="funken" farbe="linear-gradient(135deg,#fb923c,#ea580c)" name="Claude"
              wert={e.proxy_url ? 'eigene API' : e.claude_hinweise.trim() ? `${e.claude_hinweise.trim().split('\n').length} Hinweise` : 'Claude-App'} onClick={() => oeffnen('claude')} />
            <ListeZeile icon="glas" farbe="linear-gradient(135deg,#22d3ee,#0891b2)" name="Trinken" wert={`${fmt(e.wasser_ziel_ml / 1000, 1)} l · ${e.glaeser.length} Gläser`} onClick={() => oeffnen('trinken')} />
            <ListeZeile icon="glocke" farbe="linear-gradient(135deg,#fbbf24,#d97706)" name="Erinnerungen" wert="Kalender" onClick={() => oeffnen('erinnerungen')} />
          </ListeGruppe>
          <ListeGruppe titel="Meine Lebensmittel">
            <ListeZeile icon="buch" farbe="linear-gradient(135deg,#34d399,#059669)" name="Gelernte Lebensmittel" wert={fmt(zahlen?.favs ?? 0)} onClick={() => oeffnen('gelernt')} />
            <ListeZeile icon="stift" farbe="linear-gradient(135deg,#60a5fa,#2563eb)" name="Eigene Lebensmittel" wert={fmt(zahlen?.eigene ?? 0)} onClick={() => oeffnen('eigene')} />
            <ListeZeile icon="stern" farbe="linear-gradient(135deg,#fde047,#ca8a04)" name="Vorlagen" wert={fmt(zahlen?.vorlagen ?? 0)} onClick={() => oeffnen('vorlagen')} />
          </ListeGruppe>
          <ListeGruppe titel="Daten">
            <ListeZeile icon="daten" farbe="linear-gradient(135deg,#94a3b8,#475569)" name="Daten & Sicherung"
              wert={e.letzte_sicherung ? `gesichert ${new Date(e.letzte_sicherung).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' })}` : 'nie gesichert'} onClick={() => oeffnen('daten')} />
            <ListeZeile icon="schild" farbe="linear-gradient(135deg,#a3e635,#4d7c0f)" name="Datenschutz" onClick={() => oeffnen('datenschutz')} />
            <ListeZeile icon="hilfe" farbe="linear-gradient(135deg,#c084fc,#9333ea)" name="Hilfe" wert="Gesten, Scan, Claude" onClick={() => oeffnen('hilfe')} />
          </ListeGruppe>
          <p className="klein" style={{ textAlign: 'center' }}>SnapKcal · Version {__APP_VERSION__}</p>
        </>
      )}
    </section>
  )
}
