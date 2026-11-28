import { TFunction } from 'i18next'
import { createElement, type ReactElement } from 'react'
import { IconCurrencyEuro, IconFiles, IconFileText, IconPencil } from '@tabler/icons-react'
import { Contracte } from '../../../shared/tipus'

type PantallesContracte = 'editar' | 'documents' | 'revisar'

export interface RutesContracte {
  key: string
  literal: string
  ruta: string
  icona: ReactElement
}

export function navegarContractes(
  pantalla: PantallesContracte,
  c: Contracte,
  t: TFunction
): RutesContracte[] {
  const opcions: RutesContracte[] = []

  const goDocuments: RutesContracte = {
    key: 'goDocuments',
    literal: t('documents.titol'),
    ruta: `/immobles/${c.id_inmoble}/contractes/${c.id}/documents`,
    icona: createElement(IconFiles, { size: 16 })
  }

  const goRevisions: RutesContracte = {
    key: 'goRevisions',
    literal: t('contractes.accions.revisarLloguer'),
    ruta: `/immobles/${c.id_inmoble}/contractes/${c.id}/revisions`,
    icona: createElement(IconCurrencyEuro, { size: 16 })
  }

  const goEditar: RutesContracte = {
    key: 'goEditar',
    literal: t('contractes.editar'),
    ruta: `/immobles/${c.id_inmoble}/contractes/${c.id}`,
    icona: createElement(IconPencil, { size: 16 })
  }

  const goLlista: RutesContracte = {
    key: 'goLlista',
    literal: t('immobles.llistaContractes'),
    ruta: `/immobles/${c.id_inmoble}/contractes`,
    icona: createElement(IconFileText, { size: 16 })
  }

  const goImmoble: RutesContracte = {
    key: 'goImmoble',
    literal: t('immobles.editar'),
    ruta: `/immobles/${c.id_inmoble}`,
    icona: createElement(IconPencil, { size: 16 })
  }

  if (pantalla === 'documents') opcions.push(goRevisions, goEditar, goLlista, goImmoble)
  if (pantalla === 'editar') opcions.push(goDocuments, goRevisions, goLlista, goImmoble)
  if (pantalla === 'revisar') opcions.push(goDocuments, goEditar, goLlista, goImmoble)

  return opcions
}
