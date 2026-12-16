import * as XLSX from 'xlsx'
import type { ColumnaExportacio, ValorExportacio } from '../shared/tipus'

// Contingut dels fitxers d'exportació (CSV, ODS i XLSX), sense escriure res al disc ni dependre d'Electron. El fan
// servir l'exportació d'usuari (`exportacio.ts`) i el fitxer de les cartes (`cartes.ts`).

function convertirValor(valor: ValorExportacio, tipus: string): string {
  if (valor === null) return ''

  if (tipus === 'boolean') {
    return valor ? 'Sí' : 'No'
  }

  if (typeof valor === 'number') {
    return String(valor)
  }

  return String(valor)
}

// Amb `cometesEspais`, també van entre cometes els valors amb un espai a un extrem, perquè l'opció de retallar els
// espais en importar no se'ls mengi (les peces de les cartes, com " i Na ", en porten).
function escaparValor(valor: string, cometesEspais = false): string {
  if (/[;"\r\n]/.test(valor) || (cometesEspais && /^[ \t]|[ \t]$/.test(valor))) {
    return `"${valor.replace(/"/g, '""')}"`
  }

  return valor
}

// CSV amb BOM (perquè el Calc i l'Excel hi reconeguin l'UTF-8), separador ';' i salts de línia '\r\n'. Les cartes
// passen `cometesEspais` (vegeu `escaparValor`); l'exportació d'usuari, no.
export function contingutCsv(
  columnes: ColumnaExportacio[],
  files: ValorExportacio[][],
  opcions: { cometesEspais?: boolean } = {}
): string {
  const capcalera = columnes.map((c) => escaparValor(c.titol)).join(';')

  const linies = files.map((fila) =>
    columnes
      .map((columna, index) =>
        escaparValor(convertirValor(fila[index] ?? null, columna.tipus), opcions.cometesEspais)
      )
      .join(';')
  )

  return '﻿' + [capcalera, ...linies].join('\r\n')
}

// Llibre ODS o XLSX amb un sol full (`nomFull`): les dates ISO passen a dates i cada columna porta el seu format.
export function bufferFullCalcul(
  columnes: ColumnaExportacio[],
  files: ValorExportacio[][],
  nomFull: string,
  format: 'ods' | 'xlsx'
): Buffer {
  const valors = files.map((fila) =>
    columnes.map((columna, index) => {
      const valor = fila[index] ?? null

      if (valor === null) return null

      if (columna.tipus === 'data' && typeof valor === 'string') {
        return new Date(`${valor.slice(0, 10)}T00:00:00.000Z`)
      }

      return valor
    })
  )

  const ws = XLSX.utils.aoa_to_sheet([columnes.map((c) => c.titol), ...valors], {
    cellDates: true
  })

  // Aplicar el format corresponent a cada columna.
  columnes.forEach((columna, index) => {
    const formatCella =
      columna.tipus === 'numero'
        ? '#,##0'
        : columna.tipus === 'decimal'
          ? '#,##0.00'
          : columna.tipus === 'moneda'
            ? '#,##0.00 "€"'
            : columna.tipus === 'data'
              ? 'dd/mm/yyyy'
              : null

    if (!formatCella) return

    for (let fila = 1; fila <= valors.length; fila++) {
      const adreca = XLSX.utils.encode_cell({ r: fila, c: index })

      if (ws[adreca]) {
        ws[adreca].z = formatCella
      }
    }
  })

  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, nomFull)

  return XLSX.write(wb, { type: 'buffer', bookType: format }) as Buffer
}
