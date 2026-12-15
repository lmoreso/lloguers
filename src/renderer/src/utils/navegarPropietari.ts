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
  key: string
  literal: string
  icona: ReactElement
  anar: (navigate: NavigateFunction) => void
}

// Estat de navegació de /immobles/nou: el propietari que ha de sortir ja posat (100 %) a la fitxa de l'immoble nou.
export interface EstatImmobleNou {
  idPropietari: number
}

// Llegeix el propietari de l'estat de navegació de /immobles/nou (pot ser qualsevol cosa: es comprova).
export function propietariImmobleNou(estat: unknown): number | null {
  const id = (estat as Partial<EstatImmobleNou> | null)?.idPropietari
  return Number.isInteger(id) ? (id as number) : null
}

// Les opcions "Immobles" d'un propietari (menú d'accions de la llista i menú "Anar a" de la fitxa), segons quants
// immobles té: un, la fitxa d'aquell immoble; més d'un, la llista d'Immobles filtrada per aquest propietari (i la
// resta de filtres nets); cap, res. Sempre hi ha, l'última, "Nou immoble", amb aquest propietari ja posat.
export function opcionsImmobles(
  idPropietari: number,
  idsImmobles: number[],
  t: TFunction
): OpcioImmobles[] {
  const opcions: OpcioImmobles[] = []
  if (idsImmobles.length === 1) {
    opcions.push({
      key: 'editar',
      literal: t('immobles.editar'),
      icona: createElement(IconPencil, { size: 16 }),
      anar: (navigate) => navigate(`/immobles/${idsImmobles[0]}`)
    })
  } else if (idsImmobles.length > 1) {
    opcions.push({
      key: 'llista',
      literal: t('propietaris.accions.anarImmobles'),
      icona: createElement(IconHome, { size: 16 }),
      anar: (navigate) => {
        filtrarImmoblesPerPropietari(idPropietari)
        navigate('/immobles')
      }
    })
  }
  const estat: EstatImmobleNou = { idPropietari }
  opcions.push({
    key: 'nou',
    literal: t('immobles.nou'),
    icona: createElement(IconPlus, { size: 16 }),
    anar: (navigate) => navigate('/immobles/nou', { state: estat })
  })
  return opcions
}
