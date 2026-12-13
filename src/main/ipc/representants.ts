import { ipcMain } from 'electron'
import { executar } from '../errors'
import {
  actualitzarRepresentant,
  crearRepresentant,
  eliminarRepresentant,
  obtenirRepresentant,
  obtenirRepresentants
} from '../representants'
import type { RepresentantDades } from '../../shared/tipus'

export function registrarIpcRepresentants(): void {
  ipcMain.handle('representants:obtenir', () => executar(() => obtenirRepresentants()))

  ipcMain.handle('representants:obtenirUn', (_, id: number) =>
    executar(() => obtenirRepresentant(id) ?? null)
  )

  ipcMain.handle('representants:crear', (_, dades: RepresentantDades) =>
    executar(() => crearRepresentant(dades))
  )

  ipcMain.handle('representants:actualitzar', (_, id: number, dades: RepresentantDades) =>
    executar(() => actualitzarRepresentant(id, dades))
  )

  ipcMain.handle('representants:eliminar', (_, id: number) =>
    executar(() => eliminarRepresentant(id))
  )
}
