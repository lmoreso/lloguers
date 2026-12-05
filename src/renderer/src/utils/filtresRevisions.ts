import dayjs from 'dayjs'
import { aniversariRevisio } from './caducitat'
import { estatRevisio } from './avisosContracte'
import { conteTotesLesParaules } from './text'
import type {
  ConfigObtinguda,
  ContracteLlistat,
  EstatCaducitat,
  Immoble,
  ImmobleAmbContractes,
  RevisioLlistat
} from '../../../shared/tipus'

// L'opció de la pantalla "Revisions de lloguer": el circuit de la feina (Per fer -> Cartes pendents -> Enviades) i
// totes les revisions.
export type EstatRevisions = 'perFer' | 'pendents' | 'enviades' | 'totes'

export const ESTATS_REVISIONS: EstatRevisions[] = ['perFer', 'pendents', 'enviades', 'totes']

// Els filtres de la pantalla. El rang (dates ISO, tots dos inclosos i opcionals) és sempre per la data d'efecte; a
// "Per fer", per la data prevista de la propera revisió.
export interface FiltresRevisions {
  estat: EstatRevisions
  desDe: string | null
  finsA: string | null
  inquilins: string
}

export const filtresRevisionsInicials = (): FiltresRevisions => ({
  estat: 'perFer',
  desDe: null,
  finsA: null,
  inquilins: ''
})

// Es guarden en memòria mentre l'app és oberta: sobreviuen a anar i tornar entre pantalles i es perden en tancar l'app.
let guardats: FiltresRevisions = filtresRevisionsInicials()
export const llegirFiltresRevisionsGuardats = (): FiltresRevisions => guardats
export const desarFiltresRevisions = (f: FiltresRevisions): void => {
  guardats = f
}

// Una carta pendent: sense data d'enviament i amb un increment diferent de 0 (un lloguer congelat no porta carta).
export const esPendent = (r: RevisioLlistat): boolean =>
  r.data_enviament === null && Math.round(r.increment_aplicat * 100) !== 0

// Una fila de "Per fer": el contracte més recent d'un immoble, vigent i amb la revisió pròxima o passada.
export interface FilaPerFer {
  immoble: Immoble
  contracte: ContracteLlistat
  ultima: RevisioLlistat | null // null si el contracte no s'ha revisat mai
  dataPrevista: string // ISO: l'aniversari de l'última revisió
  estat: EstatCaducitat
}

const compararNoms = (a: string | null, b: string | null): number =>
  (a ?? '').localeCompare(b ?? '', 'ca', { sensitivity: 'base' })

// Les files de "Per fer". `dades` ha de portar els contractes de cada immoble amb el més recent primer (com els dona
// `contractes.tots`). El criteri és el de l'avís de revisió (`estatRevisio`). L'última revisió d'un contracte és la
// d'id més alt, com al Main. Ordre: la data prevista ascendent (primer les caducades) i, en empat, els cognoms i el nom.
export function filesPerFer(
  dades: ImmobleAmbContractes[],
  revisions: RevisioLlistat[],
  config: ConfigObtinguda
): FilaPerFer[] {
  const ultimes = new Map<number, RevisioLlistat>()
  for (const r of revisions) {
    const actual = ultimes.get(r.id_contracte)
    if (!actual || r.id_revisio > actual.id_revisio) ultimes.set(r.id_contracte, r)
  }
  const files: FilaPerFer[] = []
  for (const { immoble, contractes } of dades) {
    const c = contractes[0]
    if (!c || c.data_fi !== null) continue
    const estat = estatRevisio(c, config)
    if (estat === null) continue
    files.push({
      immoble,
      contracte: c,
      ultima: ultimes.get(c.id) ?? null,
      dataPrevista: aniversariRevisio(c.data_ultima_revisio),
      estat
    })
  }
  return files.sort(
    (a, b) =>
      (a.dataPrevista < b.dataPrevista ? -1 : a.dataPrevista > b.dataPrevista ? 1 : 0) ||
      compararNoms(a.contracte.inquili_cognoms, b.contracte.inquili_cognoms) ||
      compararNoms(a.contracte.inquili_nom, b.contracte.inquili_nom) ||
      a.contracte.id - b.contracte.id
  )
}

// Les revisions d'una opció. `revisions` ve ordenada pel Main (dia d'efecte, cognoms i nom); es conserva aquest
// ordre tret d'"Enviades", per data d'enviament descendent (en empat, l'ordre del Main).
export function revisionsDeLEstat(
  revisions: RevisioLlistat[],
  estat: Exclude<EstatRevisions, 'perFer'>
): RevisioLlistat[] {
  switch (estat) {
    case 'pendents':
      return revisions.filter(esPendent)
    case 'enviades':
      return revisions
        .filter((r) => r.data_enviament !== null)
        .sort((a, b) =>
          (a.data_enviament ?? '') < (b.data_enviament ?? '')
            ? 1
            : (a.data_enviament ?? '') > (b.data_enviament ?? '')
              ? -1
              : 0
        )
    case 'totes':
      return revisions
  }
}

// Un rang invers no s'aplica (el formulari en marca l'error).
export const rangInvers = (f: FiltresRevisions): boolean =>
  f.desDe !== null && f.finsA !== null && f.desDe > f.finsA

export function passaRang(data: string, f: FiltresRevisions): boolean {
  if (rangInvers(f)) return true
  if (f.desDe !== null && data < f.desDe) return false
  if (f.finsA !== null && data > f.finsA) return false
  return true
}

// Totes les paraules de la cerca han de ser al nom o als cognoms d'algun dels dos inquilins.
export function passaInquilins(noms: (string | null)[], cerca: string): boolean {
  return conteTotesLesParaules(noms.filter(Boolean).join(' '), cerca)
}

// El primer i l'últim dia del mes actual (0) o del vinent (1), en hora local.
export function rangDelMes(desplacament: 0 | 1): { desDe: string; finsA: string } {
  const mes = dayjs().add(desplacament, 'month')
  return {
    desDe: mes.startOf('month').format('YYYY-MM-DD'),
    finsA: mes.endOf('month').format('YYYY-MM-DD')
  }
}

// El rang per defecte d'"Enviades": del primer dia del mes actual a l'últim del mes vinent.
export function rangEnviades(): { desDe: string; finsA: string } {
  return { desDe: rangDelMes(0).desDe, finsA: rangDelMes(1).finsA }
}
