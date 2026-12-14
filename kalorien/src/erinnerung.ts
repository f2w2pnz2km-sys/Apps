// Erinnerungen als Kalender-Datei (.ics): funktioniert auf dem iPhone ohne Server.
export interface Erinnerung {
  titel: string
  zeit: string // HH:MM
}

const pad = (n: number) => String(n).padStart(2, '0')

export function icsErstellen(liste: Erinnerung[], appUrl: string): string {
  const jetzt = new Date()
  const stempel = `${jetzt.getUTCFullYear()}${pad(jetzt.getUTCMonth() + 1)}${pad(jetzt.getUTCDate())}T${pad(jetzt.getUTCHours())}${pad(jetzt.getUTCMinutes())}00Z`
  const morgen = new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate() + 1)
  const datum = `${morgen.getFullYear()}${pad(morgen.getMonth() + 1)}${pad(morgen.getDate())}`
  const zeilen = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//SnapKcal//DE', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH']
  liste.forEach((e, i) => {
    const [h, m] = e.zeit.split(':').map(Number)
    const ende = h * 60 + m + 5
    zeilen.push(
      'BEGIN:VEVENT',
      `UID:snapkcal-${i}-${h}${m}-${stempel}@snapkcal`,
      `DTSTAMP:${stempel}`,
      // ohne Zeitzone = „schwebende“ Ortszeit, passt auch bei Sommer-/Winterzeit
      `DTSTART:${datum}T${pad(h)}${pad(m)}00`,
      `DTEND:${datum}T${pad(Math.floor(ende / 60) % 24)}${pad(ende % 60)}00`,
      'RRULE:FREQ=DAILY',
      `SUMMARY:${e.titel}`,
      `DESCRIPTION:Kurz in SnapKcal eintragen: ${appUrl}`,
      `URL:${appUrl}`,
      'TRANSP:TRANSPARENT',
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${e.titel}`, 'TRIGGER:PT0M', 'END:VALARM',
      'END:VEVENT',
    )
  })
  zeilen.push('END:VCALENDAR')
  return zeilen.join('\r\n')
}
