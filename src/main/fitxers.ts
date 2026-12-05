import path from 'path'
import { DADES, docsDir } from './database'
import { netejarNomFitxer } from '../shared/formatExportacio'

// Error amb el codi que `traduirError` reconeix (el Renderer en veu el text traduït).
export function fitxerNoTrobat(): Error {
  return Object.assign(new Error('Fitxer no trobat'), { code: 'FITXER_NO_TROBAT' })
}

// Nom de fitxer segur per al disc: sense separadors de ruta, caràcters reservats ni de control,
// i amb una longitud raonable. L'extensió es conserva.
export function nomSegur(nom: string): string {
  const ext = path.extname(nom)
  return netejarNomFitxer(path.basename(nom, ext)) + netejarNomFitxer(ext, '').slice(0, 20)
}

// Converteix la ruta relativa de la BD (`documents/...`) en absoluta i comprova que queda DINS de
// documents/: una ruta amb `..` o absoluta es rebutja.
export function rutaDins(relativa: string): string {
  const absoluta = path.resolve(DADES, relativa)
  if (!absoluta.startsWith(docsDir + path.sep)) throw new Error('Ruta fora de documents')
  return absoluta
}
