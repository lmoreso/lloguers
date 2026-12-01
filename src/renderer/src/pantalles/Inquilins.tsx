import { useEffect, useState } from 'react'
import { ActionIcon, Button, Group, Table, Text, Title, Tooltip } from '@mantine/core'
import { IconPencil, IconPlus, IconTrash } from '@tabler/icons-react'
import { modals } from '@mantine/modals'
import { notifications } from '@mantine/notifications'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { formatIban } from '../../../shared/dadesPersona'
import { esOk } from '../utils/resultat'
import type { Inquili } from '../../../shared/tipus'
import PantallaTaula from '@renderer/components/PantallaTaula'

// Llista d'inquilins (/inquilins). L'alta i l'edició són a una pantalla pròpia.
function Inquilins(): React.JSX.Element {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [inquilins, setInquilins] = useState<Inquili[]>([])
  const [carregant, setCarregant] = useState(true)
  // Cada cop que canvia, l'efecte torna a llegir la llista de la BD.
  const [versio, setVersio] = useState(0)

  useEffect(() => {
    let cancelat = false
    window.api.inquilins.obtenir().then((resposta) => {
      if (cancelat) return
      if (esOk(resposta)) setInquilins(resposta.dades)
      setCarregant(false)
    })
    // Si el component es desmunta abans que arribi la resposta, no s'actualitza l'estat.
    return () => {
      cancelat = true
    }
  }, [versio])

  const siNo = (valor: boolean): string => (valor ? t('comu.si') : t('comu.no'))

  function demanarEliminar(i: Inquili): void {
    const nom = [i.nom, i.cognoms].filter(Boolean).join(' ') || t('inquilins.senseNom')
    modals.openConfirmModal({
      title: t('inquilins.eliminar.titol'),
      children: <Text size="sm">{t('inquilins.eliminar.confirmacio', { nom })}</Text>,
      labels: { confirm: t('comu.eliminar'), cancel: t('comu.cancellar') },
      confirmProps: { color: 'red' },
      onConfirm: async () => {
        const resposta = await window.api.inquilins.eliminar(i.id)
        if (!esOk(resposta)) return // p. ex. FK_VIOLADA: té contractes
        notifications.show({ color: 'green', message: t('inquilins.eliminat') })
        setVersio((v) => v + 1)
      }
    })
  }

  return (
    <PantallaTaula
      capcalera={
        <>
          <Group justify="space-between" mb="md">
            <Title order={2}>{t('menu.inquilins')}</Title>
            <Button leftSection={<IconPlus size={16} />} onClick={() => navigate('/inquilins/nou')}>
              {t('comu.afegir')}
            </Button>
          </Group>

          {carregant && <Text c="dimmed">{t('comu.carregant')}</Text>}
          {!carregant && inquilins.length === 0 && <Text c="dimmed">{t('inquilins.buit')}</Text>}
        </>
      }
    >
      {!carregant && inquilins.length > 0 && (
        <Table stickyHeader striped highlightOnHover>
          <Table.Thead>
            <Table.Tr>
              <Table.Th />
              <Table.Th>{t('inquilins.camps.nom')}</Table.Th>
              <Table.Th>{t('inquilins.camps.cognoms')}</Table.Th>
              <Table.Th>{t('inquilins.camps.nif')}</Table.Th>
              <Table.Th>{t('inquilins.camps.telefon')}</Table.Th>
              <Table.Th>{t('inquilins.camps.wassap')}</Table.Th>
              <Table.Th>{t('inquilins.camps.bizum')}</Table.Th>
              <Table.Th>{t('inquilins.camps.email')}</Table.Th>
              <Table.Th>{t('inquilins.camps.iban')}</Table.Th>
              <Table.Th />
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {inquilins.map((i) => (
              <Table.Tr key={i.id}>
                <Table.Td style={{ width: 1 }}>
                  <Tooltip label={t('comu.editar')}>
                    <ActionIcon
                      variant="subtle"
                      aria-label={t('comu.editar')}
                      onClick={() => navigate(`/inquilins/${i.id}`)}
                    >
                      <IconPencil size={18} />
                    </ActionIcon>
                  </Tooltip>
                </Table.Td>
                <Table.Td>{i.nom ?? t('inquilins.senseNom')}</Table.Td>
                <Table.Td>{i.cognoms}</Table.Td>
                <Table.Td>{i.nif}</Table.Td>
                <Table.Td>{i.telefon_1}</Table.Td>
                <Table.Td>{siNo(i.ck_tel1_wassap)}</Table.Td>
                <Table.Td>{siNo(i.ck_tel1_bizum)}</Table.Td>
                <Table.Td>{i.email}</Table.Td>
                <Table.Td>{i.iban ? formatIban(i.iban) : null}</Table.Td>
                <Table.Td style={{ width: 1 }}>
                  <Tooltip label={t('comu.eliminar')}>
                    <ActionIcon
                      variant="subtle"
                      color="red"
                      aria-label={t('comu.eliminar')}
                      onClick={() => demanarEliminar(i)}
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
  )
}

export default Inquilins
