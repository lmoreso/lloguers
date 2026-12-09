// Textos dels contractes construïts per l'app, compartits pel Main i el Renderer. Funcions pures: els textos viuen
// aquí (no a ca.json/es.json) i la taula per idioma obliga a completar-la quan s'afegeix un idioma o un tractament.

import type { Idioma, Inquili, Tractament } from './tipus'

export type PersonaArrendataria = Pick<Inquili, 'nom' | 'cognoms' | 'nif' | 'tractament'>

interface TextosIdioma {
  tractament: Record<Tractament, string>
  senseTractament: string
  majorEdat: string
  document: string
  conjuncio: string
}

const TEXTOS: Record<Idioma, TextosIdioma> = {
  ca: {
    tractament: { sr: 'En', sra: 'Na' },
    senseTractament: 'En/Na',
    majorEdat: 'major d’edat',
    document: 'amb document d’identitat número',
    conjuncio: 'i'
  },
  es: {
    tractament: { sr: 'Don', sra: 'Doña' },
    senseTractament: 'Don/Doña',
    majorEdat: 'mayor de edad',
    document: 'con documento de identidad número',
    conjuncio: 'y'
  }
}

// Retalla els extrems (no els espais interiors); buit o només espais → null.
function net(valor: string | null): string | null {
  const t = (valor ?? '').trim()
  return t === '' ? null : t
}

// El tractament no s'apostrofa mai (sempre "En ANNA"). Un valor desconegut compta com a sense tractament.
function textTractament(tractament: string | null, textos: TextosIdioma): string {
  return tractament !== null && Object.hasOwn(textos.tractament, tractament)
    ? textos.tractament[tractament as Tractament]
    : textos.senseTractament
}

function blocPersona(p: PersonaArrendataria, textos: TextosIdioma): string | null {
  const nom = [net(p.nom), net(p.cognoms)].filter((x) => x !== null).join(' ')
  if (nom === '') return null
  const nif = net(p.nif)
  const bloc = `${textTractament(p.tractament, textos)} ${nom}, ${textos.majorEdat}`
  return nif === null ? bloc : `${bloc}, ${textos.document} ${nif}`
}

// Part dels arrendataris: "<bloc1>, i <bloc2>" (amb coma davant de la conjunció, perquè cada bloc ja en porta).
// Les persones sense nom ni cognoms s'ignoren; sense cap persona, ''.
export function textArrendataris(
  inquilins: readonly PersonaArrendataria[],
  idioma: Idioma
): string {
  const textos = TEXTOS[idioma]
  const blocs = inquilins.map((p) => blocPersona(p, textos)).filter((b): b is string => b !== null)
  if (blocs.length <= 1) return blocs[0] ?? ''
  const ultim = blocs[blocs.length - 1]
  return `${blocs.slice(0, -1).join(', ')}, ${textos.conjuncio} ${ultim}`
}
