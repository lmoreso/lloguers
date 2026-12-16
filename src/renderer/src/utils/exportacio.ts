import type { ParseKeys, TFunction } from 'i18next'
import { FALTA_INFO, textData, textDecimal, textMoneda } from '../../../shared/formatExportacio'
import type {
  ColumnaExportacio,
  ColumnaIFilesExport,
  TipusColumnaExportacio,
  ValorExportacio
} from '../../../shared/tipus'

// Definició única de les columnes d'una exportació, per als dos modes (vegeu NOTES.md, "Exportació i cartes"):
// - mode usuari: les columnes amb `titol`, traduïdes, sense columnes `_text`;
// - mode cartes: les columnes amb `nom` (nom fix). Cada columna de tipus data, moneda o decimal genera, just després,
//   `<nom>_text` (o `nomText`) amb el valor formatat de manera fixa (`shared/formatExportacio.ts`).

export type TipusColumna = Exclude<TipusColumnaExportacio, 'boolean'>

export type ModeExportacio = 'usuari' | 'cartes'

// Els camps de T que es poden exportar tal qual (un valor simple, no un objecte).
type CampExportable<T> = {
  [K in keyof T]: T[K] extends ValorExportacio | undefined ? K : never
}[keyof T]

export interface DefColumna<T> {
  // Clau d'i18n, o funció per als títols compostos. Sense títol, la columna no surt al mode usuari.
  titol?: ParseKeys | ((t: TFunction) => string)
  // Nom fix. Sense nom, la columna no surt al mode cartes.
  nom?: string
  // Només si la columna `_text` no es diu `<nom>_text` (p. ex. increment_aplicat -> increment_text).
  nomText?: string
  tipus: TipusColumna
  // Un camp de la fila (comprovat per TypeScript) o un càlcul (rep també `t`, per als valors traduïts).
  valor: CampExportable<T> | ((fila: T, t: TFunction) => ValorExportacio)
  // Només mode cartes. Obligatòria (sempre, o segons la fila): sense valor, surt `FALTA_INFO`. Si la columna porta
  // `_text`, la marca va només a la `_text` i la columna crua queda buida (perquè no trenqui el tipus de cel·la).
  obligatoria?: boolean | ((fila: T) => boolean)
  // Només mode cartes: sense valor, la columna `_text` surt amb el 0 formatat ("0,00") en lloc de buida. La crua no
  // canvia (queda buida).
  zeroSiNul?: boolean
}

// Els tipus que porten columna `_text` al mode cartes, amb la funció que la formata.
const FORMAT_TEXT: Partial<Record<TipusColumna, (v: ValorExportacio) => string>> = {
  data: (v) => textData(typeof v === 'string' ? v : null),
  moneda: (v) => textMoneda(typeof v === 'number' ? v : null),
  decimal: (v) => textDecimal(typeof v === 'number' ? v : null)
}

// El nom de la columna `_text` d'una definició, o null si no en porta (sense nom, o tipus numero/text).
export function nomTextDe<T>(def: DefColumna<T>): string | null {
  if (def.nom === undefined || FORMAT_TEXT[def.tipus] === undefined) return null
  return def.nomText ?? `${def.nom}_text`
}

function valorDe<T>(def: DefColumna<T>, fila: T, t: TFunction): ValorExportacio {
  if (typeof def.valor === 'function') return def.valor(fila, t)
  return (fila[def.valor] as ValorExportacio | undefined) ?? null
}

// Sense valor: null, o un text buit o només d'espais. Un 0 és un valor (una fiança zero informada no és un buit).
function esBuit(v: ValorExportacio): boolean {
  return v === null || v === undefined || (typeof v === 'string' && v.trim() === '')
}

function esObligatoria<T>(def: DefColumna<T>, fila: T): boolean {
  return typeof def.obligatoria === 'function' ? def.obligatoria(fila) : def.obligatoria === true
}

// Les cel·les d'una columna al mode cartes: el valor i, si en porta, la `_text`. Hi aplica `obligatoria` i
// `zeroSiNul`.
function cellesCartes<T>(def: DefColumna<T>, fila: T, t: TFunction): ValorExportacio[] {
  const valor = valorDe(def, fila, t)
  const formatar = FORMAT_TEXT[def.tipus]
  const ambText = nomTextDe(def) !== null && formatar !== undefined
  const buit = esBuit(valor)
  if (!ambText) return [buit && esObligatoria(def, fila) ? FALTA_INFO : valor]
  // Sense `obligatoria` ni `zeroSiNul` (o amb valor), exactament com sempre: el valor i el seu format.
  if (buit && esObligatoria(def, fila)) return [null, FALTA_INFO]
  if (buit && def.zeroSiNul) return [null, formatar(0)]
  return [valor, formatar(valor)]
}

function titolDe<T>(def: DefColumna<T>, t: TFunction): string {
  if (def.titol === undefined) return ''
  return typeof def.titol === 'function' ? def.titol(t) : t(def.titol)
}

// Tots els noms de les columnes del mode cartes, en ordre, amb els `_text` inclosos.
export function nomsCartes<T>(defs: DefColumna<T>[]): string[] {
  return defs.flatMap((d) => {
    if (d.nom === undefined) return []
    const text = nomTextDe(d)
    return text === null ? [d.nom] : [d.nom, text]
  })
}

export function construirExportacio<T>(
  defs: DefColumna<T>[],
  dades: T[],
  mode: ModeExportacio,
  t: TFunction
): ColumnaIFilesExport {
  if (mode === 'usuari') {
    const triades = defs.filter((d) => d.titol !== undefined)
    return {
      columnes: triades.map((d) => ({ titol: titolDe(d, t), tipus: d.tipus })),
      files: dades.map((fila) => triades.map((d) => valorDe(d, fila, t)))
    }
  }

  const triades = defs.filter((d) => d.nom !== undefined)
  const columnes: ColumnaExportacio[] = triades.flatMap((d) => {
    const columna: ColumnaExportacio = { titol: d.nom as string, tipus: d.tipus }
    const text = nomTextDe(d)
    return text === null ? [columna] : [columna, { titol: text, tipus: 'text' }]
  })
  const files = dades.map((fila) => triades.flatMap((d) => cellesCartes(d, fila, t)))
  return { columnes, files }
}

// Errors dels noms del mode cartes: forma `^[a-z][a-z0-9_]*$`, sense repetits, i cap `<nom>_text` igual a un altre
// nom (el Base reanomenaria la columna i la plantilla la perdria). Llista buida = tot correcte.
export function errorsNomsCartes<T>(defs: DefColumna<T>[]): string[] {
  const errors: string[] = []
  const noms = nomsCartes(defs)
  const vistos = new Set<string>()
  for (const nom of noms) {
    if (!/^[a-z][a-z0-9_]*$/.test(nom)) errors.push(`Nom de columna invàlid: ${nom}`)
    if (vistos.has(nom)) errors.push(`Nom de columna repetit: ${nom}`)
    vistos.add(nom)
  }
  return errors
}
