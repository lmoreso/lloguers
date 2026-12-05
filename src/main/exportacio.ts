import { dialog } from 'electron'
import path from 'path'
import { obtenirConfig, desarConfig } from './config'
import { writeFile } from 'fs/promises'
import { bufferFullCalcul, contingutCsv } from './fullCalcul'
import type { DadesExportacio, ResultatExportacio } from '../shared/tipus'

async function mostrarDialogDesament(
  titol: string,
  nomFitxer: string,
  filtre: { name: string; extensions: string[] }
): Promise<string | null> {
  const config = obtenirConfig()
  const carpeta = config.pathExportFiles

  const resultat = await dialog.showSaveDialog({
    title: titol,
    defaultPath: path.join(carpeta, nomFitxer),
    filters: [filtre]
  })

  if (resultat.canceled || !resultat.filePath) return null

  desarConfig({ pathExportFiles: path.dirname(resultat.filePath) })

  return resultat.filePath
}

export async function exportarCsv(dades: DadesExportacio): Promise<ResultatExportacio> {
  if (dades.format !== 'csv') {
    throw new Error('Format d’exportació no vàlid')
  }

  const nomFitxer = dades.nomFitxer.toLowerCase().endsWith('.csv')
    ? dades.nomFitxer
    : `${dades.nomFitxer}.csv`

  const filePath = await mostrarDialogDesament(dades.titolDialog, nomFitxer, {
    name: 'CSV',
    extensions: ['csv']
  })

  if (!filePath) return { canceled: true }

  await writeFile(filePath, contingutCsv(dades.columnes, dades.files), 'utf8')

  return { canceled: false, format: 'csv', filePath: filePath }
}

export async function exportarOds(dades: DadesExportacio): Promise<ResultatExportacio> {
  if (dades.format !== 'ods') {
    throw new Error('Format d’exportació no vàlid')
  }

  const nomFitxer = dades.nomFitxer.toLowerCase().endsWith('.ods')
    ? dades.nomFitxer
    : `${dades.nomFitxer}.ods`

  const filePath = await mostrarDialogDesament(dades.titolDialog, nomFitxer, {
    name: 'ODS',
    extensions: ['ods']
  })

  if (!filePath) return { canceled: true }

  // El full de l'exportació d'usuari es diu 'Dades'.
  await writeFile(filePath, bufferFullCalcul(dades.columnes, dades.files, 'Dades', 'ods'))

  return { canceled: false, format: 'ods', filePath: filePath }
}

export async function exportarExcel(dades: DadesExportacio): Promise<ResultatExportacio> {
  if (dades.format !== 'xlsx') {
    throw new Error('Format d’exportació no vàlid')
  }

  const nomFitxer = dades.nomFitxer.toLowerCase().endsWith('.xlsx')
    ? dades.nomFitxer
    : `${dades.nomFitxer}.xlsx`

  const filePath = await mostrarDialogDesament(dades.titolDialog, nomFitxer, {
    name: 'Excel',
    extensions: ['xlsx']
  })

  if (!filePath) return { canceled: true }

  await writeFile(filePath, bufferFullCalcul(dades.columnes, dades.files, 'Dades', 'xlsx'))

  return { canceled: false, format: dades.format, filePath: filePath }
}
