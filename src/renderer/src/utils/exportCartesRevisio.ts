import type { TFunction } from 'i18next'
import type { ColumnaIFilesExport, RevisioLlistat } from '../../../shared/tipus'
import { netejarNomFitxer } from '../../../shared/formatExportacio'
import { nomComplet } from '../../../shared/dadesPersona'
import { nomsInquilins } from './inquilins'
import { construirExportacio, errorsNomsCartes } from './exportacio'
import type { DefColumna } from './exportacio'

// Separador de les parts de `nom_fitxer` (revisions_<inquilí>_<data>).
export const SEPARADOR_NOM_FITXER = '_'
const PREFIX_NOM_FITXER = 'revisions' // fix: no es tradueix

// Nom per als documents que genera la combinació de correspondència: revisions_<nom i cognoms del primer
// inquilí>_<data d'efecte>; sense nom ni cognoms, revisions_<id de la revisió>_<data>.
function nomFitxer(r: RevisioLlistat): string {
  const inquili = nomComplet({ nom: r.inquili_nom, cognoms: r.inquili_cognoms })
  const nom = [PREFIX_NOM_FITXER, inquili || String(r.id_revisio), r.data_efecte].join(
    SEPARADOR_NOM_FITXER
  )
  return netejarNomFitxer(nom, PREFIX_NOM_FITXER)
}

const ambInquili1 =
  (
    clau:
      | 'inquilins.camps.nom'
      | 'inquilins.camps.cognoms'
      | 'inquilins.camps.nif'
      | 'inquilins.camps.telefon'
  ) =>
  (t: TFunction): string =>
    `${t('immobles.inquili1')} - ${t(clau)}`

const ambInquili2 =
  (
    clau:
      | 'inquilins.camps.nom'
      | 'inquilins.camps.cognoms'
      | 'inquilins.camps.nif'
      | 'inquilins.camps.telefon'
  ) =>
  (t: TFunction): string =>
    `${t('immobles.inquili2')} - ${t(clau)}`

// Les columnes de l'exportació de revisions. Els noms fixos són els camps de `RevisioLlistat`, que es diuen igual que
// les columnes de `v_revisions_lloguer`. Els `_text` no es defineixen aquí: els genera `construirExportacio`.
export const COLUMNES_REVISIONS: DefColumna<RevisioLlistat>[] = [
  { titol: () => 'Id.Rev.', nom: 'id_revisio', tipus: 'numero', valor: 'id_revisio' },
  { titol: () => 'Id.Contr.', nom: 'id_contracte', tipus: 'numero', valor: 'id_contracte' },

  // Només mode cartes: nom per als documents de la combinació.
  { nom: 'nom_fitxer', tipus: 'text', valor: nomFitxer },

  { titol: 'revisions.camps.dataEfecte', nom: 'data_efecte', tipus: 'data', valor: 'data_efecte' },
  {
    titol: 'revisions.camps.lloguerAnterior',
    nom: 'lloguer_anterior',
    tipus: 'moneda',
    valor: 'lloguer_anterior'
  },
  {
    titol: 'revisions.camps.percentatge',
    nom: 'percentatge',
    tipus: 'decimal',
    valor: 'percentatge'
  },
  {
    titol: 'revisions.camps.percentatgeEfectiu',
    nom: 'percentatge_efectiu',
    tipus: 'decimal',
    valor: 'percentatge_efectiu'
  },
  {
    titol: 'revisions.camps.incrementAplicat',
    nom: 'increment_aplicat',
    nomText: 'increment_text',
    tipus: 'moneda',
    valor: 'increment_aplicat'
  },
  {
    titol: 'revisions.camps.lloguerNou',
    nom: 'lloguer_nou',
    tipus: 'moneda',
    valor: 'lloguer_nou'
  },
  {
    titol: 'revisions.camps.dataEnviament',
    nom: 'data_enviament',
    tipus: 'data',
    valor: 'data_enviament'
  },
  { titol: 'revisions.camps.comentari', nom: 'comentari', tipus: 'text', valor: 'comentari' },

  {
    titol: 'contractes.camps.dataInici',
    nom: 'contracte_data_inici',
    tipus: 'data',
    valor: 'contracte_data_inici'
  },

  {
    titol: ambInquili1('inquilins.camps.nom'),
    nom: 'inquili_nom',
    tipus: 'text',
    valor: 'inquili_nom'
  },
  {
    titol: ambInquili1('inquilins.camps.cognoms'),
    nom: 'inquili_cognoms',
    tipus: 'text',
    valor: 'inquili_cognoms'
  },
  // Només mode cartes: nom i cognoms, per a l'encapçalament de la carta.
  { nom: 'inquili_nom_complet', tipus: 'text', valor: 'inquili_nom_complet' },
  {
    titol: ambInquili1('inquilins.camps.nif'),
    nom: 'inquili_nif',
    tipus: 'text',
    valor: 'inquili_nif'
  },
  {
    titol: ambInquili1('inquilins.camps.telefon'),
    nom: 'inquili_telefon',
    tipus: 'text',
    valor: 'inquili_telefon'
  },

  {
    titol: ambInquili2('inquilins.camps.nom'),
    nom: 'inquili2_nom',
    tipus: 'text',
    valor: 'inquili2_nom'
  },
  {
    titol: ambInquili2('inquilins.camps.cognoms'),
    nom: 'inquili2_cognoms',
    tipus: 'text',
    valor: 'inquili2_cognoms'
  },
  // Només mode cartes (buit si no hi ha segon inquilí).
  { nom: 'inquili2_nom_complet', tipus: 'text', valor: 'inquili2_nom_complet' },
  {
    titol: ambInquili2('inquilins.camps.nif'),
    nom: 'inquili2_nif',
    tipus: 'text',
    valor: 'inquili2_nif'
  },
  {
    titol: ambInquili2('inquilins.camps.telefon'),
    nom: 'inquili2_telefon',
    tipus: 'text',
    valor: 'inquili2_telefon'
  },
  {
    titol: 'revisions.global.inquilins',
    nom: 'inquilins_noms',
    tipus: 'text',
    valor: (r) =>
      nomsInquilins(
        { nom: r.inquili_nom, cognoms: r.inquili_cognoms },
        // La vista només omple `inquili2_nom_complet` si el contracte té segon inquilí.
        r.inquili2_nom_complet !== null
          ? { nom: r.inquili2_nom, cognoms: r.inquili2_cognoms }
          : null
      )
  },
  {
    titol: (t) => `Id. ${t('immobles.titol')}`,
    nom: 'immoble_id',
    tipus: 'numero',
    valor: 'immoble_id'
  },
  { titol: 'immobles.camps.via', nom: 'immoble_via', tipus: 'text', valor: 'immoble_via' },
  {
    titol: 'immobles.camps.numVia',
    nom: 'immoble_num_via',
    tipus: 'text',
    valor: 'immoble_num_via'
  },
  { titol: 'immobles.camps.pis', nom: 'immoble_pis', tipus: 'text', valor: 'immoble_pis' },
  { titol: 'immobles.camps.porta', nom: 'immoble_porta', tipus: 'text', valor: 'immoble_porta' },
  {
    titol: 'immobles.seccions.adreca',
    nom: 'immoble_adreca',
    tipus: 'text',
    valor: 'immoble_adreca'
  },
  {
    titol: 'immobles.camps.codiPostal',
    nom: 'immoble_codi_postal',
    tipus: 'text',
    valor: 'immoble_codi_postal'
  },
  {
    titol: 'immobles.camps.localitat',
    nom: 'immoble_localitat',
    tipus: 'text',
    valor: 'immoble_localitat'
  },
  {
    titol: 'immobles.camps.provincia',
    nom: 'immoble_provincia',
    tipus: 'text',
    valor: 'immoble_provincia'
  },
  {
    titol: 'immobles.camps.refCatastral',
    nom: 'immoble_ref_catastral',
    tipus: 'text',
    valor: 'immoble_ref_catastral'
  }
]

// En desenvolupament, es comproven els noms fixos en carregar el mòdul.
if (import.meta.env.DEV) {
  for (const error of errorsNomsCartes(COLUMNES_REVISIONS)) console.assert(false, error)
}

// Exportació per a l'usuari (modal de format i diàleg del sistema): columnes amb títols traduïts.
export function DadesExportacioRevisions(
  dades: RevisioLlistat[],
  t: TFunction
): ColumnaIFilesExport {
  return construirExportacio(COLUMNES_REVISIONS, dades, 'usuari', t)
}

// Exportació per a les cartes: columnes de nom fix, amb els `_text`.
export function DadesCartesRevisions(dades: RevisioLlistat[], t: TFunction): ColumnaIFilesExport {
  return construirExportacio(COLUMNES_REVISIONS, dades, 'cartes', t)
}
