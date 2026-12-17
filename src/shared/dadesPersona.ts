// Validacions de dades de persones (representants, propietaris i inquilins), compartides pel Main i el Renderer.

import { TRACTAMENTS, type Tractament } from './tipus'

// Un tractament de la llista ('sr' o 'sra').
export function esTractament(v: unknown): v is Tractament {
  return typeof v === 'string' && (TRACTAMENTS as readonly string[]).includes(v)
}

// Una adreça de correu amb forma raonable: sense espais, una arrova i un punt al domini.
export function emailValid(email: string): boolean {
  return /^[^ @]+@[^ @]+[.][^ @]+$/.test(email.trim())
}

// IBAN sense espais i en majúscules: és com es desa.
export function normalitzaIban(iban: string): string {
  return iban.split(' ').join('').toUpperCase()
}

// IBAN amb grups de 4 caràcters, per mostrar-lo.
export function formatIban(iban: string): string {
  return iban.replace(/(.{4})/g, '$1 ').trim()
}

// IBAN vàlid: forma (2 lletres, 2 dígits i de 11 a 30 caràcters alfanumèrics) i dígits de control (mòdul 97). No es
// comprova la longitud de cada país.
export function ibanValid(iban: string): boolean {
  const n = normalitzaIban(iban)
  if (!/^[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}$/.test(n)) return false
  const reordenat = n.slice(4) + n.slice(0, 4)
  let resta = 0
  for (const c of reordenat) {
    const codi = c.charCodeAt(0)
    const valor = codi >= 65 ? String(codi - 55) : c // A = 10 ... Z = 35
    for (const d of valor) resta = (resta * 10 + Number(d)) % 97
  }
  return resta === 1
}

// Lletra de control del NIF i del NIE: la posició és el número mòdul 23.
const LLETRES_NIF = 'TRWAGMYFPDXBNJZSQVHLCKE'
// Lletres inicials de CIF admeses (K, L i M, de persones físiques, no ho són).
const INICIALS_CIF = 'ABCDEFGHJNPQRSUVW'
// Lletra de control del CIF: la posició és la xifra de control.
const LLETRES_CIF = 'JABCDEFGHI'

const esXifra = (c: string): boolean => c >= '0' && c <= '9'
const totXifres = (s: string): boolean => s.length > 0 && [...s].every(esXifra)

// NIF, NIE o CIF sense espais, punts, guions ni barres, i en majúscules: és com es desa.
export function normalitzaNif(v: string): string {
  let r = ''
  for (const c of v) if (c !== ' ' && c !== '.' && c !== '-' && c !== '/') r += c
  return r.toUpperCase()
}

// Lletra de control d'un número de NIF (fins a 8 xifres).
function lletraNif(xifres: string): string {
  return LLETRES_NIF[Number(xifres) % 23]
}

// NIF (8 xifres i lletra), NIE (X/Y/Z, 7 xifres i lletra) o CIF (lletra, 7 xifres i control) amb el control correcte.
// El format del valor ja diu de quin tipus és. Qualsevol altra cosa (passaports, K, L, M...) és invàlida.
export function nifValid(v: string): boolean {
  const n = normalitzaNif(v)
  if (n.length !== 9) return false
  const primer = n[0]
  const cos = n.slice(1, 8)
  const control = n[8]
  if (esXifra(primer)) {
    // NIF
    return totXifres(n.slice(0, 8)) && control === lletraNif(n.slice(0, 8))
  }
  if (primer === 'X' || primer === 'Y' || primer === 'Z') {
    // NIE: X -> 0, Y -> 1, Z -> 2 al davant del número.
    const prefix = String('XYZ'.indexOf(primer))
    return totXifres(cos) && control === lletraNif(prefix + cos)
  }
  if (!INICIALS_CIF.includes(primer) || !totXifres(cos)) return false
  // CIF: posicions imparelles (1a, 3a, 5a, 7a) per 2 amb les xifres del resultat sumades, més les parelles tal qual.
  let suma = 0
  for (let i = 0; i < 7; i++) {
    const x = Number(cos[i])
    if (i % 2 === 0) {
      const doble = x * 2
      suma += Math.floor(doble / 10) + (doble % 10)
    } else suma += x
  }
  const xifra = (10 - (suma % 10)) % 10
  const lletra = LLETRES_CIF[xifra]
  if ('PQRSNW'.includes(primer)) return control === lletra
  if ('ABEH'.includes(primer)) return control === String(xifra)
  return control === lletra || control === String(xifra)
}

// Regla de desat d'un NIF informat: ha de ser vàlid, excepte si (normalitzat) no ha canviat respecte del desat a la BD
// (dades antigues: no es bloqueja encara que sigui invàlid). `desat` és null en una fila nova.
export function nifAcceptat(nif: string, desat: string | null): boolean {
  if (desat !== null && normalitzaNif(nif) === normalitzaNif(desat)) return true
  return nifValid(nif)
}

// Camps obligatoris en desar (crear o actualitzar) cada tipus de persona. Els fan servir el Main i els formularis. La
// BD no els imposa: els registres antics poden tenir nuls i s'han de poder llegir, llistar, exportar i eliminar.
export const CAMPS_OBLIGATORIS = {
  inquili: ['nom', 'cognoms', 'nif'],
  propietari: ['nom', 'cognoms', 'nif', 'domicili', 'municipi', 'iban'],
  representant: ['nom', 'cognoms', 'nif', 'domicili', 'municipi']
} as const

// Els camps de `camps` que són buits a `dades` (null, undefined o només espais).
export function campsObligatorisBuits<C extends string>(
  dades: Partial<Record<C, string | null>>,
  camps: readonly C[]
): C[] {
  return camps.filter((c) => (dades[c] ?? '').trim() === '')
}

// Nom complet d'una persona: cada part retallada, les buides omeses i separades per un espai. Sense persona o sense
// cap part, ''. És l'única regla per ajuntar nom i cognoms; qui mostra el nom hi posa "(sense nom)" si cal.
export function nomComplet(
  p: { nom?: string | null; cognoms?: string | null } | null | undefined
): string {
  if (!p) return ''
  return [p.nom, p.cognoms]
    .map((x) => (x ?? '').trim())
    .filter((x) => x !== '')
    .join(' ')
}
