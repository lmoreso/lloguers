// Textos dels contractes construïts per l'app, compartits pel Main i el Renderer. Funcions pures: els textos viuen
// aquí (no a ca.json/es.json) i la taula per idioma obliga a completar-la quan s'afegeix un idioma o un tractament.

import { nomComplet } from './dadesPersona'
import { FALTA_INFO, textDecimal } from './formatExportacio'
import { representacioObligatoria, type TipusSignant } from './signant'
import type { Idioma, Inquili, Tractament } from './tipus'

export type PersonaArrendataria = Pick<Inquili, 'nom' | 'cognoms' | 'nif' | 'tractament'>

interface TextosIdioma {
  tractament: Record<Tractament, string>
  senseTractament: string
  majorEdat: string
  document: string
  conjuncio: string
  representacioPropietari: string
  util: string
  de: string
  vivenda: string
  pati: string
}

const TEXTOS: Record<Idioma, TextosIdioma> = {
  ca: {
    tractament: { sr: 'En', sra: 'Na' },
    senseTractament: 'En/Na',
    majorEdat: 'major d’edat',
    document: 'amb document d’identitat número',
    conjuncio: 'i',
    representacioPropietari: 'en nom propi i en representació de',
    util: 'útil',
    de: 'de',
    vivenda: 'de vivenda',
    pati: 'un pati de'
  },
  es: {
    tractament: { sr: 'Don', sra: 'Doña' },
    senseTractament: 'Don/Doña',
    majorEdat: 'mayor de edad',
    document: 'con documento de identidad número',
    conjuncio: 'y',
    representacioPropietari: 'en nombre propio y en representación de',
    util: 'útil',
    de: 'de',
    vivenda: 'de vivienda',
    pati: 'un patio de'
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
  const nom = nomComplet(p)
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

// Peces d'un arrendatari per a les cartes, perquè la plantilla pugui posar el nom en negreta. Es posen seguides:
// tractament + nom + document (primer) + tractament + nom + document (segon) dona el mateix paràgraf que
// `textArrendataris`, però amb una coma final i amb FALTA_INFO al lloc del número si falta el NIF. Els espais dels
// extrems formen part del valor: "Na " (primer) i " i Na " (segon). Sense persona, o sense nom ni cognoms, null.
export interface PartsArrendatari {
  tractament: string
  nom: string
  document: string
}

export function partsArrendatari(
  p: PersonaArrendataria | null,
  posicio: 1 | 2,
  idioma: Idioma
): PartsArrendatari | null {
  if (p === null) return null
  const nom = nomComplet(p)
  if (nom === '') return null
  const textos = TEXTOS[idioma]
  const tractament = textTractament(p.tractament, textos)
  return {
    tractament: posicio === 1 ? `${tractament} ` : ` ${textos.conjuncio} ${tractament} `,
    nom,
    document: `, ${textos.majorEdat}, ${textos.document} ${net(p.nif) ?? FALTA_INFO},`
  }
}

export interface Superficies {
  util: number | null
  total: number | null
  pati: number | null
}

// Les superfícies de l'immoble per a les cartes: "útil de 56,00 m2 de vivenda i un pati de 12,50 m2". Sense superfície
// útil (nul·la o 0), la total i sense "útil" ("de 80,50 m2 de vivenda"); sense pati (nul o 0), sense la segona part.
// Sense cap de les dues superfícies, null. Els números, com les columnes `_text` (`textDecimal`).
export function textSuperficies(s: Superficies, idioma: Idioma): string | null {
  const textos = TEXTOS[idioma]
  const positiu = (v: number | null): v is number => v !== null && v > 0
  const util = positiu(s.util)
  const vivenda = util ? s.util : positiu(s.total) ? s.total : null
  if (vivenda === null) return null
  const text = `${util ? `${textos.util} ` : ''}${textos.de} ${textDecimal(vivenda)} m2 ${textos.vivenda}`
  return positiu(s.pati)
    ? `${text} ${textos.conjuncio} ${textos.pati} ${textDecimal(s.pati)} m2`
    : text
}

// Text de representació per defecte, o null si no n'hi ha. Només en té un propietari d'un immoble que en té més d'un
// ("en nom propi i en representació de"); un representant, mai. El fan servir el formulari del contracte (vegeu
// `textRepresentacioProposat`) i l'exportació per a les cartes (si el contracte no té text).
export function textRepresentacioPerDefecte(
  tipus: TipusSignant,
  nombrePropietaris: number,
  idioma: Idioma
): string | null {
  return tipus === 'propietari' && representacioObligatoria(tipus, nombrePropietaris)
    ? TEXTOS[idioma].representacioPropietari
    : null
}

// Un signant, amb el que cal per proposar-ne el text de representació. `textos`: els de les relacions del representant
// amb els propietaris de l'immoble, en l'ordre d'aquests propietaris.
export type SignantProposta =
  { tipus: 'propietari' } | { tipus: 'representant'; textos: readonly string[] }

// Text de representació que es proposa per a un signant al formulari del contracte, o null si no n'hi ha cap. Per a un
// propietari, el per defecte; per a un representant, els textos de les seves relacions, un per línia (dos d'idèntics,
// una sola vegada).
export function textRepresentacioProposat(
  signant: SignantProposta,
  nombrePropietaris: number,
  idioma: Idioma
): string | null {
  if (signant.tipus === 'propietari') {
    return textRepresentacioPerDefecte(signant.tipus, nombrePropietaris, idioma)
  }
  const textos = new Set(signant.textos.flatMap((x) => net(x) ?? []))
  return textos.size > 0 ? [...textos].join('\n') : null
}

// Text de representació en canviar de signant al formulari del contracte (sense signant nou, buit). Passa a ser el
// proposat per al signant nou (o buit, si no n'hi ha cap) si el text actual és buit o encara és el proposat per al
// signant anterior (no s'ha tocat); un text escrit o modificat per l'usuari es manté.
export function representacioEnCanviarSignant(
  text: string,
  anterior: SignantProposta | null,
  nou: SignantProposta | null,
  nombrePropietaris: number,
  idioma: Idioma
): string {
  if (nou === null) return ''
  const delAnterior =
    anterior === null ? null : textRepresentacioProposat(anterior, nombrePropietaris, idioma)
  if (text.trim() !== '' && text !== delAnterior) return text
  return textRepresentacioProposat(nou, nombrePropietaris, idioma) ?? ''
}

// Tractament per defecte d'una persona sense tractament ("En/Na", "Don/Doña"), el mateix que fa servir
// `textArrendataris`.
export function textSenseTractament(idioma: Idioma): string {
  return TEXTOS[idioma].senseTractament
}
