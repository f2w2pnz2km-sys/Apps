/** Kurze Meldung unten einblenden (App.tsx zeigt sie an) */
export const toast = (text: string) => window.dispatchEvent(new CustomEvent('snapkcal-toast', { detail: text }))
