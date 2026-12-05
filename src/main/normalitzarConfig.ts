import type { Config, FormatExportacio, Idioma, PosicioMenu } from '../shared/tipus'
import {
  esDiesAvis,
  esFormatExportacio,
  esIdioma,
  esPathDirectory,
  esPosicioMenu
} from '../shared/validacions'

// Comprova cada propietat independentment i recupera les que siguin invàlides o absents amb el valor per defecte.
// No depèn d'Electron (els valors per defecte els dona `config.ts`), perquè es pugui provar fora de l'app.
export function normalitzarConfig(
  brut: unknown,
  perDefecte: Config
): {
  config: Config
  idiomaConfirmat: boolean
} {
  const dades =
    brut !== null && typeof brut === 'object' && !Array.isArray(brut)
      ? (brut as Record<string, unknown>)
      : {}

  const idiomaConfirmat = esIdioma(dades.idioma)

  const config: Config = {
    idioma: idiomaConfirmat ? (dades.idioma as Idioma) : perDefecte.idioma,
    pathExportFiles: esPathDirectory(dades.pathExportFiles)
      ? dades.pathExportFiles
      : perDefecte.pathExportFiles,
    pathImportDocs: esPathDirectory(dades.pathImportDocs)
      ? dades.pathImportDocs
      : perDefecte.pathImportDocs,
    formatExportacio: esFormatExportacio(dades.formatExportacio)
      ? (dades.formatExportacio as FormatExportacio)
      : perDefecte.formatExportacio,
    posicioMenu: esPosicioMenu(dades.posicioMenu)
      ? (dades.posicioMenu as PosicioMenu)
      : perDefecte.posicioMenu,
    diesAvisDocumentCaducat: esDiesAvis(dades.diesAvisDocumentCaducat)
      ? (dades.diesAvisDocumentCaducat as number)
      : perDefecte.diesAvisDocumentCaducat,
    diesAvisFiContracte: esDiesAvis(dades.diesAvisFiContracte)
      ? (dades.diesAvisFiContracte as number)
      : perDefecte.diesAvisFiContracte,
    diesAvisRevisioLloguer: esDiesAvis(dades.diesAvisRevisioLloguer)
      ? (dades.diesAvisRevisioLloguer as number)
      : perDefecte.diesAvisRevisioLloguer,
    // Un config.json antic (sense el camp) o amb un valor invàlid fa servir el per defecte (ods).
    formatCartes: esFormatExportacio(dades.formatCartes)
      ? (dades.formatCartes as FormatExportacio)
      : perDefecte.formatCartes
  }

  return { config, idiomaConfirmat }
}
