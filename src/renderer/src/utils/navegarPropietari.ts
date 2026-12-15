import { TFunction } from 'i18next'
import { createElement, type ReactElement } from 'react'
import type { NavigateFunction } from 'react-router-dom'
import { IconHome, IconPencil, IconPlus } from '@tabler/icons-react'
import { filtrarImmoblesPerPropietari } from './filtresImmobles'
import type { NomPropietariImmoble } from '../../../shared/tipus'

// Els immobles (ids, sense repetir) de cada propietari, a partir de `propietaris.nomsPerImmoble`.
export function immoblesPerPropietari(noms: NomPropietariImmoble[]): Map<number, number[]> {
  const mapa = new Map<number, number[]>()
  for (const n of noms) {
    const llista = mapa.get(n.id_propietari) ?? []
    if (!llista.includes(n.id_inmoble)) llista.push(n.id_inmoble)
    mapa.set(n.id_propietari, llista)
  }
  return mapa
}

export interface OpcioImmobles {
  literal: string
  icona: ReactElement
  anar: (navigate: NavigateFunction) => void
}

// L'opció "Immobles" d'un propietari (menú d'accions de la llista i menú "Anar a" de la fitxa), segons quants
// immobles té: cap, un immoble nou; un, la fitxa d'aquell immoble; més d'un, la llista d'Immobles filtrada per
// aquest propietari (i la resta de filtres nets).
export function opcioImmobles(
  idPropietari: number,
  idsImmobles: number[],
  t: TFunction
): OpcioImmobles {
  if (idsImmobles.length === 0) {
    return {
      literal: t('immobles.nou'),
      icona: createElement(IconPlus, { size: 16 }),
      anar: (navigate) => navigate('/immobles/nou')
    }
  }
  if (idsImmobles.length === 1) {
    return {
      literal: t('immobles.editar'),
      icona: createElement(IconPencil, { size: 16 }),
      anar: (navigate) => navigate(`/immobles/${idsImmobles[0]}`)
    }
  }
  return {
    literal: t('propietaris.accions.anarImmobles'),
    icona: createElement(IconHome, { size: 16 }),
    anar: (navigate) => {
      filtrarImmoblesPerPropietari(idPropietari)
      navigate('/immobles')
    }
  }
}
