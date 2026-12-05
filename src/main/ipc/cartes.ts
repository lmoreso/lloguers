import { ipcMain } from 'electron'
import path from 'path'
import { executarAsync } from '../errors'
import { escriureFitxerCartes } from '../cartes'
import { obtenirConfig } from '../config'
import { DADES } from '../database'
import type { TipusCartes } from '../../shared/tipus'

// La carpeta dels fitxers de les cartes. El Renderer no envia mai cap ruta: només el tipus (llista blanca) i les dades.
const carpetaCartes = path.join(DADES, 'cartes')

export function registrarIpcCartes(): void {
  // Escriu ~/Lloguers/cartes/<tipus>.<ext>, amb el format de la configuració. Retorna el nombre de files escrites.
  ipcMain.handle('cartes:actualitzar', (_, tipus: TipusCartes, dades: unknown) =>
    executarAsync(() =>
      escriureFitxerCartes(carpetaCartes, tipus, obtenirConfig().formatCartes, dades)
    )
  )
}
