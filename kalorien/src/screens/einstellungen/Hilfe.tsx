// Kurze Hilfe: Gesten, Scan und beide Claude-Wege
import { ListeGruppe } from '../../ui/Liste'

function Punkt({ titel, children }: { titel: string; children: React.ReactNode }) {
  return (
    <div className="lzeile block hilfe-punkt">
      <b>{titel}</b>
      <span className="klein">{children}</span>
    </div>
  )
}

export default function Hilfe() {
  return (
    <>
      <ListeGruppe titel="Gesten">
        <Punkt titel="Tag wechseln">Auf „Heute“ nach links oder rechts wischen. Tipp auf das Datum öffnet den Kalender (Punkte = Tage mit Einträgen). In die Zukunft geht es nicht.</Punkt>
        <Punkt titel="Tabs wechseln">In Verlauf, Ziele und Mehr wechselt Wischen zum Nachbar-Tab.</Punkt>
        <Punkt titel="Eintrag">Nach links wischen = löschen, nach rechts = heute nochmal essen, lange drücken = Menü (kopieren, anderer Tag, andere Mahlzeit, löschen). Alles lässt sich rückgängig machen.</Punkt>
        <Punkt titel="Blätter schließen">Nach unten ziehen, daneben tippen oder Zurück.</Punkt>
        <Punkt titel="Zurück">Geht immer einen Schritt zurück: erst Blatt, dann Unterseite, dann voriger Bildschirm. Tipp auf den aktiven Tab scrollt nach oben.</Punkt>
        <Punkt titel="Ohne Gesten">Jede Geste gibt es auch als Knopf: Pfeile beim Datum, ⋯-Menüs, Bearbeiten-Seite.</Punkt>
      </ListeGruppe>
      <ListeGruppe titel="Tagesziel">
        <Punkt titel="Kalorienbereich">Dein Tag hat einen Bereich (z. B. 2.800 bis 3.200 kcal) statt einer harten Grenze. Einstellen unter „Ziele“ → Tagesziele.</Punkt>
        <Punkt titel="Zielgewicht">Unter „Ziele“ → Gewicht. Dein echtes Datum gibt es ab 4 Wiegungen über mindestens 2 Wochen, bis dahin eine Beispielrechnung.</Punkt>
        <Punkt titel="Letzte Mahlzeit">Oben rechts am Ring steht klein, wie lange dein letztes Essen her ist. Ausschalten: Mehr → Darstellung.</Punkt>
        <Punkt titel="Ans Wiegen erinnern">Unter „Ziele“ → Ans Wiegen erinnern: Abstand und Uhrzeit wählen, dann „In den Kalender“. Am Wiege-Tag erinnert dich auch „Heute“.</Punkt>
      </ListeGruppe>
      <ListeGruppe titel="Foto-Scan">
        <Punkt titel="So geht's">Foto oder Galerie → das Bild wird groß, die Erkennung startet von selbst. Die helle Box zeigt, welcher Ausschnitt gerade geprüft wird.</Punkt>
        <Punkt titel="Leuchten">Danach leuchtet das Erkannte nacheinander auf. Das Modell kennt keine genauen Positionen – das Leuchten zeigt nur, wo ein Treffer am ehesten liegt. Ist das unklar, steht „im ganzen Bild erkannt“.</Punkt>
        <Punkt titel="Korrigieren">Name antippen = Alternativen und Suche. Menge antippen = Regler und Portionen. „Fehlt etwas?“ ergänzt per Text. Erst „Übernehmen“ legt alles in den Korb.</Punkt>
        <Punkt titel="Sicherheit">„sicher“ und „wahrscheinlich“ sind vorausgewählt, „unsicher“ sind nur Vorschläge.</Punkt>
      </ListeGruppe>
      <ListeGruppe titel="Claude fragen">
        <Punkt titel="Mit Bild">Deine Fotos (bis zu 4: Teller, Packung, Nährwerttabelle) und die Infos aus dem Suchfeld gehen samt Anweisung über das Teilen-Menü an die Claude-App. Ohne Foto fragt die App erst nach einem.</Punkt>
        <Punkt titel="Ohne Infos">Kopiert nur die Anweisung und öffnet Claude. Dort einfügen, dein Essen dazuschreiben, gern Bilder anhängen. Geht immer – auch ohne Foto.</Punkt>
        <Punkt titel="Infos einfügen">Du schreibst immer im gleichen Claude-Chat? Dort den Codeblock kopieren und in der App „Claude Infos einfügen“ tippen – Claude wird dabei nicht geöffnet. Fragt das iPhone nach, „Einsetzen“ antippen.</Punkt>
        <Punkt titel="Antwort zurück">In Claude den Codeblock kopieren, zurück in die App: „Antwort einfügen“ steht ganz oben – auch wenn iOS die App zwischendurch neu geladen hat. Mahlzeit und Uhrzeit wählst du in der App.</Punkt>
        <Punkt titel="Rückfrage">Fragt Claude etwas, antwortest du in der App und tippst „Nochmal fragen“ – das bisherige Ergebnis geht mit.</Punkt>
      </ListeGruppe>
      <ListeGruppe titel="Offline">
        <Punkt titel="Was geht ohne Internet?">Alles außer Online-Suche, Barcode-Abfrage neuer Produkte, Modell-Download und Claude. Schon gescannte Barcodes merkt sich die App.</Punkt>
      </ListeGruppe>
    </>
  )
}

export function Datenschutz() {
  return (
    <ListeGruppe>
      <Punkt titel="Alles bleibt auf diesem Gerät">Einträge, Fotos und Einstellungen liegen nur hier (IndexedDB). Kein Konto, kein Tracking, keine Werbung.</Punkt>
      <Punkt titel="Erkennung auf dem Handy">Foto- und Text-Erkennung laufen auf dem iPhone. Das Foto-Modell wird einmal von Hugging Face geladen.</Punkt>
      <Punkt titel="Was die App verlässt">Nur wenn du „Claude fragen“ nutzt, teilst du Fotos und Text selbst mit Claude. Beim Barcode und bei der Online-Suche geht nur die Nummer bzw. der Suchbegriff an Open Food Facts.</Punkt>
    </ListeGruppe>
  )
}
