import { ipcMain } from 'electron'
import { executar } from '../errors'
import {
  actualitzarPropietari,
  crearPropietari,
  desarPropietarisImmoble,
  eliminarPropietari,
  obtenirNomsPropietarisImmobles,
  obtenirPropietari,
  obtenirPropietaris,
  obtenirPropietarisImmoble
} from '../propietaris'
import type { PropietariDades, PropietariImmoble, RelacioRepresentant } from '../../shared/tipus'

export function registrarIpcPropietaris(): void {
  ipcMain.handle('propietaris:obtenir', () => executar(() => obtenirPropietaris()))

  ipcMain.handle('propietaris:obtenirUn', (_, id: number) =>
    executar(() => obtenirPropietari(id) ?? null)
  )

  // El propietari i els seus representants, en una sola transacció.
  ipcMain.handle(
    'propietaris:crear',
    (_, dades: PropietariDades, representants: RelacioRepresentant[]) =>
      executar(() => crearPropietari(dades, representants))
  )

  ipcMain.handle(
    'propietaris:actualitzar',
    (_, id: number, dades: PropietariDades, representants: RelacioRepresentant[]) =>
      executar(() => actualitzarPropietari(id, dades, representants))
  )

  ipcMain.handle('propietaris:eliminar', (_, id: number) => executar(() => eliminarPropietari(id)))

  // Els propietaris d'un immoble, amb el seu percentatge.
  ipcMain.handle('propietaris:deImmoble', (_, idInmoble: number) =>
    executar(() => obtenirPropietarisImmoble(idInmoble))
  )

  // Els noms dels propietaris de tots els immobles, per a la llista d'Immobles.
  ipcMain.handle('propietaris:nomsPerImmoble', () =>
    executar(() => obtenirNomsPropietarisImmobles())
  )

  // Desa tots els propietaris d'un immoble alhora (han de sumar 100, o la llista ha de ser buida).
  ipcMain.handle('propietaris:desarDeImmoble', (_, idInmoble: number, files: PropietariImmoble[]) =>
    executar(() => desarPropietarisImmoble(idInmoble, files))
  )
}
