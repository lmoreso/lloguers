import { ipcMain } from 'electron'
import { executar } from '../errors'
import {
  actualitzarContracte,
  candidatsSignant,
  crearContracte,
  eliminarContracte,
  obtenirContracte,
  obtenirContracteExt,
  obtenirContractes,
  obtenirUltimContracteImmoble,
  obtenirTotsContractes,
  obtenirUltimsContractes
} from '../contractes'
import type { ContracteDades } from '../../shared/tipus'

export function registrarIpcContractes(): void {
  // Sempre d'un immoble: s'hi entra des d'Immobles.
  ipcMain.handle('contractes:obtenir', (_, idInmoble: number) =>
    executar(() => obtenirContractes(idInmoble))
  )

  ipcMain.handle('contractes:ultims', () => executar(() => obtenirUltimsContractes()))

  // Tots els contractes, per a la pantalla Contractes.
  ipcMain.handle('contractes:tots', () => executar(() => obtenirTotsContractes()))

  ipcMain.handle('contractes:obtenirUn', (_, id: number) =>
    executar(() => obtenirContracte(id) ?? null)
  )

  ipcMain.handle('contractes:ultimImmoble', (_, id: number) =>
    executar(() => obtenirUltimContracteImmoble(id) ?? null)
  )

  ipcMain.handle('contractes:obtenirUnExt', (_, id: number) =>
    executar(() => obtenirContracteExt(id) ?? null)
  )

  ipcMain.handle('contractes:crear', (_, dades: ContracteDades) =>
    executar(() => crearContracte(dades))
  )

  ipcMain.handle('contractes:actualitzar', (_, id: number, dades: ContracteDades) =>
    executar(() => actualitzarContracte(id, dades))
  )

  // Qui pot signar un contracte de l'immoble (amb el signant desat del contracte, si ja no és candidat).
  ipcMain.handle(
    'contractes:candidatsSignant',
    (_, idInmoble: number, idContracte: number | null) =>
      executar(() => candidatsSignant(idInmoble, idContracte))
  )

  ipcMain.handle('contractes:eliminar', (_, id: number) => executar(() => eliminarContracte(id)))
}
