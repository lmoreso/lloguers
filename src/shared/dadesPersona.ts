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
