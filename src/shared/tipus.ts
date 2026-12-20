// Tipus compartits entre Main, Preload i Renderer.
// No inclouen afegit_el ni ultima_mod: els gestionen els triggers de SQLite.

export interface Immoble {
  id: number
  via: string
  num_via: string
  pis: string
  porta: string | null
  codi_postal: string
  localitat: string
  provincia: string
  ref_catastral: string
  superficie_m2: number
  superficie_pati: number | null
  superficie_llocs_comuns: number | null
  percentatge_finca: number | null // 0-100
  cert_en_reg: string | null
  cert_en_class: string | null
  cert_en_data: string | null // ISO AAAA-MM-DD
  cert_en_caduc: string | null
  ced_hab_reg: string | null
  ced_hab_data: string | null
  ced_hab_caduc: string | null
  ced_hab_superficie_util: number | null
  ced_hab_llindar_ocupacio: number | null // màxim de persones (enter >= 1)
  val_cadastral_total: number | null
  val_cadastral_constr: number | null
  any_construccio: number | null
  data_compra: string | null // ISO AAAA-MM-DD
  valor_compra: number | null
  comentari: string | null // text lliure, amb salts de línia
}

// Camps editables al formulari (sense id)
export type ImmobleDades = Omit<Immoble, 'id'>

export interface Inquili {
  id: number
  tractament: Tractament | null
  nom: string | null
  cognoms: string | null
  nif: string | null
  telefon_1: string | null
  // A la BD són INTEGER 0/1 (o NULL); el Main els converteix a boolean.
  ck_tel1_wassap: boolean
  ck_tel1_bizum: boolean
  email: string | null
  iban: string | null // sense espais i en majúscules
  comentari: string | null // text lliure, amb salts de línia
}

// Camps editables al formulari (sense id)
export type InquiliDades = Omit<Inquili, 'id'>

export interface Representant {
  id: number
  tractament: Tractament | null
  nom: string | null
  cognoms: string | null
  nif: string | null
  telefon: string | null
  email: string | null
  iban: string | null // sense espais i en majúscules
  domicili: string | null // una sola línia de text lliure
  municipi: string | null // una sola línia de text lliure
  comentari: string | null // text lliure, amb salts de línia
}

export type RepresentantDades = Omit<Representant, 'id'>

export interface Propietari {
  id: number
  tractament: Tractament | null
  nom: string | null
  cognoms: string | null
  nif: string | null
  telefon_1: string | null
  ck_tel1_wassap: boolean
  ck_tel1_bizum: boolean
  email: string | null
  iban: string | null // sense espais i en majúscules
  domicili: string | null // una sola línia de text lliure
  municipi: string | null // una sola línia de text lliure
  comentari: string | null // text lliure, amb salts de línia
}

export type PropietariDades = Omit<Propietari, 'id'>

// Un representant d'un propietari (taula propietari_representants). Un propietari pot tenir-ne un o més.
export interface RepresentantPropietari {
  id_propietari: number
  id_representant: number
}

// Un representant d'un propietari concret, amb les dades d'aquesta relació (fitxa del propietari). Els dos textos
// admeten salts de línia. `representacio_text` és el que es proposa al contracte quan signa el representant.
export interface RelacioRepresentant {
  id_representant: number
  comentari: string | null
  representacio_text: string | null
}

// Un propietari d'un immoble amb el seu percentatge. Els percentatges d'un immoble han de sumar 100.
export interface PropietariImmoble {
  id_propietari: number
  percentatge: number
}

// El nom d'un propietari d'un immoble, per a la llista d'Immobles (sense el percentatge).
export interface NomPropietariImmoble {
  id_inmoble: number
  id_propietari: number
  nom: string | null
  cognoms: string | null
}

// Motius de tancament d'un contracte: llista fixa (el nom visible surt de la traducció). El valida el Main.
export const MOTIUS_FI = ['no_renovacio', 'voluntaria', 'nou_contracte', 'altres'] as const
export type MotiuFi = (typeof MOTIUS_FI)[number]

export interface Contracte {
  id: number
  id_inmoble: number
  num_referencia: string | null // únic; només A-Z i 0-9 (vegeu referenciaContracte.ts)
  data_inici: string // ISO AAAA-MM-DD
  data_fi: string | null // null = contracte vigent
  motiu_fi: MotiuFi | null // només amb el contracte tancat
  id_inquili: number
  id_inquili_2: number | null
  d_fi_prevista: string // ISO AAAA-MM-DD
  lloguer_inicial: number
  lloguer_actual: number
  data_ultima_revisio: string // ISO AAAA-MM-DD
  fianca_adicional: number
  fianca_import: number | null
  fianca_nc: string | null
  fianca_data_model2: string | null
  fianca_data_ingres: string | null
  fianca_data_notificacio: string | null
  fianca_num_registre: string | null
  fianca_comentari: string | null // incidències amb l'INCASOL
  // Devolució de la fiança: les dades només es poden informar amb el contracte tancat.
  devolucio_nc: string | null // el NC i la data de sol·licitud van junts
  devolucio_data_sollicitud: string | null
  devolucio_data_cobrament: string | null // abonament de l'INCASOL
  devolucio_import: number | null // import a retornar a l'inquilí
  devolucio_motiu: string | null
  comentaris: string | null
  // Qui signa per la part arrendadora (opcional): un propietari o un representant, mai tots dos. El valida el Main.
  signant_propietari: number | null
  signant_representant: number | null
  // Com signa (p. ex. "en representació de..."). Només amb signant; obligatori si qui signa no és tota la part
  // arrendadora (un representant, o un propietari d'un immoble amb més d'un propietari).
  representacio_text: string | null
  // IBAN on cobra l'arrendador: còpia (normalitzada) de l'IBAN d'un dels propietaris de l'immoble. Opcional.
  iban_arrendador: string | null
}

// Una persona que pot signar un contracte per la part arrendadora. `candidat` és false només per al signant desat
// d'un contracte que ja no és propietari (o representant d'un propietari) de l'immoble: surt igualment perquè el
// desplegable el pugui mostrar.
export interface PersonaSignant {
  id: number
  nom: string | null
  cognoms: string | null
  candidat: boolean
}

export interface RepresentantSignant extends PersonaSignant {
  // Els propietaris de l'immoble que representa (buit si ja no és candidat).
  representats: { nom: string | null; cognoms: string | null }[]
  // Els textos de representació de les seves relacions amb aquests propietaris, en el mateix ordre i sense els buits.
  textosRepresentacio: { id_propietari: number; text: string }[]
}

// Qui pot signar un contracte d'un immoble: els seus propietaris i els representants d'aquests propietaris.
// Un IBAN que es pot triar com a IBAN de l'arrendador: el d'un o més propietaris de l'immoble (un compte compartit hi
// surt una sola vegada, amb tots els titulars). `candidat` és false només per a l'IBAN desat d'un contracte que ja no
// coincideix amb cap propietari actual (llavors `titulars` és buit).
export interface IbanArrendador {
  iban: string // normalitzat: sense espais i en majúscules
  titulars: { nom: string | null; cognoms: string | null }[]
  candidat: boolean
}

export interface CandidatsSignant {
  propietaris: PersonaSignant[]
  representants: RepresentantSignant[]
  nombrePropietaris: number // quants propietaris té l'immoble (per al text de representació obligatori)
  ibans: IbanArrendador[] // IBAN dels propietaris de l'immoble (per a l'IBAN de l'arrendador)
}

// Camps editables d'un contracte (tots tret de l'id). En crear, el Main fixa `lloguer_actual` i
// `data_ultima_revisio` a partir de `lloguer_inicial` i `data_inici`; en actualitzar, `id_inmoble` s'ignora.
export type ContracteDades = Omit<Contracte, 'id'>

export type EstatCaducitat = 'caducat' | 'aviat'

// Fila del llistat: el contracte més els noms dels inquilins (JOIN al Main).
// El llistat és sempre d'un sol immoble, així que l'adreça no cal.
export interface ContracteLlistat extends Contracte {
  inquili_nom: string | null
  inquili_cognoms: string | null
  inquili1_nif: string | null
  inquili1_telefon: string | null
  inquili2_nom: string | null // null si no hi ha segon inquilí
  inquili2_cognoms: string | null
  inquili2_nif: string | null
  inquili2_telefon: string | null
  inquili1_tractament: Tractament | null
  inquili2_tractament: Tractament | null // null també si no hi ha segon inquilí
  // Nom del signant per la part arrendadora (el propietari o el representant); null si no n'hi ha.
  signant_nom: string | null
  signant_cognoms: string | null
  // Altres dades del signant (per a les cartes), de propietaris o de representants segons qui signa.
  signant_nif: string | null
  signant_tractament: Tractament | null
  signant_domicili: string | null
  signant_municipi: string | null
  // Quants propietaris té ara l'immoble del contracte (calculat al Main). Amb més d'un, el contracte necessita signant.
  nombre_propietaris: number
  // Si el contracte té algun document adjunt de la classe corresponent (calculat al Main).
  te_doc_model2: boolean
  te_doc_notificacio: boolean
  te_doc_rebut: boolean
  te_doc_model3: boolean
  // Si el contracte té una revisió de lloguer amb la carta pendent d'enviar (calculat al Main).
  carta_pendent: boolean
  // Caducitat del Fi de Contracte i de la data de revisió del lloguer
  caducitat_fi: EstatCaducitat | null
  caducitat_revisio: EstatCaducitat | null
}

// Un immoble amb una llista dels seus contractes: els en curs i l'últim (`contractes.ultims`) o tots
// (`contractes.tots`, per a la pantalla "Contractes").
// La llista és buida si l'immoble no té cap contracte.
export interface ImmobleAmbContractes {
  immoble: Immoble
  contractes: ContracteLlistat[]
}

// Una revisió del lloguer d'un contracte. `lloguer_anterior` i `data_revisio_anterior` són els valors que tenia el
// contracte abans de la revisió (es desen perquè, en eliminar-la, es pugui restaurar exactament el que hi havia).
// `data_enviament` buida = la carta encara és pendent (un increment de 0 € no porta carta).
export interface RevisioLloguer {
  id: number
  id_contracte: number
  data_efecte: string // ISO AAAA-MM-DD
  lloguer_anterior: number
  data_revisio_anterior: string // ISO
  percentatge: number | null // el que ha introduït l'usuari
  increment_aplicat: number // pot ser diferent del calculat a partir del %
  lloguer_nou: number // lloguer_anterior + increment_aplicat
  data_enviament: string | null // ISO
  comentari: string | null
}

// El que envia el Renderer en crear o modificar una revisió. El Main calcula la resta.
export type RevisioDades = Pick<
  RevisioLloguer,
  'data_efecte' | 'percentatge' | 'increment_aplicat' | 'data_enviament' | 'comentari'
>

// Una fila de la pantalla "Revisions de lloguer" (de la vista v_revisions_lloguer): la revisió amb els dos
// inquilins i les dades bàsiques de l'immoble.
export interface RevisioLlistat {
  id_revisio: number
  id_contracte: number
  data_efecte: string
  lloguer_anterior: number
  increment_aplicat: number
  lloguer_nou: number
  percentatge: number | null
  percentatge_efectiu: number | null // increment / lloguer anterior, calculat per la vista
  data_enviament: string | null
  comentari: string | null
  contracte_data_inici: string
  inquili_nom: string | null
  inquili_cognoms: string | null
  inquili_nom_complet: string | null
  inquili_nif: string | null
  inquili_telefon: string | null
  inquili2_nom: string | null
  inquili2_cognoms: string | null
  inquili2_nom_complet: string | null
  inquili2_nif: string | null
  inquili2_telefon: string | null
  inquilins_noms: string | null
  immoble_id: number
  immoble_via: string
  immoble_num_via: string
  immoble_pis: string
  immoble_porta: string | null
  immoble_adreca: string | null
  immoble_codi_postal: string | null
  immoble_localitat: string | null
  immoble_provincia: string | null
  immoble_ref_catastral: string | null
}

// Idiomes de la interfície. Afegir-ne un de nou: afegir-lo aquí, crear el JSON
// i registrar-lo a i18n/index.ts (vegeu "Afegir un idioma nou" a NOTES.md).
export const IDIOMES = ['ca', 'es'] as const
export type Idioma = (typeof IDIOMES)[number]

// Tractament d'una persona (inquilins, propietaris i representants), per a les cartes i els contractes. Opcional
// (NULL). La BD no el valida: el validen el Main i el formulari. El nom visible surt de comu.tractaments.*.
export const TRACTAMENTS = ['sr', 'sra'] as const
export type Tractament = (typeof TRACTAMENTS)[number]

// Tipus de document d'un contracte: llista fixa al codi (el nom visible surt de la traducció). La BD no els
// valida: els valida el Main. Afegir-ne un és codi (aquí, als JSON i a la lògica que l'usi).
export const TIPUS_DOCUMENT_CONTRACTE = [
  'contracte',
  'annex',
  'fianca_model2',
  'fianca_notificacio',
  'fianca_model3',
  'rebut',
  'altres',
  'documents_inquili',
  'carta_revisio'
] as const
export type TipusDocumentContracte = (typeof TIPUS_DOCUMENT_CONTRACTE)[number]

// Tipus que admeten un sol document per contracte (tindran un clip a la seva secció del formulari). Ho
// garanteix la pantalla, no la BD.
export const TIPUS_UNICS_CONTRACTE = [
  'contracte',
  'fianca_model2',
  'fianca_notificacio',
  'fianca_model3',
  'rebut'
] as const

// Tipus que es poden afegir i editar des de la pantalla de documents del contracte (els únics es gestionen des del
// formulari del contracte, amb els clips).
export const TIPUS_LLIURES_CONTRACTE: readonly TipusDocumentContracte[] = [
  'annex',
  'altres',
  'documents_inquili'
]

// Tipus que van lligats a una altra dada i es gestionen des de la seva pantalla d'origen: la carta d'una revisió del
// lloguer, lligada a la revisió per la data (`data_document` = la data d'enviament). No es poden afegir des de la
// pantalla de documents ni editar (editar-ne la data trencaria el lligam); s'adjunten d'un fitxer en un fitxer.
export const TIPUS_LLIGATS_CONTRACTE: readonly TipusDocumentContracte[] = ['carta_revisio']

// Un document adjunt d'un contracte. La ruta del fitxer no s'exposa: només la fa servir el Main.
export interface DocumentContracte {
  id: number
  id_contracte: number
  tipus: TipusDocumentContracte
  nom_original: string
  comentaris: string | null
  data_document: string | null // ISO AAAA-MM-DD
}

// Camps editables d'un document ja adjuntat, i els comuns a tots els fitxers en adjuntar-ne diversos.
export type DocumentDades = Pick<DocumentContracte, 'tipus' | 'comentaris' | 'data_document'>

// Tipus de document d'un immoble: llista al codi (el nom visible surt de la traducció). La BD no els valida:
// els valida el Main. Afegir-ne un és codi (aquí, als JSON i a la lògica que l'usi).
export const TIPUS_DOCUMENT_IMMOBLE = [
  'certificat_energetic',
  'cedula_habitabilitat',
  'fitxa_cadastral',
  'fotos',
  'altres'
] as const
export type TipusDocumentImmoble = (typeof TIPUS_DOCUMENT_IMMOBLE)[number]

// Tipus que admeten un sol document per immoble. Ho garanteix la pantalla (només s'hi pot afegir si no n'hi ha
// cap), no la BD.
export const TIPUS_UNICS_IMMOBLE = [
  'certificat_energetic',
  'cedula_habitabilitat',
  'fitxa_cadastral'
] as const

// Tipus que es poden afegir i editar des de la pantalla de documents de l'immoble (els únics es gestionen des
// de l'edició de l'immoble).
export const TIPUS_LLIURES_IMMOBLE: readonly TipusDocumentImmoble[] = ['fotos', 'altres']

// Un document adjunt d'un immoble. La ruta del fitxer no s'exposa: només la fa servir el Main.
export interface DocumentImmoble {
  id: number
  id_inmoble: number
  tipus: TipusDocumentImmoble
  nom_original: string
  comentaris: string | null
  data_document: string | null // ISO AAAA-MM-DD
}

// Camps editables, i els que s'envien en adjuntar (comuns a tots els fitxers de la selecció).
export type DocumentImmobleDades = Pick<DocumentImmoble, 'tipus' | 'comentaris' | 'data_document'>

// Posició del menú de la aplicació
export type PosicioMenu = 'top' | 'left'

export const DIES_MINIMS_AVIS = 15
export const DIES_MAXIMS_AVIS = 180
export const DIES_DOCUMENT_DEF = 60
export const DIES_FI_CONTR_DEF = 90
export const DIES_REVISIO_DEF = 60

export type ClauDiesAvis =
  'diesAvisDocumentCaducat' | 'diesAvisFiContracte' | 'diesAvisRevisioLloguer'

// Contingut de ~/Lloguers/config.json
export interface Config {
  idioma: Idioma
  pathExportFiles: string
  formatExportacio: FormatExportacio
  pathImportDocs: string
  posicioMenu: PosicioMenu
  diesAvisDocumentCaducat: number
  diesAvisFiContracte: number
  diesAvisRevisioLloguer: number
  // Format del fitxer de les cartes (~/Lloguers/cartes/<tipus>.<ext>).
  formatCartes: FormatExportacio
}

// Resposta de config:obtenir: la configuració, més si ve del fitxer (confirmat)
// o és l'idioma per defecte (no confirmat).
export interface ConfigObtinguda extends Config {
  confirmat: boolean
}

// Codis d'error estables que el Main retorna al Renderer.
// El Renderer els tradueix amb t('errors.<CODI>'); mai es mostra el text de SQLite.
export type CodiError =
  | 'CONTRACTE_SOLAPAT'
  | 'REFERENCIA_DUPLICADA'
  | 'FK_VIOLADA'
  | 'CHECK_VIOLAT'
  | 'DESCONEGUT'
  | 'FITXER_NO_TROBAT'
  | 'FITXER_BLOQUEJAT'

// Resposta uniforme de tots els handlers IPC.
export type Resultat<T> = { ok: true; dades: T } | { ok: false; error: CodiError }

// Tipus per la exportació genèrica de dades
export type ValorExportacio = string | number | boolean | null

export type TipusColumnaExportacio = 'text' | 'numero' | 'decimal' | 'moneda' | 'data' | 'boolean'

export interface ColumnaExportacio {
  titol: string
  tipus: TipusColumnaExportacio
}

/**
 * Una fila de dades per exportar es composa d'un Immoble i el seu contracte, que incorpora dades dels inquilins.
 */
export interface FilaDades {
  immoble: Immoble
  contracte: ContracteLlistat | null
}

export interface ColumnaIFilesExport {
  columnes: ColumnaExportacio[]
  files: ValorExportacio[][]
}

// Formats d'exportació: una sola llista, que fan servir el Main (per validar) i el Renderer.
export const FORMATS_EXPORTACIO = ['ods', 'xlsx', 'csv'] as const
export type FormatExportacio = (typeof FORMATS_EXPORTACIO)[number]

// Tipus de fitxer de cartes que el Main pot escriure (~/Lloguers/cartes/<tipus>.<ext>). Llista blanca.
export const TIPUS_CARTES = ['revisions', 'contractes'] as const
export type TipusCartes = (typeof TIPUS_CARTES)[number]

// Resposta de cartes:actualitzar: el nombre de files escrites.
export interface ResultatCartes {
  files: number
}

export interface DadesExportacio extends ColumnaIFilesExport {
  nomFitxer: string
  titolDialog: string
  format: FormatExportacio
}

export interface ResultatExportacio {
  canceled: boolean
  format?: FormatExportacio
  filePath?: string
  error?: string
}
