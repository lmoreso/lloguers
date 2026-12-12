import type {
  ColumnaIFilesExport,
  ContracteLlistat,
  FilaDades,
  Idioma,
  Immoble,
  Propietari,
  ValorExportacio
} from '../../../shared/tipus'
// import { adreca, nomSencer } from '../../../shared/utilitats'
import type { ParseKeys, TFunction } from 'i18next'
import { esTractament, formatIban } from '../../../shared/dadesPersona'
import { nomsInquilins1i2 } from './inquilins'
import { construirExportacio, errorsNomsCartes } from './exportacio'
import { netejarNomFitxer } from '../../../shared/formatExportacio'
import { textArrendataris } from '../../../shared/textContracte'
import type { PersonaArrendataria } from '../../../shared/textContracte'
import { adreca } from '../../../shared/utilitats'
import { SEPARADOR_NOM_FITXER } from './exportCartesRevisio'
import { faltaSignant } from './avisosContracte'
import type { DefColumna } from './exportacio'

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
// Al mode cartes, cada contracte surt en dues files (`destinatari`), i `idioma` és el de l'app (per a
// `arrendataris_text`); al mode usuari, tots dos són null.
interface FilaExportContracte {
  immoble: Immoble
  contracte: ContracteLlistat | null
  propietaris: readonly Propietari[]
  destinatari: Destinatari | null
  idioma: Idioma | null
}

// Les dues files de cada contracte al mode cartes, en aquest ordre. El valor surt traduït
// (`exportacio.destinataris.*`); el nom de la columna, `destinatari`, no.
const DESTINATARIS = ['arrendador', 'arrendatari'] as const
type Destinatari = (typeof DESTINATARIS)[number]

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
      titol: titolPropietari(n, 'propietaris.camps.tractament'),
      nom: `prop${n}_tractament`,
      tipus: 'text',
      valor: camp((p, t) => textTractament(p.tractament, t))
    },
    {
      titol: titolPropietari(n, 'contractes.signant.nomCognoms'),
      nom: `prop${n}_nom_complet`,
      tipus: 'text',
      valor: camp((p) => nomICognoms(p.nom, p.cognoms))
    },
    {
      titol: titolPropietari(n, 'propietaris.camps.nif'),
      nom: `prop${n}_nif`,
      tipus: 'text',
      valor: camp((p) => p.nif ?? null)
    },
    {
      titol: titolPropietari(n, 'propietaris.camps.domicili'),
      nom: `prop${n}_domicili`,
      tipus: 'text',
      valor: camp((p) => p.domicili ?? null)
    },
    {
      titol: titolPropietari(n, 'propietaris.camps.municipi'),
      nom: `prop${n}_municipi`,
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

function textDestinatari(f: FilaExportContracte, t: TFunction): string | null {
  return f.destinatari ? t(`exportacio.destinataris.${f.destinatari}`) : null
}

// Els inquilins d'un contracte, per a `textArrendataris` (el segon, només si n'hi ha).
function arrendataris(c: ContracteLlistat): PersonaArrendataria[] {
  const llista: PersonaArrendataria[] = [
    {
      nom: c.inquili_nom,
      cognoms: c.inquili_cognoms,
      nif: c.inquili1_nif,
      tractament: c.inquili1_tractament
    }
  ]
  if (c.id_inquili_2 !== null) {
    llista.push({
      nom: c.inquili2_nom,
      cognoms: c.inquili2_cognoms,
      nif: c.inquili2_nif,
      tractament: c.inquili2_tractament
    })
  }
  return llista
}

const PREFIX_NOM_FITXER = 'contractes' // fix: no es tradueix
const LLARGADA_NOM_FITXER = 120 // la mateixa que talla `netejarNomFitxer`

// Talla un text a `maxim` caràcters (sense partir cap caràcter) i en treu els espais del final.
function tallar(text: string, maxim: number): string {
  let resultat = ''
  for (const caracter of text) {
    if (resultat.length + caracter.length > maxim) break
    resultat += caracter
  }
  return resultat.trimEnd()
}

// Nom per als documents de la combinació, únic a tot el fitxer (l'id del contracte i el destinatari no es repeteixen):
// contractes_<id>_<nom i cognoms del primer inquilí>_<data d'inici>_<destinatari>; sense nom ni cognoms,
// contractes_<id>_<data d'inici>_<destinatari>. Si és massa llarg, només es talla el nom de l'inquilí.
function nomFitxer(f: FilaExportContracte, t: TFunction): string | null {
  const c = f.contracte
  const destinatari = textDestinatari(f, t)
  if (!c || destinatari === null) return null
  const S = SEPARADOR_NOM_FITXER
  const inici = netejarNomFitxer([PREFIX_NOM_FITXER, String(c.id)].join(S), PREFIX_NOM_FITXER)
  const final = netejarNomFitxer([c.data_inici, destinatari].join(S), destinatari)
  const espai = LLARGADA_NOM_FITXER - inici.length - final.length - 2 * S.length
  const inquili = tallar(
    netejarNomFitxer(nomICognoms(c.inquili_nom, c.inquili_cognoms) ?? '', ''),
    espai
  )
  return [inici, inquili, final].filter(Boolean).join(S)
}

// Les columnes de l'exportació de Contractes, per als dos modes (vegeu `exportacio.ts`). Guarda claus d'i18n i
// càlculs, no textos traduïts.
//
// El mode cartes està pensat per a la combinació de correspondència del contracte, i per això difereix del mode
// usuari:
// - Noms curts, amb un prefix per grup, perquè siguin fàcils de trobar a la llista de camps del Writer: `im_`
//   (immoble), `inq1_` / `inq2_` (inquilins), `ct_` (contracte), `sig_` (signant) i `prop<n>_` (propietaris).
//   `destinatari`, `nom_fitxer`, `immoble_adreca`, `inquilins_noms`, `arrendataris_text`, `signant_tipus`,
//   `representacio_text`, `iban_arrendador` i `nombre_propietaris` no porten prefix.
// - Només hi surten els camps que fan falta per redactar el contracte. Els altres tenen el `nom` comentat: surten
//   només al mode usuari. Per afegir-ne un a les cartes, n'hi ha prou amb descomentar-lo (amb el prefix del grup).
// - Algunes columnes surten en un altre lloc o en una altra forma que al mode usuari: l'adreça sencera en lloc de
//   via, número, pis i porta; el nom complet dels inquilins en lloc de nom i cognoms; i les superfícies juntes
//   (`im_superficie_util` es defineix dues vegades, una per mode).
// Els noms del mode cartes són els que fan servir les plantilles: si se'n canvia un, la plantilla perd el camp.
export const COLUMNES_CONTRACTES: DefColumna<FilaExportContracte>[] = [
  // Només mode cartes: a qui va la carta (arrendador / arrendatari, traduït).
  { nom: 'destinatari', tipus: 'text', valor: (f, t) => textDestinatari(f, t) },

  // Només mode cartes: nom per als documents de la combinació (únic a tot el fitxer).
  { nom: 'nom_fitxer', tipus: 'text', valor: (f, t) => nomFitxer(f, t) },

  // IMMOBLE
  { titol: 'immobles.camps.id', tipus: 'numero', /* nom: 'immoble_id', */ valor: im('id') },
  { titol: 'immobles.camps.via', tipus: 'text', /* nom: 'immoble_via',  */ valor: im('via') },
  {
    titol: 'immobles.camps.numVia',
    tipus: 'text',
    /* nom: 'immoble_num_via', */
    valor: im('num_via')
  },
  { titol: 'immobles.camps.pis', tipus: 'text', /* nom: 'immoble_pis', */ valor: im('pis') },
  { titol: 'immobles.camps.porta', tipus: 'text', /* nom: 'immoble_porta', */ valor: im('porta') },
  // Només mode cartes.
  { nom: 'immoble_adreca', tipus: 'text', valor: ({ immoble }) => adreca(immoble) },
  {
    titol: 'immobles.camps.codiPostal',
    tipus: 'text',
    nom: 'im_codi_postal',
    valor: im('codi_postal')
  },
  {
    titol: 'immobles.camps.localitat',
    tipus: 'text',
    nom: 'im_localitat',
    valor: im('localitat')
  },
  {
    titol: 'immobles.camps.provincia',
    tipus: 'text',
    nom: 'im_provincia',
    valor: im('provincia')
  },
  {
    titol: 'immobles.camps.refCatastral',
    tipus: 'text',
    nom: 'im_ref_catastral',
    valor: im('ref_catastral')
  },
  {
    titol: 'immobles.camps.superficie',
    tipus: 'decimal',
    nom: 'im_superficie_m2',
    valor: im('superficie_m2')
  },
  // Només mode cartes: la superfície útil de la cèdula, al costat de les altres superfícies. Al mode usuari surt
  // amb la cèdula (definició de més avall, sense `nom`).
  {
    /* titol: compost('immobles.seccions.cedula', 'immobles.camps.superficieUtil'), */
    tipus: 'decimal',
    nom: 'im_superficie_util',
    valor: im('ced_hab_superficie_util')
  },
  {
    titol: 'immobles.camps.superficiePati',
    tipus: 'decimal',
    nom: 'im_superficie_pati',
    valor: im('superficie_pati')
  },
  {
    titol: 'immobles.camps.superficieLlocsComuns',
    tipus: 'decimal',
    /* nom: 'immoble_superficie_llocs_comuns', */
    valor: im('superficie_llocs_comuns')
  },
  {
    titol: 'immobles.camps.percentatgeFinca',
    tipus: 'decimal',
    /* nom: 'immoble_percentatge_finca', */
    valor: im('percentatge_finca')
  },
  {
    titol: compost('immobles.seccions.certificat', 'immobles.camps.registre'),
    tipus: 'text',
    /* nom: 'immoble_cert_en_reg', */
    valor: im('cert_en_reg')
  },
  {
    titol: compost('immobles.seccions.certificat', 'immobles.camps.classe'),
    tipus: 'text',
    nom: 'im_cert_en_class',
    valor: im('cert_en_class')
  },
  {
    titol: compost('immobles.seccions.certificat', 'immobles.camps.data'),
    tipus: 'data',
    nom: 'im_cert_en_data',
    valor: im('cert_en_data')
  },
  {
    titol: compost('immobles.seccions.certificat', 'immobles.camps.caducitat'),
    tipus: 'data',
    /* nom: 'immoble_cert_en_caduc', */
    valor: im('cert_en_caduc')
  },
  {
    titol: compost('immobles.seccions.cedula', 'immobles.camps.registre'),
    tipus: 'text',
    nom: 'im_ced_hab_reg',
    valor: im('ced_hab_reg')
  },
  {
    titol: compost('immobles.seccions.cedula', 'immobles.camps.data'),
    tipus: 'data',
    nom: 'im_ced_hab_data',
    valor: im('ced_hab_data')
  },
  {
    titol: compost('immobles.seccions.cedula', 'immobles.camps.caducitat'),
    tipus: 'data',
    /* nom: 'immoble_ced_hab_caduc', */
    valor: im('ced_hab_caduc')
  },
  // Només mode usuari: al mode cartes, `im_superficie_util` surt amb les altres superfícies (més amunt).
  {
    titol: compost('immobles.seccions.cedula', 'immobles.camps.superficieUtil'),
    tipus: 'decimal',
    /* nom: 'im_superficie_util', */
    valor: im('ced_hab_superficie_util')
  },
  {
    titol: 'immobles.camps.valCadastralTotal',
    tipus: 'moneda',
    /* nom: 'immoble_val_cadastral_total', */
    valor: im('val_cadastral_total')
  },
  {
    titol: 'immobles.camps.valCadastralConstr',
    tipus: 'moneda',
    /* nom: 'immoble_val_cadastral_constr', */
    valor: im('val_cadastral_constr')
  },
  {
    titol: 'immobles.camps.anyConstruccio',
    tipus: 'numero',
    /* nom: 'immoble_any_construccio', */
    valor: im('any_construccio')
  },
  {
    titol: 'immobles.camps.dataCompra',
    tipus: 'data',
    /* nom: 'immoble_data_compra', */
    valor: im('data_compra')
  },
  {
    titol: 'immobles.camps.valorCompra',
    tipus: 'moneda',
    /* nom: 'immoble_valor_compra', */
    valor: im('valor_compra')
  },

  // INQUILÍ 1
  {
    titol: compost('immobles.inquili1', 'inquilins.camps.tractament'),
    nom: 'inq1_tractament',
    tipus: 'text',
    valor: (f, t) => textTractament(f.contracte?.inquili1_tractament ?? null, t)
  },
  {
    titol: compost('immobles.inquili1', 'inquilins.camps.nom'),
    tipus: 'text',
    /* nom: 'inquili_nom', */
    valor: ct('inquili_nom')
  },
  {
    titol: compost('immobles.inquili1', 'inquilins.camps.cognoms'),
    tipus: 'text',
    /* nom: 'inquili_cognoms', */
    valor: ct('inquili_cognoms')
  },
  // Només mode cartes: nom i cognoms.
  {
    nom: 'inq1_nom_complet',
    tipus: 'text',
    valor: ({ contracte: c }) => (c ? nomICognoms(c.inquili_nom, c.inquili_cognoms) : null)
  },
  {
    titol: compost('immobles.inquili1', 'inquilins.camps.nif'),
    tipus: 'text',
    nom: 'inq1_nif',
    valor: ct('inquili1_nif')
  },
  {
    titol: compost('immobles.inquili1', 'inquilins.camps.telefon'),
    tipus: 'text',
    nom: 'inq1_telefon',
    valor: ct('inquili1_telefon')
  },

  // INQUILÍ 2
  {
    titol: compost('immobles.inquili2', 'inquilins.camps.tractament'),
    nom: 'inq2_tractament',
    tipus: 'text',
    valor: (f, t) => textTractament(f.contracte?.inquili2_tractament ?? null, t)
  },
  {
    titol: compost('immobles.inquili2', 'inquilins.camps.nom'),
    tipus: 'text',
    /* nom: 'inquili2_nom', */
    valor: ct('inquili2_nom')
  },
  {
    titol: compost('immobles.inquili2', 'inquilins.camps.cognoms'),
    tipus: 'text',
    /* nom: 'inquili2_cognoms', */
    valor: ct('inquili2_cognoms')
  },
  // Només mode cartes (buit si no hi ha segon inquilí).
  {
    nom: 'inq2_nom_complet',
    tipus: 'text',
    valor: ({ contracte: c }) =>
      c && c.id_inquili_2 !== null ? nomICognoms(c.inquili2_nom, c.inquili2_cognoms) : null
  },
  {
    titol: compost('immobles.inquili2', 'inquilins.camps.nif'),
    tipus: 'text',
    nom: 'inq2_nif',
    valor: ct('inquili2_nif')
  },
  {
    titol: compost('immobles.inquili2', 'inquilins.camps.telefon'),
    tipus: 'text',
    nom: 'inq2_telefon',
    valor: ct('inquili2_telefon')
  },
  {
    titol: 'contractes.camps.inquilins',
    nom: 'inquilins_noms',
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
  // Només mode cartes: la part dels arrendataris, en l'idioma de l'app.
  {
    nom: 'arrendataris_text',
    tipus: 'text',
    valor: ({ contracte: c, idioma }) =>
      c && idioma ? textArrendataris(arrendataris(c), idioma) : null
  },

  // CONTRACTE
  {
    titol: (t) => t('immobles.camps.id') + ' - ' + t('contractes.titol'),
    tipus: 'numero',
    /* nom: 'id_contracte', */
    valor: ct('id')
  },
  { titol: 'contractes.camps.immoble', tipus: 'numero', valor: ct('id_inmoble') },
  {
    titol: (t) => t('contractes.camps.inquili') + ' 1 - ID',
    tipus: 'numero',
    /* nom: 'id_inquili', */
    valor: ct('id_inquili')
  },
  {
    titol: (t) => t('contractes.camps.inquili') + ' 2 - ID',
    tipus: 'numero',
    /* nom: 'id_inquili_2', */
    valor: ct('id_inquili_2')
  },
  {
    titol: 'contractes.camps.dataInici',
    tipus: 'data',
    nom: 'ct_data_inici',
    valor: ct('data_inici')
  },
  { titol: 'contractes.camps.dataFi', tipus: 'data', nom: 'ct_data_fi', valor: ct('data_fi') },
  {
    titol: 'contractes.camps.motiuFi',
    /* nom: 'ct_motiu_fi', */
    tipus: 'text',
    valor: ({ contracte: c }, t) => (c?.motiu_fi ? t(`contractes.motiusFi.${c.motiu_fi}`) : null)
  },
  {
    titol: 'contractes.camps.dFiPrevista',
    tipus: 'data',
    /* nom: 'd_fi_prevista', */
    valor: ct('d_fi_prevista')
  },
  {
    titol: 'contractes.camps.lloguerInicial',
    tipus: 'moneda',
    nom: 'ct_lloguer_ini',
    valor: ct('lloguer_inicial')
  },
  {
    titol: 'contractes.camps.lloguerActual',
    tipus: 'moneda',
    /* nom: 'lloguer_actual', */
    valor: ct('lloguer_actual')
  },
  {
    titol: 'contractes.camps.dataUltimaRevisio',
    tipus: 'data',
    /* nom: 'data_ultima_revisio', */
    valor: ct('data_ultima_revisio')
  },
  {
    titol: 'contractes.camps.fiancaImport',
    tipus: 'moneda',
    nom: 'ct_fianca_import',
    valor: ct('fianca_import')
  },
  {
    titol: 'contractes.camps.fiancaAdicional',
    tipus: 'moneda',
    nom: 'ct_fianca_adicional',
    valor: ct('fianca_adicional')
  },
  {
    titol: 'contractes.camps.fiancaNc',
    tipus: 'text',
    /* nom: 'fianca_nc', */ valor: ct('fianca_nc')
  },
  {
    titol: 'contractes.camps.fiancaDataModel2',
    tipus: 'data',
    /* nom: 'fianca_data_model2', */
    valor: ct('fianca_data_model2')
  },
  {
    titol: 'contractes.camps.fiancaDataIngres',
    tipus: 'data',
    /* nom: 'fianca_data_ingres', */
    valor: ct('fianca_data_ingres')
  },
  {
    titol: 'contractes.camps.fiancaDataNotificacio',
    tipus: 'data',
    /* nom: 'fianca_data_notificacio', */
    valor: ct('fianca_data_notificacio')
  },
  {
    titol: 'contractes.camps.fiancaNumRegistre',
    tipus: 'text',
    /* nom: 'fianca_num_registre', */
    valor: ct('fianca_num_registre')
  },
  {
    titol: 'contractes.camps.fiancaComentari',
    tipus: 'text',
    /* nom: 'fianca_comentari', */
    valor: ct('fianca_comentari')
  },
  {
    titol: 'contractes.camps.devolucioNc',
    tipus: 'text',
    /* nom: 'devolucio_nc', */
    valor: ct('devolucio_nc')
  },
  {
    titol: 'contractes.camps.devolucioDataSollicitud',
    tipus: 'data',
    /* nom: 'devolucio_data_sollicitud', */
    valor: ct('devolucio_data_sollicitud')
  },
  {
    titol: 'contractes.camps.devolucioDataCobrament',
    tipus: 'data',
    /* nom: 'devolucio_data_cobrament', */
    valor: ct('devolucio_data_cobrament')
  },
  {
    titol: 'contractes.camps.importARetornar',
    tipus: 'moneda',
    /* nom: 'devolucio_import', */
    valor: ct('devolucio_import')
  },
  {
    titol: 'contractes.camps.justificacioImport',
    tipus: 'text',
    /* nom: 'devolucio_motiu', */
    valor: ct('devolucio_motiu')
  },
  {
    titol: 'contractes.camps.comentaris',
    tipus: 'text',
    /* nom: 'comentaris', */
    valor: ct('comentaris')
  },
  {
    titol: 'contractes.avisos.estatCaducitat.fi.literal',
    /* nom: 'caducitat_fi', */
    tipus: 'text',
    valor: ({ contracte: c }, t) =>
      !c || !c.caducitat_fi ? null : t(`contractes.avisos.estatCaducitat.fi.${c.caducitat_fi}`)
  },
  {
    titol: 'contractes.avisos.estatCaducitat.revisio.literal',
    /* nom: 'caducitat_revisio', */
    tipus: 'text',
    valor: ({ contracte: c }, t) =>
      !c || !c.caducitat_revisio
        ? null
        : t(`contractes.avisos.estatCaducitat.revisio.${c.caducitat_revisio}`)
  },

  // SIGNANT I COBRAMENT
  {
    titol: compost('contractes.camps.signant', 'contractes.signant.tipus'),
    nom: 'signant_tipus',
    tipus: 'text',
    valor: ({ contracte: c }, t) => textTipusSignant(c, t)
  },
  {
    titol: compost('contractes.camps.signant', 'contractes.signant.nomCognoms'),
    nom: 'sig_nom_complet',
    tipus: 'text',
    valor: ({ contracte: c }, t) =>
      textTipusSignant(c, t) === null
        ? null
        : nomICognoms(c?.signant_nom ?? null, c?.signant_cognoms ?? null)
  },
  // Només mode cartes: altres dades del signant (propietari o representant).
  { nom: 'sig_nif', tipus: 'text', valor: ct('signant_nif') },
  {
    nom: 'sig_tractament',
    tipus: 'text',
    valor: ({ contracte: c }, t) => textTractament(c?.signant_tractament ?? null, t)
  },
  { nom: 'sig_domicili', tipus: 'text', valor: ct('signant_domicili') },
  { nom: 'sig_municipi', tipus: 'text', valor: ct('signant_municipi') },
  {
    titol: 'contractes.camps.representacioText',
    tipus: 'text',
    nom: 'representacio_text',
    valor: ct('representacio_text')
  },
  {
    titol: 'contractes.camps.ibanArrendador',
    nom: 'iban_arrendador',
    tipus: 'text',
    valor: ({ contracte: c }) => (c?.iban_arrendador ? formatIban(c.iban_arrendador) : null)
  },

  // PROPIETARIS (fins a MAX_PROPIETARIS). Només mode cartes: quants n'hi ha en total (encara que en surtin menys).
  { nom: 'nombre_propietaris', tipus: 'numero', valor: ({ propietaris }) => propietaris.length },
  ...Array.from({ length: MAX_PROPIETARIS }, (_, k) => columnesPropietari(k + 1)).flat()
]

// En desenvolupament, es comproven els noms fixos en carregar el mòdul.
if (import.meta.env.DEV) {
  for (const error of errorsNomsCartes(COLUMNES_CONTRACTES)) console.assert(false, error)
}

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
    propietaris: propietaris.get(immoble.id) ?? [],
    destinatari: null,
    idioma: null
  }))
  return construirExportacio(COLUMNES_CONTRACTES, files, 'usuari', t)
}

export interface CartesContractes {
  exportacio: ColumnaIFilesExport
  exportats: number // contractes exportats (cadascun en dues files)
  saltats: FilaDades[] // contractes que no s'exporten (`faltaSignant`)
}

/**
 * Exportació per a les cartes: columnes de nom fix, amb els `_text`. Per a cada contracte visible, una fila
 * d'arrendador i just després una d'arrendatari; els immobles sense contracte no en generen cap. Els contractes
 * que necessiten signant i no en tenen se salten (vegeu `faltaSignant`), tret que `saltarSenseSignant` sigui fals
 * (exportació d'un sol contracte, que ja ha avisat l'usuari): llavors s'exporten amb les columnes del signant buides.
 */
export function DadesCartesContractes(
  dades: FilaDades[],
  t: TFunction,
  propietaris: ReadonlyMap<number, readonly Propietari[]>,
  idioma: Idioma,
  { saltarSenseSignant = true }: { saltarSenseSignant?: boolean } = {}
): CartesContractes {
  const files: FilaExportContracte[] = []
  const saltats: FilaDades[] = []
  let exportats = 0
  for (const fila of dades) {
    const { immoble, contracte } = fila
    if (!contracte) continue
    if (saltarSenseSignant && faltaSignant(contracte)) {
      saltats.push(fila)
      continue
    }
    const delImmoble = propietaris.get(immoble.id) ?? []
    exportats++
    for (const destinatari of DESTINATARIS) {
      files.push({ immoble, contracte, propietaris: delImmoble, destinatari, idioma })
    }
  }
  return {
    exportacio: construirExportacio(COLUMNES_CONTRACTES, files, 'cartes', t),
    exportats,
    saltats
  }
}
