import { ContracteLlistat } from '../../../shared/tipus'
import { nomComplet } from '../../../shared/dadesPersona'
import i18n from '../i18n'

interface NomPersona {
  nom: string | null
  cognoms: string | null
}

// "Nom Cognoms" (vegeu `nomComplet`), o "(sense nom)" si l'inquilí no en té cap dels dos.
export function nomInquili(nom: string | null, cognoms: string | null): string {
  return nomComplet({ nom, cognoms }) || i18n.t('inquilins.senseNom')
}

// "Inquilí 1 i inquilí 2". `segon` és null si el contracte no en té: qui crida decideix si existeix (per l'id), de
// manera que un segon inquilí sense nom ni cognoms (registre antic) surt com a "(sense nom)" en lloc de perdre's.
export function nomsInquilins(primer: NomPersona, segon: NomPersona | null): string {
  const noms = [nomInquili(primer.nom, primer.cognoms)]
  if (segon !== null) noms.push(nomInquili(segon.nom, segon.cognoms))
  return noms.join(i18n.t('comu.i'))
}

export function nomsInquilinsContracte(c: ContracteLlistat): string {
  return nomsInquilins(
    { nom: c.inquili_nom, cognoms: c.inquili_cognoms },
    c.id_inquili_2 !== null ? { nom: c.inquili2_nom, cognoms: c.inquili2_cognoms } : null
  )
}
