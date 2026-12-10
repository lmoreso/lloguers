import type {
  ColumnaIFilesExport,
  ContracteLlistat,
  FilaDades,
  Immoble,
  Propietari,
  ValorExportacio
} from '../../../shared/tipus'
// import { adreca, nomSencer } from '../../../shared/utilitats'
import type { ParseKeys, TFunction } from 'i18next'
import { esTractament, formatIban } from '../../../shared/dadesPersona'
import { nomsInquilins1i2 } from './inquilins'
import { construirExportacio } from './exportacio'
import type { DefColumna } from './exportacio'

/**
 * Dades necessàries per exportar un immoble amb el seu contracte i els dos inquilins.
 *

export function DadesExportacioResum(dades: FilaDades[], t: TFunction): ColumnaIFilesExport {
  // console.log('t rebut:', t, typeof t)

  const columnes: ColumnaExportacio[] = [
    { titol: t('immobles.seccions.adreca'), tipus: 'text' },
    { titol: t('contractes.camps.dataInici'), tipus: 'data' },
    { titol: t('contractes.camps.dataFi'), tipus: 'data' },
    { titol: t('contractes.camps.dFiPrevista'), tipus: 'data' },
    { titol: t('contractes.camps.inquili') + ' 1', tipus: 'text' },
    { titol: t('contractes.camps.inquili') + ' 2', tipus: 'text' },
    { titol: t('contractes.camps.lloguerActual'), tipus: 'moneda' },
    { titol: t('contractes.camps.dataUltimaRevisio'), tipus: 'data' }
  ]

  const filesExportades = dades.map(({ immoble, contracte: c }) => {
    return [
      adreca(immoble),
      c?.data_inici ?? null,
      c?.data_fi ?? null,
      c?.d_fi_prevista ?? null,
      c === null
        ? t('contractes.ultims.senseContracte')
        : nomSencer(c.inquili_nom!, c.inquili_cognoms!),
      c === null || c.id_inquili_2 === null
        ? null
        : nomSencer(c.inquili2_nom!, c.inquili2_cognoms!),
      c?.lloguer_actual ?? null,
      c?.data_ultima_revisio ?? null
    ]
  })

  return {
    columnes,
    files: filesExportades
  }
}
 */

// Tractament traduït amb les etiquetes del selector (En / Na; Don / Doña). Un valor desconegut surt buit, per no
// exportar mai una clau sense traduir.
function textTractament(tractament: string | null, t: TFunction): string | null {
  return esTractament(tractament) ? t(`comu.tractaments.${tractament}`) : null
}

// "Nom Cognoms" (retallats); buit si no hi ha cap dels dos.
function nomICognoms(nom: string | null, cognoms: string | null): string | null {
  const text = [nom?.trim(), cognoms?.trim()].filter(Boolean).join(' ')
  return text === '' ? null : text
}

// Quants propietaris de cada immoble s'exporten (el de més percentatge primer). Si n'hi ha més, no surten.
const MAX_PROPIETARIS = 4

// Una fila de l'exportació de Contractes: l'immoble, el seu contracte (null si no en té) i els propietaris actuals de
// l'immoble, el de més percentatge primer.
interface FilaExportContracte {
  immoble: Immoble
  contracte: ContracteLlistat | null
  propietaris: readonly Propietari[]
}

// Els camps d'un tipus que es poden exportar tal qual (un valor simple).
type CampSimple<T> = {
  [K in keyof T]: T[K] extends ValorExportacio ? K : never
}[keyof T]

// Lectors per a les definicions: un camp de l'immoble, un camp del contracte (null sense contracte) o un camp del
// propietari número `n` (de 1 a MAX_PROPIETARIS; null si l'immoble no en té tants).
const im =
  (camp: CampSimple<Immoble>) =>
  (f: FilaExportContracte): ValorExportacio =>
    f.immoble[camp] ?? null
const ct =
  (camp: CampSimple<ContracteLlistat>) =>
  (f: FilaExportContracte): ValorExportacio =>
    f.contracte?.[camp] ?? null
const propietari = (f: FilaExportContracte, n: number): Propietari | undefined =>
  f.propietaris[n - 1]

// Títol compost "<grup> - <camp>".
const compost =
  (grup: ParseKeys, camp: ParseKeys) =>
  (t: TFunction): string =>
    `${t(grup)} - ${t(camp)}`

const titolPropietari =
  (n: number, camp: ParseKeys) =>
  (t: TFunction): string =>
    `${t('contractes.exportacio.propietari', { n })} - ${t(camp)}`

// Les cinc columnes de cada propietari (1 a MAX_PROPIETARIS).
function columnesPropietari(n: number): DefColumna<FilaExportContracte>[] {
  const camp =
    (llegir: (p: Propietari, t: TFunction) => ValorExportacio) =>
    (f: FilaExportContracte, t: TFunction): ValorExportacio => {
      const p = propietari(f, n)
      return p ? llegir(p, t) : null
    }
  return [
    {
      titol: titolPropietari(n, 'contractes.signant.nomCognoms'),
      tipus: 'text',
      valor: camp((p) => nomICognoms(p.nom, p.cognoms))
    },
    {
      titol: titolPropietari(n, 'propietaris.camps.nif'),
      tipus: 'text',
      valor: camp((p) => p.nif ?? null)
    },
    {
      titol: titolPropietari(n, 'propietaris.camps.tractament'),
      tipus: 'text',
      valor: camp((p, t) => textTractament(p.tractament, t))
    },
    {
      titol: titolPropietari(n, 'propietaris.camps.domicili'),
      tipus: 'text',
      valor: camp((p) => p.domicili ?? null)
    },
    {
      titol: titolPropietari(n, 'propietaris.camps.municipi'),
      tipus: 'text',
      valor: camp((p) => p.municipi ?? null)
    }
  ]
}

// Tipus de signant traduït (Propietari / Representant), o null sense signant.
function textTipusSignant(c: ContracteLlistat | null, t: TFunction): string | null {
  if (!c) return null
  if (c.signant_propietari !== null) return t('contractes.signant.tipusValor.propietari')
  if (c.signant_representant !== null) return t('contractes.signant.tipusValor.representant')
  return null
}

// Les columnes de l'exportació de Contractes, per als dos modes (vegeu `exportacio.ts`). Guarda claus d'i18n i
// càlculs, no textos traduïts.
export const COLUMNES_CONTRACTES: DefColumna<FilaExportContracte>[] = [
  // IMMOBLE
  { titol: 'immobles.camps.id', tipus: 'numero', valor: im('id') },
  { titol: 'immobles.camps.via', tipus: 'text', valor: im('via') },
  { titol: 'immobles.camps.numVia', tipus: 'text', valor: im('num_via') },
  { titol: 'immobles.camps.pis', tipus: 'text', valor: im('pis') },
  { titol: 'immobles.camps.porta', tipus: 'text', valor: im('porta') },
  { titol: 'immobles.camps.codiPostal', tipus: 'text', valor: im('codi_postal') },
  { titol: 'immobles.camps.localitat', tipus: 'text', valor: im('localitat') },
  { titol: 'immobles.camps.provincia', tipus: 'text', valor: im('provincia') },
  { titol: 'immobles.camps.refCatastral', tipus: 'text', valor: im('ref_catastral') },
  { titol: 'immobles.camps.superficie', tipus: 'decimal', valor: im('superficie_m2') },
  { titol: 'immobles.camps.superficiePati', tipus: 'decimal', valor: im('superficie_pati') },
  {
    titol: 'immobles.camps.superficieLlocsComuns',
    tipus: 'decimal',
    valor: im('superficie_llocs_comuns')
  },
  { titol: 'immobles.camps.percentatgeFinca', tipus: 'decimal', valor: im('percentatge_finca') },
  {
    titol: compost('immobles.seccions.certificat', 'immobles.camps.registre'),
    tipus: 'text',
    valor: im('cert_en_reg')
  },
  {
    titol: compost('immobles.seccions.certificat', 'immobles.camps.classe'),
    tipus: 'text',
    valor: im('cert_en_class')
  },
  {
    titol: compost('immobles.seccions.certificat', 'immobles.camps.data'),
    tipus: 'data',
    valor: im('cert_en_data')
  },
  {
    titol: compost('immobles.seccions.certificat', 'immobles.camps.caducitat'),
    tipus: 'data',
    valor: im('cert_en_caduc')
  },
  {
    titol: compost('immobles.seccions.cedula', 'immobles.camps.registre'),
    tipus: 'text',
    valor: im('ced_hab_reg')
  },
  {
    titol: compost('immobles.seccions.cedula', 'immobles.camps.data'),
    tipus: 'data',
    valor: im('ced_hab_data')
  },
  {
    titol: compost('immobles.seccions.cedula', 'immobles.camps.caducitat'),
    tipus: 'data',
    valor: im('ced_hab_caduc')
  },
  {
    titol: compost('immobles.seccions.cedula', 'immobles.camps.superficieUtil'),
    tipus: 'decimal',
    valor: im('ced_hab_superficie_util')
  },
  { titol: 'immobles.camps.valCadastralTotal', tipus: 'moneda', valor: im('val_cadastral_total') },
  {
    titol: 'immobles.camps.valCadastralConstr',
    tipus: 'moneda',
    valor: im('val_cadastral_constr')
  },
  { titol: 'immobles.camps.anyConstruccio', tipus: 'numero', valor: im('any_construccio') },
  { titol: 'immobles.camps.dataCompra', tipus: 'data', valor: im('data_compra') },
  { titol: 'immobles.camps.valorCompra', tipus: 'moneda', valor: im('valor_compra') },

  // INQUILÍ 1
  {
    titol: compost('immobles.inquili1', 'inquilins.camps.nom'),
    tipus: 'text',
    valor: ct('inquili_nom')
  },
  {
    titol: compost('immobles.inquili1', 'inquilins.camps.cognoms'),
    tipus: 'text',
    valor: ct('inquili_cognoms')
  },
  {
    titol: compost('immobles.inquili1', 'inquilins.camps.nif'),
    tipus: 'text',
    valor: ct('inquili1_nif')
  },
  {
    titol: compost('immobles.inquili1', 'inquilins.camps.telefon'),
    tipus: 'text',
    valor: ct('inquili1_telefon')
  },
  {
    titol: compost('immobles.inquili1', 'inquilins.camps.tractament'),
    tipus: 'text',
    valor: (f, t) => textTractament(f.contracte?.inquili1_tractament ?? null, t)
  },

  // INQUILÍ 2
  {
    titol: compost('immobles.inquili2', 'inquilins.camps.nom'),
    tipus: 'text',
    valor: ct('inquili2_nom')
  },
  {
    titol: compost('immobles.inquili2', 'inquilins.camps.cognoms'),
    tipus: 'text',
    valor: ct('inquili2_cognoms')
  },
  {
    titol: compost('immobles.inquili2', 'inquilins.camps.nif'),
    tipus: 'text',
    valor: ct('inquili2_nif')
  },
  {
    titol: compost('immobles.inquili2', 'inquilins.camps.telefon'),
    tipus: 'text',
    valor: ct('inquili2_telefon')
  },
  {
    titol: compost('immobles.inquili2', 'inquilins.camps.tractament'),
    tipus: 'text',
    valor: (f, t) => textTractament(f.contracte?.inquili2_tractament ?? null, t)
  },
  {
    titol: 'contractes.camps.inquilins',
    tipus: 'text',
    valor: ({ contracte: c }) =>
      !c
        ? null
        : nomsInquilins1i2(
            c.inquili_nom,
            c.inquili_cognoms,
            c.id_inquili_2 === null ? null : c.inquili2_nom,
            c.id_inquili_2 === null ? null : c.inquili2_cognoms
          )
  },

  // CONTRACTE
  {
    titol: (t) => t('immobles.camps.id') + ' - ' + t('contractes.titol'),
    tipus: 'numero',
    valor: ct('id')
  },
  { titol: 'contractes.camps.immoble', tipus: 'numero', valor: ct('id_inmoble') },
  {
    titol: (t) => t('contractes.camps.inquili') + ' 1 - ID',
    tipus: 'numero',
    valor: ct('id_inquili')
  },
  {
    titol: (t) => t('contractes.camps.inquili') + ' 2 - ID',
    tipus: 'numero',
    valor: ct('id_inquili_2')
  },
  { titol: 'contractes.camps.dataInici', tipus: 'data', valor: ct('data_inici') },
  { titol: 'contractes.camps.dataFi', tipus: 'data', valor: ct('data_fi') },
  {
    titol: 'contractes.camps.motiuFi',
    tipus: 'text',
    valor: ({ contracte: c }, t) => (c?.motiu_fi ? t(`contractes.motiusFi.${c.motiu_fi}`) : null)
  },
  { titol: 'contractes.camps.dFiPrevista', tipus: 'data', valor: ct('d_fi_prevista') },
  { titol: 'contractes.camps.lloguerInicial', tipus: 'moneda', valor: ct('lloguer_inicial') },
  { titol: 'contractes.camps.lloguerActual', tipus: 'moneda', valor: ct('lloguer_actual') },
  { titol: 'contractes.camps.dataUltimaRevisio', tipus: 'data', valor: ct('data_ultima_revisio') },
  { titol: 'contractes.camps.fiancaAdicional', tipus: 'moneda', valor: ct('fianca_adicional') },
  { titol: 'contractes.camps.fiancaImport', tipus: 'moneda', valor: ct('fianca_import') },
  { titol: 'contractes.camps.fiancaNc', tipus: 'text', valor: ct('fianca_nc') },
  { titol: 'contractes.camps.fiancaDataModel2', tipus: 'data', valor: ct('fianca_data_model2') },
  { titol: 'contractes.camps.fiancaDataIngres', tipus: 'data', valor: ct('fianca_data_ingres') },
  {
    titol: 'contractes.camps.fiancaDataNotificacio',
    tipus: 'data',
    valor: ct('fianca_data_notificacio')
  },
  { titol: 'contractes.camps.fiancaNumRegistre', tipus: 'text', valor: ct('fianca_num_registre') },
  { titol: 'contractes.camps.fiancaComentari', tipus: 'text', valor: ct('fianca_comentari') },
  { titol: 'contractes.camps.devolucioNc', tipus: 'text', valor: ct('devolucio_nc') },
  {
    titol: 'contractes.camps.devolucioDataSollicitud',
    tipus: 'data',
    valor: ct('devolucio_data_sollicitud')
  },
  {
    titol: 'contractes.camps.devolucioDataCobrament',
    tipus: 'data',
    valor: ct('devolucio_data_cobrament')
  },
  { titol: 'contractes.camps.importARetornar', tipus: 'moneda', valor: ct('devolucio_import') },
  { titol: 'contractes.camps.justificacioImport', tipus: 'text', valor: ct('devolucio_motiu') },
  { titol: 'contractes.camps.comentaris', tipus: 'text', valor: ct('comentaris') },
  {
    titol: 'contractes.avisos.estatCaducitat.fi.literal',
    tipus: 'text',
    valor: ({ contracte: c }, t) =>
      !c || !c.caducitat_fi ? null : t(`contractes.avisos.estatCaducitat.fi.${c.caducitat_fi}`)
  },
  {
    titol: 'contractes.avisos.estatCaducitat.revisio.literal',
    tipus: 'text',
    valor: ({ contracte: c }, t) =>
      !c || !c.caducitat_revisio
        ? null
        : t(`contractes.avisos.estatCaducitat.revisio.${c.caducitat_revisio}`)
  },

  // SIGNANT I COBRAMENT
  {
    titol: compost('contractes.camps.signant', 'contractes.signant.tipus'),
    tipus: 'text',
    valor: ({ contracte: c }, t) => textTipusSignant(c, t)
  },
  {
    titol: compost('contractes.camps.signant', 'contractes.signant.nomCognoms'),
    tipus: 'text',
    valor: ({ contracte: c }, t) =>
      textTipusSignant(c, t) === null
        ? null
        : nomICognoms(c?.signant_nom ?? null, c?.signant_cognoms ?? null)
  },
  { titol: 'contractes.camps.representacioText', tipus: 'text', valor: ct('representacio_text') },
  {
    titol: 'contractes.camps.ibanArrendador',
    tipus: 'text',
    valor: ({ contracte: c }) => (c?.iban_arrendador ? formatIban(c.iban_arrendador) : null)
  },

  // PROPIETARIS (fins a MAX_PROPIETARIS)
  ...Array.from({ length: MAX_PROPIETARIS }, (_, k) => columnesPropietari(k + 1)).flat()
]

/**
 * Exportació per a l'usuari (modal de format i diàleg del sistema): un immoble amb el seu contracte, els dos
 * inquilins i els propietaris. `propietaris`: els propietaris actuals de cada immoble (per id d'immoble), el de més
 * percentatge primer.
 */
export function DadesExportacioDetallades(
  dades: FilaDades[],
  t: TFunction,
  propietaris: ReadonlyMap<number, readonly Propietari[]>
): ColumnaIFilesExport {
  const files: FilaExportContracte[] = dades.map(({ immoble, contracte }) => ({
    immoble,
    contracte,
    propietaris: propietaris.get(immoble.id) ?? []
  }))
  return construirExportacio(COLUMNES_CONTRACTES, files, 'usuari', t)
}
