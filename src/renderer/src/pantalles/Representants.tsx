import { useEffect, useState } from 'react'
import { ActionIcon, Button, Group, Modal, Table, Text, Title, Tooltip } from '@mantine/core'
import { modals } from '@mantine/modals'
import { notifications } from '@mantine/notifications'
import { IconPencil, IconPlus, IconTrash } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import PantallaTaula from '../components/PantallaTaula'
import { formatIban } from '../../../shared/dadesPersona'
import { esOk } from '../utils/resultat'
import FormulariRepresentant from './FormulariRepresentant'
import type { Representant } from '../../../shared/tipus'

// Llista de representants (/representants), amb alta i edició en una finestra.
function Representants(): React.JSX.Element {
  const { t } = useTranslation()
  const [representants, setRepresentants] = useState<Representant[]>([])
  const [carregant, setCarregant] = useState(true)
  // Cada cop que canvia, l'efecte torna a llegir la llista de la BD.
  const [versio, setVersio] = useState(0)
  // null = finestra tancada; { representant: null } = nou representant.
  const [modal, setModal] = useState<{ representant: Representant | null } | null>(null)

  useEffect(() => {
    let cancelat = false
    window.api.representants.obtenir().then((resposta) => {
      if (cancelat) return
      if (esOk(resposta)) setRepresentants(resposta.dades)
      setCarregant(false)
    })
    // Si el component es desmunta abans que arribi la resposta, no s'actualitza l'estat.
    return () => {
      cancelat = true
    }
  }, [versio])

  const nomComplet = (r: Representant): string =>
    [r.nom, r.cognoms].filter(Boolean).join(' ') || t('representants.senseNom')

  function alDesar(): void {
    setModal(null)
    setVersio((v) => v + 1)
  }

  function demanarEliminar(r: Representant): void {
    modals.openConfirmModal({
      title: t('representants.eliminar.titol'),
      children: (
        <Text size="sm">{t('representants.eliminar.confirmacio', { nom: nomComplet(r) })}</Text>
      ),
      labels: { confirm: t('comu.eliminar'), cancel: t('comu.cancellar') },
      confirmProps: { color: 'red' },
      onConfirm: async () => {
        const resposta = await window.api.representants.eliminar(r.id)
        if (!esOk(resposta)) return // p. ex. FK_VIOLADA: representa algun propietari
        notifications.show({ color: 'green', message: t('representants.eliminat') })
        setVersio((v) => v + 1)
      }
    })
  }

  return (
    <>
      <PantallaTaula
        capcalera={
          <>
            <Group justify="space-between" mb="md">
              <Title order={2}>{t('menu.representants')}</Title>
              <Button
                leftSection={<IconPlus size={16} />}
                onClick={() => setModal({ representant: null })}
              >
                {t('comu.afegir')}
              </Button>
            </Group>
            {carregant && <Text c="dimmed">{t('comu.carregant')}</Text>}
            {!carregant && representants.length === 0 && (
              <Text c="dimmed">{t('representants.buit')}</Text>
            )}
          </>
        }
      >
        {representants.length > 0 && (
          <Table stickyHeader striped highlightOnHover>
            <Table.Thead>
              <Table.Tr>
                <Table.Th />
                <Table.Th>{t('representants.camps.nom')}</Table.Th>
                <Table.Th>{t('representants.camps.cognoms')}</Table.Th>
                <Table.Th>{t('representants.camps.nif')}</Table.Th>
                <Table.Th>{t('representants.camps.telefon')}</Table.Th>
                <Table.Th>{t('representants.camps.email')}</Table.Th>
                <Table.Th>{t('representants.camps.iban')}</Table.Th>
                <Table.Th />
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {representants.map((r) => (
                <Table.Tr key={r.id}>
                  <Table.Td style={{ width: 1 }}>
                    <Tooltip label={t('comu.editar')}>
                      <ActionIcon
                        variant="subtle"
                        aria-label={t('comu.editar')}
                        onClick={() => setModal({ representant: r })}
                      >
                        <IconPencil size={18} />
                      </ActionIcon>
                    </Tooltip>
                  </Table.Td>
                  <Table.Td>{r.nom}</Table.Td>
                  <Table.Td>{r.cognoms}</Table.Td>
                  <Table.Td>{r.nif}</Table.Td>
                  <Table.Td>{r.telefon}</Table.Td>
                  <Table.Td>{r.email}</Table.Td>
                  <Table.Td>{r.iban ? formatIban(r.iban) : null}</Table.Td>
                  <Table.Td style={{ width: 1 }}>
                    <Tooltip label={t('comu.eliminar')}>
                      <ActionIcon
                        variant="subtle"
                        color="red"
                        aria-label={t('comu.eliminar')}
                        onClick={() => demanarEliminar(r)}
                      >
                        <IconTrash size={18} />
                      </ActionIcon>
                    </Tooltip>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        )}
      </PantallaTaula>

      <Modal
        opened={modal !== null}
        onClose={() => setModal(null)}
        title={modal?.representant ? t('representants.editar') : t('representants.nou')}
      >
        {/* Només es munta mentre és oberta: així el formulari sempre comença net. */}
        {modal && (
          <FormulariRepresentant
            representant={modal.representant}
            onTancar={() => setModal(null)}
            onDesat={alDesar}
          />
        )}
      </Modal>
    </>
  )
}

export default Representants
