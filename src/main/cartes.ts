import fs from 'fs/promises'
import path from 'path'
import { bufferFullCalcul, contingutCsv } from './fullCalcul'
import { esFormatExportacio, esTipusCartes } from '../shared/validacions'
import type {
  ColumnaExportacio,
  ColumnaIFilesExport,
  FormatExportacio,
  ResultatCartes,
  TipusCartes,
  ValorExportacio
} from '../shared/tipus'

// Fitxer de dades de les cartes: `<carpeta>/<tipus>.<ext>`, amb columnes de nom fix (mode cartes). El llegeix una font
// de dades del LibreOffice, que el torna a llegir cada cop que s'obre la plantilla. No depèn d'Electron: la carpeta
// (`~/Lloguers/cartes`) la decideix el handler, i així es pot provar en un directori temporal.

const TIPUS_COLUMNA: readonly string[] = ['text', 'numero', 'decimal', 'moneda', 'data', 'boolean']

// Error amb el codi que `traduirError` reconeix.
function fitxerBloquejat(): Error {
  return Object.assign(new Error('Fitxer de les cartes bloquejat'), { code: 'FITXER_BLOQUEJAT' })
}

// Errors del sistema que vol dir que una altra aplicació té el fitxer obert (sobretot a Windows).
const CODIS_BLOQUEIG = ['EBUSY', 'EPERM', 'EACCES']
const esBloqueig = (e: unknown): boolean =>
  CODIS_BLOQUEIG.includes((e as { code?: string } | null)?.code ?? '')

function esValor(v: unknown): v is ValorExportacio {
  return (
    v === null ||
    typeof v === 'string' ||
    typeof v === 'boolean' ||
    (typeof v === 'number' && Number.isFinite(v))
  )
}

// El Renderer no és de fiar: columnes `{ titol, tipus }` i files de la mateixa amplada amb valors simples.
function validarDades(dades: unknown): ColumnaIFilesExport {
  const d = dades as Partial<ColumnaIFilesExport> | null
  if (!d || !Array.isArray(d.columnes) || !Array.isArray(d.files)) {
    throw new Error('Dades de les cartes invàlides')
  }
  const columnes = d.columnes as unknown[]
  if (
    columnes.length === 0 ||
    !columnes.every(
      (c) =>
        c !== null &&
        typeof c === 'object' &&
        typeof (c as ColumnaExportacio).titol === 'string' &&
        TIPUS_COLUMNA.includes((c as ColumnaExportacio).tipus)
    )
  ) {
    throw new Error('Columnes de les cartes invàlides')
  }
  const files = d.files as unknown[]
  if (!files.every((f) => Array.isArray(f) && f.length === columnes.length && f.every(esValor))) {
    throw new Error('Files de les cartes invàlides')
  }
  return { columnes: columnes as ColumnaExportacio[], files: files as ValorExportacio[][] }
}

// Escriu el fitxer de manera segura: primer un temporal a la mateixa carpeta i després `rename` al nom definitiu
// (un error no deixa el fitxer a mig escriure). Si el LibreOffice el té obert (fitxer de bloqueig `.~lock.<nom>#`), o
// el sistema no deixa escriure-hi, llança FITXER_BLOQUEJAT i el fitxer anterior queda intacte.
export async function escriureFitxerCartes(
  carpeta: string,
  tipus: TipusCartes,
  format: FormatExportacio,
  dades: unknown
): Promise<ResultatCartes> {
  if (!esTipusCartes(tipus)) throw new Error('Tipus de cartes invàlid')
  if (!esFormatExportacio(format)) throw new Error('Format de les cartes invàlid')
  const { columnes, files } = validarDades(dades)

  const nom = `${tipus}.${format}`
  const desti = path.join(carpeta, nom)
  await fs.mkdir(carpeta, { recursive: true })

  const bloqueig = path.join(carpeta, `.~lock.${nom}#`)
  const existeix = await fs
    .access(bloqueig)
    .then(() => true)
    .catch(() => false)
  if (existeix) throw fitxerBloquejat()

  const contingut =
    format === 'csv'
      ? contingutCsv(columnes, files, { cometesEspais: true })
      : bufferFullCalcul(columnes, files, tipus, format)

  const temporal = path.join(carpeta, `.${nom}.tmp-${process.pid}`)
  try {
    await fs.writeFile(temporal, contingut)
    await fs.rename(temporal, desti)
  } catch (e) {
    await fs.rm(temporal, { force: true }).catch(() => undefined)
    throw esBloqueig(e) ? fitxerBloquejat() : e
  }
  return { files: files.length }
}
