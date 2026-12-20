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
import { esTractament, formatIban, nomComplet } from '../../../shared/dadesPersona'
import { nomsInquilinsContracte } from './inquilins'
import { construirExportacio, errorsNomsCartes } from './exportacio'
import { netejarNomFitxer } from '../../../shared/formatExportacio'
import {
  partsArrendatari,
  textArrendataris,
  textRepresentacioPerDefecte,
  textSenseTractament,
  textSuperficies
} from '../../../shared/textContracte'
import type { TipusSignant } from '../../../shared/signant'
import type { PartsArrendatari, PersonaArrendataria } from '../../../shared/textContracte'
import { adreca } from '../../../shared/utilitats'
import { SEPARADOR_NOM_FITXER } from './exportCartesRevisio'
import { faltaSignant } from './avisosContracte'
import type { DefColumna } from './exportacio'

// Tractament traduït amb les etiquetes del selector (En / Na; Don / Doña). Un valor desconegut surt buit, per no
// exportar mai una clau sense traduir.
function textTractament(tractament: string | null, t: TFunction): string | null {
  return esTractament(tractament) ? t(`comu.tractaments.${tractament}`) : null
}

// "Nom Cognoms" (vegeu `nomComplet`), o null si no hi ha cap dels dos.
export function nomICognoms(nom: string | null, cognoms: string | null): string | null {
  return nomComplet({ nom, cognoms }) || null
}

// Tractament d'una persona per a les columnes `*_tractament`: el traduït. Al mode cartes (`idioma`), una persona amb
// nom o cognoms i sense tractament surt amb el per defecte ("En/Na", "Don/Doña"), com a `arrendataris_text`. Sense
// persona, buit.
function tractamentPersona(
  persona: { tractament: string | null; nom: string | null; cognoms: string | null } | null,
  idioma: Idioma | null,
  t: TFunction
): string | null {
  if (!persona) return null
  const text = textTractament(persona.tractament, t)
  if (text !== null || idioma === null || nomICognoms(persona.nom, persona.cognoms) === null) {
    return text
  }
  return textSenseTractament(idioma)
}

// Quants propietaris de cada immoble s'exporten (el de més percentatge primer). Si n'hi ha més, no surten.
const MAX_PROPIETARIS = 4

// Una fila de l'exportació de Contractes: l'immoble, el seu contracte (null si no en té) i els propietaris actuals de
// l'immoble, el de més percentatge primer.
// Al mode cartes, cada contracte surt en dues files (`destinatari`), `idioma` és el de l'app (per a
// `arrendataris_text` i el text de representació per defecte) i `signantPerDefecte` és cert (vegeu `signantDe`); al
// mode usuari, null, null i fals.
interface FilaExportContracte {
  immoble: Immoble
  contracte: ContracteLlistat | null
  propietaris: readonly Propietari[]
  destinatari: Destinatari | null
  idioma: Idioma | null
  signantPerDefecte: boolean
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
// Del primer propietari són obligatoris el nom, el NIF, el domicili i el municipi (no el tractament).
function columnesPropietari(n: number): DefColumna<FilaExportContracte>[] {
  const obligatoria = n === 1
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
      valor: (f, t) => tractamentPersona(propietari(f, n) ?? null, f.idioma, t)
    },
    {
      titol: titolPropietari(n, 'contractes.signant.nomCognoms'),
      nom: `prop${n}_nom_complet`,
      tipus: 'text',
      obligatoria,
      valor: camp((p) => nomICognoms(p.nom, p.cognoms))
    },
    {
      titol: titolPropietari(n, 'propietaris.camps.nif'),
      nom: `prop${n}_nif`,
      tipus: 'text',
      obligatoria,
      valor: camp((p) => p.nif ?? null)
    },
    {
      titol: titolPropietari(n, 'propietaris.camps.domicili'),
      nom: `prop${n}_domicili`,
      tipus: 'text',
      obligatoria,
      valor: camp((p) => p.domicili ?? null)
    },
    {
      titol: titolPropietari(n, 'propietaris.camps.municipi'),
      nom: `prop${n}_municipi`,
      tipus: 'text',
      obligatoria,
      valor: camp((p) => p.municipi ?? null)
    }
  ]
}

// Les dades del signant que s'exporten.
interface SignantExport {
  tipus: TipusSignant
  nom: string | null
  cognoms: string | null
  nif: string | null
  tractament: string | null
  domicili: string | null
  municipi: string | null
}

// El signant del contracte. Si no en té i la fila ho permet (`signantPerDefecte`, només al mode cartes), el primer
// propietari de l'immoble (el de més percentatge, el mateix de `prop1_*`). Sense contracte, o sense signant ni
// propietaris, null.
function signantDe(f: FilaExportContracte): SignantExport | null {
  const c = f.contracte
  if (!c) return null
  if (c.signant_propietari !== null || c.signant_representant !== null) {
    return {
      tipus: c.signant_propietari !== null ? 'propietari' : 'representant',
      nom: c.signant_nom,
      cognoms: c.signant_cognoms,
      nif: c.signant_nif,
      tractament: c.signant_tractament,
      domicili: c.signant_domicili,
      municipi: c.signant_municipi
    }
  }
  const p = f.signantPerDefecte ? f.propietaris[0] : undefined
  if (!p) return null
  return {
    tipus: 'propietari',
    nom: p.nom,
    cognoms: p.cognoms,
    nif: p.nif,
    tractament: p.tractament,
    domicili: p.domicili,
    municipi: p.municipi
  }
}

// Un camp del signant (null sense signant).
const sig =
  (camp: Exclude<keyof SignantExport, 'tipus'>) =>
  (f: FilaExportContracte): ValorExportacio =>
    signantDe(f)?.[camp] ?? null

// El text de representació: el del contracte. Al mode cartes, si és buit i el signant (real o el primer propietari)
// és un propietari d'un immoble amb més d'un, el text per defecte en l'idioma de l'app (vegeu
// `textRepresentacioPerDefecte`). Amb un representant no hi ha text per defecte: el de la relació amb el
// propietari només el proposa el formulari.
function representacio(f: FilaExportContracte): string | null {
  const text = f.contracte?.representacio_text ?? null
  if (f.idioma === null || (text !== null && text.trim() !== '')) return text
  const s = signantDe(f)
  if (s?.tipus !== 'propietari') return text
  return textRepresentacioPerDefecte(s.tipus, f.propietaris.length, f.idioma) ?? text
}

function textDestinatari(f: FilaExportContracte, t: TFunction): string | null {
  return f.destinatari ? t(`exportacio.destinataris.${f.destinatari}`) : null
}

// El contracte té segon inquilí (les seves columnes obligatòries només ho són llavors).
const teSegonInquili = ({ contracte: c }: FilaExportContracte): boolean =>
  c !== null && c.id_inquili_2 !== null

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

// Una peça d'un arrendatari (`arr1_*`, `arr2_*`), en l'idioma de l'app (només mode cartes). El primer, sense nom: null
// (la columna és obligatòria i hi surt FALTA_INFO). El segon, si no n'hi ha o no té nom: '' (mai no porta la marca).
const arr =
  (posicio: 1 | 2, camp: keyof PartsArrendatari) =>
  ({ contracte: c, idioma }: FilaExportContracte): ValorExportacio => {
    if (!c || !idioma) return null
    const parts = partsArrendatari(arrendataris(c)[posicio - 1] ?? null, posicio, idioma)
    return parts?.[camp] ?? (posicio === 1 ? null : '')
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
  {
    nom: 'immoble_adreca',
    tipus: 'text',
    obligatoria: true,
    valor: ({ immoble }) => adreca(immoble)
  },
  {
    titol: 'immobles.camps.codiPostal',
    tipus: 'text',
    nom: 'im_codi_postal',
    obligatoria: true,
    valor: im('codi_postal')
  },
  {
    titol: 'immobles.camps.localitat',
    tipus: 'text',
    nom: 'im_localitat',
    obligatoria: true,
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
    obligatoria: true,
    valor: im('ref_catastral')
  },
  {
    titol: 'immobles.camps.superficie',
    tipus: 'decimal',
    nom: 'im_superficie_m2',
    obligatoria: true,
    valor: im('superficie_m2')
  },
  // Només mode cartes: la superfície útil de la cèdula, al costat de les altres superfícies. Al mode usuari surt
  // amb la cèdula (definició de més avall, sense `nom`).
  {
    /* titol: compost('immobles.seccions.cedula', 'immobles.camps.superficieUtil'), */
    tipus: 'decimal',
    nom: 'im_superficie_util',
    obligatoria: true,
    valor: im('ced_hab_superficie_util')
  },
  {
    titol: 'immobles.camps.superficiePati',
    tipus: 'decimal',
    nom: 'im_superficie_pati',
    zeroSiNul: true,
    valor: im('superficie_pati')
  },
  // Només mode cartes: les superfícies en un literal, en l'idioma de l'app (vegeu `textSuperficies`).
  {
    nom: 'im_superficies_text',
    tipus: 'text',
    obligatoria: true,
    valor: ({ immoble: i, idioma }) =>
      idioma
        ? textSuperficies(
            { util: i.ced_hab_superficie_util, total: i.superficie_m2, pati: i.superficie_pati },
            idioma
          )
        : null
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
    obligatoria: true,
    valor: im('cert_en_class')
  },
  {
    titol: compost('immobles.seccions.certificat', 'immobles.camps.data'),
    tipus: 'data',
    nom: 'im_cert_en_data',
    obligatoria: true,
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
    obligatoria: true,
    valor: im('ced_hab_reg')
  },
  {
    titol: compost('immobles.seccions.cedula', 'immobles.camps.data'),
    tipus: 'data',
    nom: 'im_ced_hab_data',
    obligatoria: true,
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
  // Als dos modes. Al mode cartes queda just després de `im_ced_hab_data_text` (les del mig no hi surten).
  {
    titol: compost('immobles.seccions.cedula', 'immobles.camps.llindarOcupacio'),
    tipus: 'numero',
    nom: 'im_ced_hab_llindar',
    valor: im('ced_hab_llindar_ocupacio')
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
    valor: ({ contracte: c, idioma }, t) =>
      tractamentPersona(
        c && { tractament: c.inquili1_tractament, nom: c.inquili_nom, cognoms: c.inquili_cognoms },
        idioma,
        t
      )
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
    obligatoria: true,
    valor: ({ contracte: c }) => (c ? nomICognoms(c.inquili_nom, c.inquili_cognoms) : null)
  },
  {
    titol: compost('immobles.inquili1', 'inquilins.camps.nif'),
    tipus: 'text',
    nom: 'inq1_nif',
    obligatoria: true,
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
    valor: ({ contracte: c, idioma }, t) =>
      tractamentPersona(
        c && c.id_inquili_2 !== null
          ? { tractament: c.inquili2_tractament, nom: c.inquili2_nom, cognoms: c.inquili2_cognoms }
          : null,
        idioma,
        t
      )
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
    obligatoria: teSegonInquili,
    valor: ({ contracte: c }) =>
      c && c.id_inquili_2 !== null ? nomICognoms(c.inquili2_nom, c.inquili2_cognoms) : null
  },
  {
    titol: compost('immobles.inquili2', 'inquilins.camps.nif'),
    tipus: 'text',
    nom: 'inq2_nif',
    obligatoria: teSegonInquili,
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
    valor: ({ contracte: c }) => (c ? nomsInquilinsContracte(c) : null)
  },
  // Només mode cartes: la part dels arrendataris, en l'idioma de l'app.
  {
    nom: 'arrendataris_text',
    tipus: 'text',
    obligatoria: true,
    valor: ({ contracte: c, idioma }) =>
      c && idioma ? textArrendataris(arrendataris(c), idioma) : null
  },
  // Només mode cartes: el mateix paràgraf dividit en peces que es posen seguides a la plantilla (per poder posar els
  // noms en negreta). Sense segon inquilí, les tres últimes són buides.
  { nom: 'arr1_tractament', tipus: 'text', obligatoria: true, valor: arr(1, 'tractament') },
  { nom: 'arr1_nom', tipus: 'text', obligatoria: true, valor: arr(1, 'nom') },
  { nom: 'arr1_document', tipus: 'text', obligatoria: true, valor: arr(1, 'document') },
  { nom: 'arr2_tractament', tipus: 'text', valor: arr(2, 'tractament') },
  { nom: 'arr2_nom', tipus: 'text', valor: arr(2, 'nom') },
  { nom: 'arr2_document', tipus: 'text', valor: arr(2, 'document') },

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
    titol: 'contractes.camps.numReferencia',
    tipus: 'text',
    nom: 'ct_num_referencia',
    valor: ct('num_referencia')
  },
  {
    titol: 'contractes.camps.dataInici',
    tipus: 'data',
    nom: 'ct_data_inici',
    obligatoria: true,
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
    obligatoria: true,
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
    zeroSiNul: true,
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
    obligatoria: true,
    valor: (f, t) => {
      const s = signantDe(f)
      return s ? t(`contractes.signant.tipusValor.${s.tipus}`) : null
    }
  },
  {
    titol: compost('contractes.camps.signant', 'contractes.signant.nomCognoms'),
    nom: 'sig_nom_complet',
    tipus: 'text',
    obligatoria: true,
    valor: (f) => {
      const s = signantDe(f)
      return s ? nomICognoms(s.nom, s.cognoms) : null
    }
  },
  // Només mode cartes: altres dades del signant (propietari o representant).
  { nom: 'sig_nif', tipus: 'text', obligatoria: true, valor: sig('nif') },
  {
    nom: 'sig_tractament',
    tipus: 'text',
    valor: (f, t) => tractamentPersona(signantDe(f), f.idioma, t)
  },
  { nom: 'sig_domicili', tipus: 'text', obligatoria: true, valor: sig('domicili') },
  { nom: 'sig_municipi', tipus: 'text', obligatoria: true, valor: sig('municipi') },
  {
    titol: 'contractes.camps.representacioText',
    tipus: 'text',
    nom: 'representacio_text',
    valor: representacio
  },
  {
    titol: 'contractes.camps.ibanArrendador',
    nom: 'iban_arrendador',
    tipus: 'text',
    obligatoria: true,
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
    idioma: null,
    signantPerDefecte: false
  }))
  return construirExportacio(COLUMNES_CONTRACTES, files, 'usuari', t)
}

export interface CartesContractes {
  exportacio: ColumnaIFilesExport
  exportats: number // contractes exportats (cadascun en dues files)
  // Contractes amb l'avís "Falta signant" (`faltaSignant`), exportats amb el primer propietari com a signant.
  ambSignantPerDefecte: number
}

/**
 * Exportació per a les cartes: columnes de nom fix, amb els `_text`. Per a cada contracte visible, una fila
 * d'arrendador i just després una d'arrendatari; els immobles sense contracte no en generen cap. Un contracte sense
 * signant s'exporta amb el primer propietari de l'immoble com a signant (vegeu `signantDe`); els que tenen l'avís
 * "Falta signant" (més d'un propietari) es compten a `ambSignantPerDefecte`, perquè qui crida n'avisi.
 */
export function DadesCartesContractes(
  dades: FilaDades[],
  t: TFunction,
  propietaris: ReadonlyMap<number, readonly Propietari[]>,
  idioma: Idioma
): CartesContractes {
  const files: FilaExportContracte[] = []
  let exportats = 0
  let ambSignantPerDefecte = 0
  for (const { immoble, contracte } of dades) {
    if (!contracte) continue
    const delImmoble = propietaris.get(immoble.id) ?? []
    exportats++
    if (faltaSignant(contracte) && delImmoble.length > 0) ambSignantPerDefecte++
    for (const destinatari of DESTINATARIS) {
      files.push({
        immoble,
        contracte,
        propietaris: delImmoble,
        destinatari,
        idioma,
        signantPerDefecte: true
      })
    }
  }
  return {
    exportacio: construirExportacio(COLUMNES_CONTRACTES, files, 'cartes', t),
    exportats,
    ambSignantPerDefecte
  }
}
