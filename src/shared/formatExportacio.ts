// Format de les columnes `_text` de l'exportació per a les cartes. És fix, independent de l'idioma de l'app i igual que
// el de les vistes (`v_revisions_lloguer`): no es fa servir `Intl` perquè `ca-ES` i `es-ES` no posen el punt de milers
// en números de quatre xifres (1234,56). Funcions pures: les poden fer servir el Renderer i el Main. Nul -> ''.

const ES_ISO = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/

// Marca de les columnes obligatòries sense valor, al mode cartes. Igual en tots els idiomes (no es tradueix): així es
// pot cercar al document combinat.
export const FALTA_INFO = '***FALTA INFO***'

// AAAA-MM-DD -> DD/MM/AAAA. Un text que no té forma ISO dona '' (com `strftime` a la vista, que dona NULL).
export function textData(iso: string | null | undefined): string {
  if (typeof iso !== 'string' || !ES_ISO.test(iso)) return ''
  const [any, mes, dia] = iso.split('-')
  return `${dia}/${mes}/${any}`
}

// Un nombre en cèntims enters (sense signe) -> "enter,cc". Amb `milers`, l'enter porta un punt cada tres xifres.
function ambDosDecimals(v: number, milers: boolean): string {
  const cents = Math.round(Math.abs(v) * 100)
  let enter = String(Math.floor(cents / 100))
  const decimals = String(cents % 100).padStart(2, '0')
  if (milers) {
    const grups: string[] = []
    while (enter.length > 3) {
      grups.unshift(enter.slice(-3))
      enter = enter.slice(0, -3)
    }
    grups.unshift(enter)
    enter = grups.join('.')
  }
  // Un valor que s'arrodoneix a 0 no porta signe (-0,001 -> "0,00").
  const signe = v < 0 && cents !== 0 ? '-' : ''
  return `${signe}${enter},${decimals}`
}

// Import: signe '-' si és negatiu, punt de milers, coma i 2 decimals, sense '€' (1.234,56; -12,50).
export function textMoneda(v: number | null | undefined): string {
  if (typeof v !== 'number' || !Number.isFinite(v)) return ''
  return ambDosDecimals(v, true)
}

// Decimal (percentatges): 2 decimals amb coma, sense punt de milers (2,35; -1,50).
export function textDecimal(v: number | null | undefined): string {
  if (typeof v !== 'number' || !Number.isFinite(v)) return ''
  return ambDosDecimals(v, false)
}

// Nom de fitxer segur: la mateixa regla que `nomSegur` del Main (src/main/fitxers.ts), sense l'extensió. Canvia els
// caràcters reservats per '_', treu els de control, retalla els espais dels extrems i el talla a 120 caràcters.
export function netejarNomFitxer(nom: string, alternativa = 'document'): string {
  const net = [...nom.replace(/[\\/:*?"<>|]/g, '_')]
    .filter((c) => c.charCodeAt(0) >= 32)
    .join('')
    .trim()
  return net.slice(0, 120) || alternativa
}
