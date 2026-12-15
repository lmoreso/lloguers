import { useEffect, useState, useMemo } from 'react'
import {
  ActionIcon,
  Alert,
  Badge,
  Button,
  // Divider,
  Grid,
  Group,
  Menu,
  Stack,
  Table,
  Text,
  Title,
  Tooltip
} from '@mantine/core'
import { modals } from '@mantine/modals'
import { notifications } from '@mantine/notifications'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { esOk } from '../utils/resultat'
import type {
  ConfigObtinguda,
  Immoble,
  ContracteLlistat,
  ImmobleAmbContractes,
  NomPropietariImmoble,
  Propietari
} from '../../../shared/tipus'
import {
  IconDots,
  IconFileText,
  IconPencil,
  IconTrash,
  IconFiles,
  IconPlus,
  IconInfoCircle
} from '@tabler/icons-react'
import { adreca } from '../../../shared/utilitats'
import { teAvisos } from '../utils/avisosContracte'
import { alertes } from '../utils/avisosImmoble'
import { formatCurrency, formatM2 } from '../../../shared/utilitats'
import { formatData } from '../../../shared/utilitats'
import { nomInquili } from '@renderer/utils/inquilins'
import { useEditarContracte } from '@renderer/utils/useEditarContracte'
import FiltresImmobles from '../components/FiltresImmobles'
import {
  desarFiltresImmobles,
  llegirFiltresImmoblesGuardats,
  passaFiltresImmoble
} from '../utils/filtresImmobles'
import type { FiltresImmoble } from '../utils/filtresImmobles'
import AjudaContextual from '@renderer/components/AjudaContextual'
import PantallaTaula from '@renderer/components/PantallaTaula'

interface Props {
  config: ConfigObtinguda
}

function Immobles({ config }: Props): React.JSX.Element {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [immobles, setImmobles] = useState<Immoble[]>([])
  const [carregant, setCarregant] = useState(true)
  // Ids dels immobles amb algun contracte (en curs o l'últim) que té avisos.
  const [ambAvisosContractes, setAmbAvisosContractes] = useState<Set<number>>(new Set())
  // Cada cop que canvia, l'efecte torna a llegir la llista de la BD.
  const [versio, setVersio] = useState(0)
  const [ultimsContractes, setUltimsContractes] = useState<ImmobleAmbContractes[]>([])
  const [nomsPropietaris, setNomsPropietaris] = useState<NomPropietariImmoble[]>([])
  // Tots els propietaris: només per a les etiquetes del filtre (nom i NIF).
  const [totsPropietaris, setTotsPropietaris] = useState<Propietari[]>([])
  // Noms ("Nom Cognoms") dels propietaris de cada immoble, el de més percentatge primer.
  const propietaris = useMemo(() => {
    const perImmoble = new Map<number, string[]>()
    for (const p of nomsPropietaris) {
      const llista = perImmoble.get(p.id_inmoble) ?? []
      llista.push([p.nom, p.cognoms].filter(Boolean).join(' ') || t('propietaris.senseNom'))
      perImmoble.set(p.id_inmoble, llista)
    }
    return perImmoble
  }, [nomsPropietaris, t])
  // Ids dels propietaris de cada immoble (per al filtre).
  const idsPropietaris = useMemo(() => {
    const perImmoble = new Map<number, number[]>()
    for (const p of nomsPropietaris) {
      perImmoble.set(p.id_inmoble, [...(perImmoble.get(p.id_inmoble) ?? []), p.id_propietari])
    }
    return perImmoble
  }, [nomsPropietaris])
  // Opcions del filtre de propietaris: només els que tenen algun immoble, en l'ordre de la llista de propietaris
  // (cognoms i nom). Nom i cognoms, i el NIF si en té, com al desplegable de propietaris de l'immoble.
  const opcionsPropietaris = useMemo(() => {
    const ambImmobles = new Set(nomsPropietaris.map((p) => p.id_propietari))
    return totsPropietaris
      .filter((p) => ambImmobles.has(p.id))
      .map((p) => ({
        value: String(p.id),
        label:
          ([p.nom, p.cognoms].filter(Boolean).join(' ') || t('propietaris.senseNom')) +
          (p.nif ? ` (${p.nif})` : '')
      }))
  }, [nomsPropietaris, totsPropietaris, t])

  // Les dades es llegeixen de la BD una sola vegada (`immobles`); els immobles visibles són una llista derivada que es
  // recalcula en canviar un filtre, sense tornar a llegir res. Els filtres viuen en memòria (`utils/filtresImmobles`).
  const [filtres, setFiltres] = useState<FiltresImmoble>(llegirFiltresImmoblesGuardats)
  function canviarFiltres(f: FiltresImmoble): void {
    desarFiltresImmobles(f)
    setFiltres(f)
  }
  const immoblesVisibles = useMemo(
    () =>
      immobles.filter((i) =>
        passaFiltresImmoble(
          i,
          filtres,
          config.diesAvisDocumentCaducat,
          idsPropietaris.get(i.id) ?? []
        )
      ),
    [immobles, filtres, config.diesAvisDocumentCaducat, idsPropietaris]
  )
  const municipis = useMemo(
    () =>
      [...new Set(immobles.map((i) => i.localitat))].sort((a, b) =>
        a.localeCompare(b, 'ca', { sensitivity: 'base' })
      ),
    [immobles]
  )

  const ambAvisos = immobles.filter(
    (i) => alertes(i, config.diesAvisDocumentCaducat).length > 0
  ).length

  function ultimContracte(idImmoble: number): ContracteLlistat | null {
    const resultat = ultimsContractes.find((x) => x.immoble.id === idImmoble)

    if (!resultat || resultat.contractes.length === 0) return null

    return resultat.contractes[resultat.contractes.length - 1]
  }

  useEffect(() => {
    let cancelat = false
    Promise.all([
      window.api.inmobles.obtenir(),
      window.api.contractes.ultims(),
      window.api.propietaris.nomsPerImmoble(),
      window.api.propietaris.obtenir()
    ]).then(([rImmobles, rUltims, rPropietaris, rTots]) => {
      if (cancelat) return
      if (esOk(rImmobles)) setImmobles(rImmobles.dades)
      if (esOk(rTots)) setTotsPropietaris(rTots.dades)
      if (esOk(rPropietaris)) {
        setNomsPropietaris(rPropietaris.dades)
        // Un propietari triat al filtre que ja no té immobles (o que s'ha eliminat) es treu del filtre: no es veuria
        // al desplegable i deixaria la llista buida sense explicació.
        const ambImmobles = new Set(rPropietaris.dades.map((p) => p.id_propietari))
        const guardats = llegirFiltresImmoblesGuardats()
        const vigents = guardats.propietaris.filter((id) => ambImmobles.has(id))
        if (vigents.length !== guardats.propietaris.length) {
          const nets = { ...guardats, propietaris: vigents }
          desarFiltresImmobles(nets)
          setFiltres(nets)
        }
      }
      if (esOk(rUltims)) {
        setAmbAvisosContractes(
          new Set(
            rUltims.dades
              .filter((x) => x.contractes.some((c) => teAvisos(c, config)))
              .map((x) => x.immoble.id)
          )
        )
        setUltimsContractes(rUltims.dades)
      }
      setCarregant(false)
    })
    // Si el component es desmunta abans que arribin les respostes, no s'actualitza l'estat.
    return () => {
      cancelat = true
    }
  }, [config, versio])

  function demanarEliminar(i: Immoble): void {
    modals.openConfirmModal({
      title: t('immobles.eliminar.titol'),
      children: <Text size="sm">{t('immobles.eliminar.confirmacio', { nom: adreca(i) })}</Text>,
      labels: { confirm: t('comu.eliminar'), cancel: t('comu.cancellar') },
      confirmProps: { color: 'red' },
      onConfirm: async () => {
        const resposta = await window.api.inmobles.eliminar(i.id)
        if (!esOk(resposta)) return
        notifications.show({ color: 'green', message: t('immobles.eliminat') })
        setVersio((v) => v + 1)
      }
    })
  }

  // Un contracte tancat (amb data de fi) demana confirmació abans d'editar-lo.
  const editarContracte = useEditarContracte()

  function infoContracte(cntr: ContracteLlistat): React.JSX.Element {
    return (
      <Tooltip
        withArrow
        arrowSize={12}
        label={
          <Stack gap="xs">
            <Title
              order={6}
              c="white"
              ta="center"
              pb={2}
              mb={2}
              style={{ borderBottom: '1px solid white' }}
            >
              {t('immobles.mesDadesContracte')}
            </Title>
            {/* <Divider color="white" /> */}
            <Grid gap="xs">
              <Grid.Col span={5}>
                <Text size="xs">{t('contractes.camps.dataInici')}</Text>
              </Grid.Col>
              <Grid.Col span={7}>
                <Text size="xs">{formatData(cntr.data_inici)}</Text>
              </Grid.Col>
            </Grid>

            {cntr.data_fi ? (
              <Grid gap="xs">
                <Grid.Col span={5}>
                  <Text size="xs">{t('contractes.camps.dataFi')}</Text>
                </Grid.Col>
                <Grid.Col span={7}>
                  <Text size="xs">{formatData(cntr.data_fi)}</Text>
                </Grid.Col>
              </Grid>
            ) : (
              <Grid gap="xs">
                <Grid.Col span={5}>
                  <Text size="xs">{t('contractes.camps.dFiPrevista')}</Text>
                </Grid.Col>
                <Grid.Col span={7}>
                  <Text size="xs">{formatData(cntr.d_fi_prevista)}</Text>
                </Grid.Col>
              </Grid>
            )}
            <Grid gap="xs">
              <Grid.Col span={5}>
                <Text size="xs">{t('contractes.camps.lloguerActual')}</Text>
              </Grid.Col>
              <Grid.Col span={7}>
                <Text size="xs">{formatCurrency(cntr.lloguer_actual)}</Text>
              </Grid.Col>
            </Grid>

            <Grid gap="xs">
              <Grid.Col span={5}>
                <Text size="xs">{t('contractes.camps.dataUltimaRevisio')}</Text>
              </Grid.Col>
              <Grid.Col span={7}>
                <Text size="xs">{formatData(cntr.data_ultima_revisio)}</Text>
              </Grid.Col>
            </Grid>

            <Grid gap="xs">
              <Grid.Col span={5}>
                <Text size="xs">{t('immobles.inquili1')}</Text>
              </Grid.Col>
              <Grid.Col span={7}>
                <Text size="xs">{nomInquili(cntr.inquili_nom, cntr.inquili_cognoms)}</Text>
              </Grid.Col>
            </Grid>

            {cntr.inquili2_nom && (
              <Grid gap="xs">
                <Grid.Col span={5}>
                  <Text size="xs">{t('immobles.inquili2')}</Text>
                </Grid.Col>
                <Grid.Col span={7}>
                  <Text size="xs">{nomInquili(cntr.inquili2_nom, cntr.inquili2_cognoms)}</Text>
                </Grid.Col>
              </Grid>
            )}
          </Stack>
        }
        multiline
        w={300}
        position="top"
      >
        <ActionIcon variant="subtle" color="gray">
          <IconInfoCircle size={24} />
        </ActionIcon>
      </Tooltip>
    )
  }

  return (
    <>
      <PantallaTaula
        capcalera={
          <>
            <Group justify="space-between" mb="md">
              <Group>
                <Title order={2}>{t('menu.immobles')}</Title>
                <AjudaContextual fitxer="llistaImmobles" idioma={config.idioma} iconSize={32} />
              </Group>

              <Button
                leftSection={<IconPlus size={16} />}
                onClick={() => navigate('/immobles/nou')}
              >
                {t('comu.afegir')}
              </Button>
            </Group>

            {carregant && <Text c="dimmed">{t('comu.carregant')}</Text>}
            {!carregant && immobles.length === 0 && <Text c="dimmed">{t('immobles.buit')}</Text>}
            {ambAvisos > 0 && (
              <Alert color="orange" mb="md">
                {t('immobles.caducitats.avis', { count: ambAvisos })}
              </Alert>
            )}

            {immobles.length > 0 && (
              <FiltresImmobles
                filtres={filtres}
                onCanvi={canviarFiltres}
                municipis={municipis}
                propietaris={opcionsPropietaris}
                total={immobles.length}
                visibles={immoblesVisibles.length}
              />
            )}
            {immobles.length > 0 && immoblesVisibles.length === 0 && (
              <Text c="dimmed">{t('immobles.filtres.cap')}</Text>
            )}
          </>
        }
      >
        {immoblesVisibles.length > 0 && (
          <Table stickyHeader striped highlightOnHover>
            <Table.Thead>
              {/* Fila d'agrupació */}
              <Table.Tr>
                <Table.Th
                  colSpan={6}
                  ta="center"
                  // bg="var(--mantine-color-gray-light)"
                  // style={{
                  //   borderRight: '1px solid var(--mantine-color-default-border)'
                  // }}
                >
                  {t('menu.immobles')}
                </Table.Th>
                <Table.Th
                  colSpan={3}
                  ta="center"
                  // style={{
                  //   // borderTop: '2px solid var(--mantine-color-default-border)',
                  //   borderRight: '1px solid var(--mantine-color-default-border)'
                  // }}
                >
                  {t('immobles.contractesRecents')}
                </Table.Th>
                <Table.Th
                  rowSpan={2}
                  ta="center"
                  // style={{
                  //   // borderTop: '2px solid var(--mantine-color-default-border)',
                  //   borderRight: '1px solid var(--mantine-color-default-border)'
                  // }}
                >
                  {t('immobles.camps.avisos')}
                </Table.Th>
                <Table.Th rowSpan={2} ta="center">
                  {t('comu.accions')}
                </Table.Th>
              </Table.Tr>

              {/* Fila de títols */}
              <Table.Tr>
                {/* La primera columna és només per l'icona d'editar. */}
                <Table.Th
                  //  bg="var(--mantine-color-gray-light)"
                  style={
                    {
                      // borderBottom: '2px solid var(--mantine-color-default-border)',
                      // borderLeft: '2px solid var(--mantine-color-default-border)'
                    }
                  }
                ></Table.Th>
                <Table.Th
                  //  bg="var(--mantine-color-gray-light)"
                  style={
                    {
                      // borderBottom: '2px solid var(--mantine-color-default-border)'
                    }
                  }
                >
                  {t('immobles.camps.id')}
                </Table.Th>
                <Table.Th
                  //  bg="var(--mantine-color-gray-light)"
                  style={
                    {
                      // borderBottom: '2px solid var(--mantine-color-default-border)'
                    }
                  }
                >
                  {t('immobles.seccions.adreca')}
                </Table.Th>
                <Table.Th
                  //  bg="var(--mantine-color-gray-light)"
                  style={
                    {
                      // borderBottom: '2px solid var(--mantine-color-default-border)'
                    }
                  }
                >
                  {t('immobles.camps.localitat')}
                </Table.Th>
                <Table.Th ta="right" pr="sm">
                  {t('immobles.camps.superficie')}
                </Table.Th>
                <Table.Th
                  style={{
                    borderRight: '1px solid var(--mantine-color-default-border)'
                  }}
                >
                  {t('menu.propietaris')}
                </Table.Th>
                <Table.Th
                  style={
                    {
                      // borderBottom: '2px solid var(--mantine-color-default-border)'
                    }
                  }
                >
                  {t('contractes.camps.dataInici')}
                </Table.Th>
                <Table.Th
                  style={
                    {
                      // borderBottom: '2px solid var(--mantine-color-default-border)'
                    }
                  }
                >
                  {t('contractes.camps.dataFi')}
                </Table.Th>
                <Table.Th
                // style={{
                //   // borderBottom: '2px solid var(--mantine-color-default-border)',
                //   borderRight: '1px solid var(--mantine-color-default-border)'
                // }}
                ></Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {immoblesVisibles.map((i) => {
                const contracte = ultimContracte(i.id)

                return (
                  <Table.Tr key={i.id}>
                    <Table.Td>
                      <Tooltip label={t('immobles.editar')}>
                        <ActionIcon
                          variant="subtle"
                          aria-label={t('immobles.editar')}
                          onClick={() => navigate(`/immobles/${i.id}`)}
                        >
                          <IconPencil size={18} />
                        </ActionIcon>
                      </Tooltip>
                    </Table.Td>
                    <Table.Td>{i.id}</Table.Td>
                    <Table.Td>{adreca(i)}</Table.Td>
                    <Table.Td>{i.localitat}</Table.Td>
                    <Table.Td ta="right" pr="sm">
                      {formatM2(i.superficie_m2)}
                    </Table.Td>
                    {/* Un propietari per línia; sense el percentatge. */}
                    <Table.Td
                      style={{
                        borderRight: '1px solid var(--mantine-color-default-border)'
                      }}
                    >
                      {(propietaris.get(i.id) ?? []).map((nom, index) => (
                        <Text key={index} size="sm">
                          {nom}
                        </Text>
                      ))}
                    </Table.Td>
                    {contracte ? (
                      <>
                        <Table.Td>{formatData(contracte.data_inici)}</Table.Td>
                        <Table.Td>{formatData(contracte.data_fi)}</Table.Td>
                        <Table.Td
                          style={{
                            borderRight: '1px solid var(--mantine-color-default-border)'
                          }}
                        >
                          {infoContracte(contracte)}
                        </Table.Td>
                      </>
                    ) : (
                      <Table.Td
                        colSpan={3}
                        ta="center"
                        style={{
                          borderRight: '1px solid var(--mantine-color-default-border)'
                        }}
                      >
                        <Badge variant="outline" color="gray">
                          {t('contractes.ultims.senseContracte')}
                        </Badge>
                      </Table.Td>
                    )}

                    <Table.Td
                      style={{
                        borderRight: '1px solid var(--mantine-color-default-border)'
                      }}
                    >
                      <Stack gap={4} align="center">
                        {alertes(i, config.diesAvisDocumentCaducat).map((a) => (
                          <Badge key={a.clau} color={a.estat === 'caducat' ? 'red' : 'orange'}>
                            {t(`immobles.caducitats.${a.clau}`)}:{' '}
                            {t(`immobles.caducitats.${a.estat}`)}
                          </Badge>
                        ))}
                        {ambAvisosContractes.has(i.id) && (
                          <Badge color="orange">
                            {t('immobles.caducitats.contractesAmbAvisos')}
                          </Badge>
                        )}
                      </Stack>
                    </Table.Td>
                    <Table.Td style={{ width: 1 }}>
                      <Menu position="bottom-end" withinPortal>
                        <Menu.Target>
                          <Tooltip label={t('comu.accions')}>
                            <ActionIcon variant="subtle" aria-label={t('comu.accions')}>
                              <IconDots size={18} />
                            </ActionIcon>
                          </Tooltip>
                        </Menu.Target>
                        <Menu.Dropdown>
                          <Menu.Item
                            leftSection={<IconPencil size={16} />}
                            onClick={() => navigate(`/immobles/${i.id}`)}
                          >
                            {t('immobles.editar')}
                          </Menu.Item>
                          <Menu.Item
                            leftSection={<IconFiles size={16} />}
                            onClick={() => navigate(`/immobles/${i.id}/documents`)}
                          >
                            {t('documentsImmoble.boto')}
                          </Menu.Item>
                          <Menu.Divider />
                          {contracte && (
                            <>
                              <Menu.Item
                                leftSection={<IconPencil size={16} />}
                                onClick={() => editarContracte(contracte)}
                              >
                                {t('contractes.editar')}
                              </Menu.Item>
                              <Menu.Item
                                leftSection={<IconFileText size={16} />}
                                onClick={() => navigate(`/immobles/${i.id}/contractes`)}
                              >
                                {t('immobles.llistaContractes')}
                              </Menu.Item>
                            </>
                          )}
                          <Menu.Item
                            leftSection={<IconPlus size={16} />}
                            onClick={() => navigate(`/immobles/${i.id}/contractes/nou`)}
                          >
                            {t('immobles.afegirContracte')}
                          </Menu.Item>

                          <Menu.Divider />
                          <Menu.Item
                            color="red"
                            leftSection={<IconTrash size={16} />}
                            onClick={() => demanarEliminar(i)}
                          >
                            {t('comu.eliminar')}
                          </Menu.Item>
                        </Menu.Dropdown>
                      </Menu>
                    </Table.Td>
                  </Table.Tr>
                )
              })}
            </Table.Tbody>
          </Table>
        )}
      </PantallaTaula>
    </>
  )
}

export default Immobles
