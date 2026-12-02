import { avisos } from './avisosContracte'
import { conteTotesLesParaules } from './text'
import type { ConfigObtinguda, FilaDades, ImmobleAmbContractes } from '../../../shared/tipus'

export type EstatContracte = 'senseContracte' | 'vigent' | 'futur' | 'tancat'

export const ESTATS_CONTRACTE: EstatContracte[] = ['senseContracte', 'vigent', 'futur', 'tancat']

// Els filtres de la pantalla "Contractes". Dins de cada grup de tria múltiple val qualsevol de les opcions triades;
// entre filtres, una fila ha de passar-los tots. Els dos interruptors són "tot o res": activat, només es veuen les
// files amb l'avís corresponent (passat o pròxim), amb la mateixa lògica que les etiquetes d'avís.
export interface Filtres {
  estats: EstatContracte[]
  municipis: string[]
  inquilins: string
  fiPrevista: boolean
  revisio: boolean
}

export const filtresBuits = (): Filtres => ({
  estats: [],
  municipis: [],
  inquilins: '',
  fiPrevista: false,
  revisio: false
})

export const hiHaFiltres = (f: Filtres): boolean =>
  f.estats.length > 0 ||
  f.municipis.length > 0 ||
  f.inquilins.trim() !== '' ||
  f.fiPrevista ||
  f.revisio

// Els filtres es guarden en memòria mentre l'app és oberta: sobreviuen a anar i tornar entre pantalles (la vista es
// torna a muntar) i es perden en tancar l'app.
let guardats: Filtres = filtresBuits()
export const llegirFiltresGuardats = (): Filtres => guardats
export const desarFiltres = (f: Filtres): void => {
  guardats = f
}

// La vista de la pantalla "Contractes": quins contractes de cada immoble surten, abans d'aplicar els filtres.
// - en curs: sense data de fi, o amb data de fi d'avui o posterior (inclou els que encara no han començat);
// - més recent: el de data d'inici més alta (en empat, l'id més alt), encara que sigui futur.
// 'recentsIVigents' (en curs + el més recent) és el mateix criteri que `contractes.ultims` del Main.
export type VistaContractes = 'recentsIVigents' | 'recents' | 'vigents' | 'tots'

export const VISTES_CONTRACTES: VistaContractes[] = [
  'recentsIVigents',
  'recents',
  'vigents',
  'tots'
]

// Com els filtres, la vista triada es guarda en memòria mentre l'app és oberta. És independent dels filtres:
// "Netejar filtres" no la canvia.
let vistaGuardada: VistaContractes = 'recentsIVigents'
export const llegirVistaGuardada = (): VistaContractes => vistaGuardada
export const desarVista = (v: VistaContractes): void => {
  vistaGuardada = v
}

// Les files d'una vista. `dades` ha de portar, per a cada immoble, tots els seus contractes amb el més recent
// primer (com els dona `contractes.tots`); l'ordre es conserva. Els immobles sense contracte surten en totes les
// vistes tret de 'vigents'. `avui` és ISO AAAA-MM-DD en hora local.
export function filesDeLaVista(
  dades: ImmobleAmbContractes[],
  vista: VistaContractes,
  avui: string
): FilaDades[] {
  return dades.flatMap<FilaDades>(({ immoble, contractes }) => {
    if (contractes.length === 0) {
      return vista === 'vigents' ? [] : [{ immoble, contracte: null }]
    }
    const triats = contractes.filter((c, index) => {
      const enCurs = c.data_fi === null || c.data_fi >= avui
      const mesRecent = index === 0
      switch (vista) {
        case 'recentsIVigents':
          return enCurs || mesRecent
        case 'recents':
          return mesRecent
        case 'vigents':
          return enCurs
        case 'tots':
          return true
      }
    })
    return triats.map((contracte) => ({ immoble, contracte }))
  })
}

// Els estats d'una fila. Un contracte pot tenir-ne dos: vigent (sense data de fi) i futur (encara no ha començat).
// `avui` és ISO AAAA-MM-DD en hora local.
export function estatsDeLaFila(fila: FilaDades, avui: string): EstatContracte[] {
  const c = fila.contracte
  if (c === null) return ['senseContracte']
  const estats: EstatContracte[] = [c.data_fi === null ? 'vigent' : 'tancat']
  if (c.data_inici > avui) estats.push('futur')
  return estats
}

// Totes les paraules de la cerca han de ser al nom o als cognoms d'algun dels dos inquilins.
function passaInquilins(fila: FilaDades, cerca: string): boolean {
  if (cerca.trim() === '') return true
  const c = fila.contracte
  if (c === null) return false
  const noms = [c.inquili_nom, c.inquili_cognoms, c.inquili2_nom, c.inquili2_cognoms]
    .filter(Boolean)
    .join(' ')
  return conteTotesLesParaules(noms, cerca)
}

// `config` porta els terminis dels avisos dels contractes: els mateixos que fan servir les etiquetes.
export function passaFiltres(
  fila: FilaDades,
  f: Filtres,
  avui: string,
  config: ConfigObtinguda
): boolean {
  if (f.estats.length > 0 && !estatsDeLaFila(fila, avui).some((e) => f.estats.includes(e))) {
    return false
  }
  if (f.municipis.length > 0 && !f.municipis.includes(fila.immoble.localitat)) return false
  if (!passaInquilins(fila, f.inquilins)) return false

  // Avisos del contracte (només els vigents en tenen: un tancat o una fila sense contracte no passa mai).
  if (f.fiPrevista || f.revisio) {
    const c = fila.contracte
    const delContracte = c === null ? [] : avisos(c, config)
    if (f.fiPrevista && !delContracte.some((a) => a.clau === 'fi')) return false
    if (f.revisio && !delContracte.some((a) => a.clau === 'revisio')) return false
  }
  return true
}
