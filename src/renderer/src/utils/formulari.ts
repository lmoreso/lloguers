// Els camps de text d'un formulari són sempre string; a la BD els buits són NULL.
export const buitANull = (s: string): string | null => s.trim() || null

// Accepta coma o punt decimal; a la BD sempre punt. Retorna null si és buit o no és un número.
export function aNumero(s: string): number | null {
  const net = s.trim().replace(',', '.')
  const n = Number(net)
  return net !== '' && Number.isFinite(n) ? n : null
}

// Valor d'un camp numèric (NumberInput): un número, o un text mentre s'escriu o si és buit.
export function aNumeroForm(v: number | string): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null
  return aNumero(v)
}

// Regles de Mantine per als camps obligatoris d'una persona (`CAMPS_OBLIGATORIS`): un camp buit o només d'espais dona
// `missatge`. Les regles pròpies d'un camp (p. ex. el NIF) van després de l'spread i l'han de tornar a comprovar.
export function reglesObligatoris<C extends string>(
  camps: readonly C[],
  missatge: string
): Record<C, (v: string) => string | null> {
  const regla = (v: string): string | null => (v.trim() === '' ? missatge : null)
  return Object.fromEntries(camps.map((c) => [c, regla])) as Record<C, (v: string) => string | null>
}
