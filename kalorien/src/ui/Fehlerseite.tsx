import { Component, type ReactNode } from 'react'
import { sicherungSpeichern } from '../sicherung'

/** Fehlerseite statt weißem Bildschirm – Daten bleiben unberührt */
export default class Fehlerseite extends Component<{ children: ReactNode }, { fehler?: Error; gesichert?: string }> {
  state: { fehler?: Error; gesichert?: string } = {}

  static getDerivedStateFromError(fehler: Error) {
    return { fehler }
  }

  componentDidCatch(fehler: Error) {
    console.warn('SnapKcal-Fehler:', fehler)
  }

  render() {
    if (!this.state.fehler) return this.props.children
    return (
      <div className="fehlerseite">
        <div className="karte">
          <h1>Hoppla, da hakt etwas</h1>
          <p>Deine Einträge sind sicher gespeichert. Meist hilft es, die App neu zu laden.</p>
          <div className="aktionen">
            <button className="gross" onClick={() => location.reload()}>Neu laden</button>
            <button className="sekundaer" onClick={() => sicherungSpeichern(true)
              .then(() => this.setState({ gesichert: 'Sicherung wurde gespeichert.' }))
              .catch((e) => this.setState({ gesichert: `Sicherung ging nicht: ${e instanceof Error ? e.message : e}` }))}>
              Sicherung erstellen
            </button>
          </div>
          {this.state.gesichert && <p className="klein">{this.state.gesichert}</p>}
          <details><summary className="klein">Technische Details</summary><pre>{String(this.state.fehler.stack ?? this.state.fehler)}</pre></details>
        </div>
      </div>
    )
  }
}
