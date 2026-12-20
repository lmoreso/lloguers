// Número de referència d'un contracte: només majúscules A-Z i xifres 0-9. Funcions pures, compartides pel Main i el
// formulari. (Que sigui únic ho comprova el Main.)

// Nombre màxim de caràcters. La BD no l'imposa: per canviar-lo, n'hi ha prou amb aquesta constant.
export const MAX_NUM_REFERENCIA = 20

// Passa a majúscules només les lletres a-z; la resta queda igual. No es fa servir `toUpperCase` perquè converteix
// caràcters no permesos en permesos ('ß' -> 'SS', 'ı' -> 'I').
export function majusculesReferencia(v: string): string {
  let r = ''
  for (const c of v) r += c >= 'a' && c <= 'z' ? c.toUpperCase() : c
  return r
}

// El valor tal com es desa: sense espais als extrems i en majúscules ('' si és buit).
export const normalitzaReferencia = (v: string): string => majusculesReferencia(v.trim())

// Cert si un valor ja normalitzat i no buit té el format correcte.
export function referenciaValida(v: string): boolean {
  if (v.length === 0 || v.length > MAX_NUM_REFERENCIA) return false
  for (const c of v) if (!((c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9'))) return false
  return true
}
