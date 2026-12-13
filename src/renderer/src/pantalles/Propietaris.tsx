import { useEffect, useState } from 'react'
import { ActionIcon, Button, Group, Table, Text, Title, Tooltip } from '@mantine/core'
import { modals } from '@mantine/modals'
import { notifications } from '@mantine/notifications'
import { IconPencil, IconPlus, IconTrash } from '@tabler/icons-react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import PantallaTaula from '../components/PantallaTaula'
import { formatIban } from '../../../shared/dadesPersona'
import { esOk } from '../utils/resultat'
import type { Propietari, Representant, RepresentantPropietari } from '../../../shared/tipus'

// Llista de propietaris (/propietaris). L'alta i l'edició són a una pantalla pròpia.
function Propietaris(): React.JSX.Element {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [propietaris, setPropietaris] = useState<Propietari[]>([])
  const [representants, setRepresentants] = useState<Representant[]>([])
  // Els representants de cada propietari (parelles, en l'ordre desat).
  const [assignacions, setAssignacions] = useState<RepresentantPropietari[]>([])
  const [carregant, setCarregant] = useState(true)
  // Cada cop que canvia, l'efecte torna a llegir la llista de la BD.
  const [versio, setVersio] = useState(0)

  useEffect(() => {
    let cancelat = false
    Promise.all([
      window.api.propietaris.obtenir(),
      window.api.representants.obtenir(),
      window.api.representants.perPropietari()
    ]).then(([rPropietaris, rRepresentants, rAssignacions]) => {
      if (cancelat) return
      if (esOk(rPropietaris)) setPropietaris(rPropietaris.dades)
      if (esOk(rRepresentants)) setRepresentants(rRepresentants.dades)
      if (esOk(rAssignacions)) setAssignacions(rAssignacions.dades)
      setCarregant(false)
    })
    // Si el component es desmunta abans que arribin les respostes, no s'actualitza l'estat.
    return () => {
      cancelat = true
    }
  }, [versio])

  const nomComplet = (p: { nom: string | null; cognoms: string | null }): string =>
    [p.nom, p.cognoms].filter(Boolean).join(' ') || t('propietaris.senseNom')

  // Els noms dels representants d'un propietari, en l'ordre desat i separats per comes (es resolen aquí amb la
  // llista de representants).
  const nomsRepresentants = (idPropietari: number): string | null => {
    const noms = assignacions
      .filter((a) => a.id_propietari === idPropietari)
      .flatMap((a) => {
        const r = representants.find((x) => x.id === a.id_representant)
        return r ? [nomComplet(r)] : []
      })
    return noms.length > 0 ? noms.join(', ') : null
  }

  function demanarEliminar(p: Propietari): void {
    modals.openConfirmModal({
      title: t('propietaris.eliminar.titol'),
      children: (
        <Text size="sm">{t('propietaris.eliminar.confirmacio', { nom: nomComplet(p) })}</Text>
      ),
      labels: { confirm: t('comu.eliminar'), cancel: t('comu.cancellar') },
      confirmProps: { color: 'red' },
      onConfirm: async () => {
        const resposta = await window.api.propietaris.eliminar(p.id)
        if (!esOk(resposta)) return // p. ex. FK_VIOLADA: és propietari d'algun immoble
        notifications.show({ color: 'green', message: t('propietaris.eliminat') })
        setVersio((v) => v + 1)
      }
    })
  }

  return (
    <PantallaTaula
      capcalera={
        <>
          <Group justify="space-between" mb="md">
            <Title order={2}>{t('menu.propietaris')}</Title>
            <Button
              leftSection={<IconPlus size={16} />}
              onClick={() => navigate('/propietaris/nou')}
            >
              {t('comu.afegir')}
            </Button>
          </Group>
          {carregant && <Text c="dimmed">{t('comu.carregant')}</Text>}
          {!carregant && propietaris.length === 0 && (
            <Text c="dimmed">{t('propietaris.buit')}</Text>
          )}
        </>
      }
    >
      {propietaris.length > 0 && (
        <Table stickyHeader striped highlightOnHover>
          <Table.Thead>
            <Table.Tr>
              <Table.Th />
              <Table.Th>{t('propietaris.camps.nom')}</Table.Th>
              <Table.Th>{t('propietaris.camps.cognoms')}</Table.Th>
              <Table.Th>{t('propietaris.camps.nif')}</Table.Th>
              <Table.Th>{t('propietaris.camps.telefon')}</Table.Th>
              <Table.Th>{t('propietaris.camps.email')}</Table.Th>
              <Table.Th>{t('propietaris.camps.iban')}</Table.Th>
              <Table.Th>{t('propietaris.camps.representants')}</Table.Th>
              <Table.Th />
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {propietaris.map((p) => (
              <Table.Tr key={p.id}>
                <Table.Td style={{ width: 1 }}>
                  <Tooltip label={t('comu.editar')}>
                    <ActionIcon
                      variant="subtle"
                      aria-label={t('comu.editar')}
                      onClick={() => navigate(`/propietaris/${p.id}`)}
                    >
                      <IconPencil size={18} />
                    </ActionIcon>
                  </Tooltip>
                </Table.Td>
                <Table.Td>{p.nom}</Table.Td>
                <Table.Td>{p.cognoms}</Table.Td>
                <Table.Td>{p.nif}</Table.Td>
                <Table.Td>{p.telefon_1}</Table.Td>
                <Table.Td>{p.email}</Table.Td>
                <Table.Td>{p.iban ? formatIban(p.iban) : null}</Table.Td>
                <Table.Td>{nomsRepresentants(p.id)}</Table.Td>
                <Table.Td style={{ width: 1 }}>
                  <Tooltip label={t('comu.eliminar')}>
                    <ActionIcon
                      variant="subtle"
                      color="red"
                      aria-label={t('comu.eliminar')}
                      onClick={() => demanarEliminar(p)}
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

export default Propietaris
