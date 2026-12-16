import { useEffect, useState, useMemo, useRef } from 'react'
import {
  ActionIcon,
  Badge,
  Button,
  Grid,
  Group,
  Menu,
  SegmentedControl,
  Stack,
  Table,
  Text,
  Title,
  Tooltip
} from '@mantine/core'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { notifications } from '@mantine/notifications'
import AvisosContracte from '../components/AvisosContracte'
import { adreca, formatM2 } from '../../../shared/utilitats'
import { formatData } from '../../../shared/utilitats'
import { nomInquili } from '../utils/inquilins'
import { esOk } from '../utils/resultat'
import { AccionsContracte, AccionsSenseContracte } from './AccionsContracte'
import type {
  ContracteLlistat,
  Immoble,
  ImmobleAmbContractes,
  DadesExportacio,
  FormatExportacio,
  ConfigObtinguda,
  ColumnaIFilesExport,
  Propietari
} from '../../../shared/tipus'
import {
  IconChevronDown,
  IconDeviceFloppy,
  IconFileExport,
  IconInfoCircle,
  IconMailForward,
  IconPencil,
  IconPlus
} from '@tabler/icons-react'
import { useEditarContracte } from '@renderer/utils/useEditarContracte'
// import { AvisosContracteTxt } from '@renderer/utils/avisosContracte'
import ModalExportacio from '../components/ModalExportacio'
import {
  DadesCartesContractes,
  DadesExportacioDetallades
} from '../utils/exportImmoblesIContractes'
import dayjs from 'dayjs'
import FiltresUltimsContractes from '../components/FiltresUltimsContractes'
import {
  desarFiltres,
  desarVista,
  filesDeLaVista,
  llegirFiltresGuardats,
  llegirVistaGuardada,
  passaFiltres,
  VISTES_CONTRACTES
} from '../utils/filtresUltimsContractes'
import type { Filtres, VistaContractes } from '../utils/filtresUltimsContractes'
import AjudaContextual from '@renderer/components/AjudaContextual'
import exportarDades from '@renderer/utils/exportarDades'
import PantallaTaula from '@renderer/components/PantallaTaula'

interface Props {
  config: ConfigObtinguda
}
// Pantalla "Contractes": tots els contractes, ordenats per immoble (com a Immobles) i, dins de cada immoble, el més
// recent primer. La vista (control segmentat) tria quins es veuen; per defecte, els en curs (vigents o tancats a
// futur) i el més recent, el mateix criteri que `contractes.ultims`. Els filtres s'apliquen a sobre de la vista.
function UltimsContractes({ config }: Props): React.JSX.Element {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const [dades, setDades] = useState<ImmobleAmbContractes[]>([])
  const [carregant, setCarregant] = useState(true)
  // Cada cop que canvia, l'efecte torna a llegir la llista de la BD.
  const [versio, setVersio] = useState(0)
  const editarContracte = useEditarContracte()
  const [modalExportacioObert, setModalExportacioObert] = useState(false)

  useEffect(() => {
    let cancelat = false
    window.api.contractes.tots().then((resposta) => {
      if (cancelat) return
      if (esOk(resposta)) setDades(resposta.dades)
      setCarregant(false)
    })
    // Si el component es desmunta abans que arribi la resposta, no s'actualitza l'estat.
    return () => {
      cancelat = true
    }
  }, [versio])

  const euros = new Intl.NumberFormat(i18n.language, { style: 'currency', currency: 'EUR' })

  // Les dades es llegeixen de la BD una sola vegada (`dades`). Les files visibles són una llista derivada que es
  // recalcula en canviar un filtre, sense tornar a llegir res.
  const [filtres, setFiltres] = useState<Filtres>(llegirFiltresGuardats)
  function canviarFiltres(f: Filtres): void {
    desarFiltres(f)
    setFiltres(f)
  }

  // La vista es recorda mentre l'app és oberta, com els filtres.
  const [vista, setVista] = useState<VistaContractes>(llegirVistaGuardada)
  const refScroll = useRef<HTMLDivElement>(null)
  function canviarVista(valor: string): void {
    const v = VISTES_CONTRACTES.find((x) => x === valor)
    if (!v) return
    desarVista(v)
    setVista(v)
    refScroll.current?.scrollTo({ top: 0, behavior: 'instant' })
  }

  const files = useMemo(
    () => filesDeLaVista(dades, vista, dayjs().format('YYYY-MM-DD')),
    [dades, vista]
  )

  const filesVisibles = useMemo(() => {
    const avui = dayjs().format('YYYY-MM-DD')
    return files.filter((fila) => passaFiltres(fila, filtres, avui, config))
  }, [files, filtres, config])

  // Sobre tots els immobles, no només els de la vista: la llista no canvia en canviar de vista.
  const municipis = useMemo(
    () =>
      [...new Set(dades.map((d) => d.immoble.localitat))].sort((a, b) =>
        a.localeCompare(b, 'ca', { sensitivity: 'base' })
      ),
    [dades]
  )

  // Hi ha algun contracte visible (un immoble sense contracte no genera cap carta).
  const hiHaContractesVisibles = filesVisibles.some((f) => f.contracte !== null)
  const [actualitzantCartes, setActualitzantCartes] = useState(false)

  // Els propietaris actuals de cada immoble, el de més percentatge primer (ordre de `nomsPerImmoble`). Si alguna
  // lectura falla, `esOk` mostra l'error i retorna null: no s'exporta res.
  async function carregarPropietaris(): Promise<Map<number, Propietari[]> | null> {
    const [rNoms, rPropietaris] = await Promise.all([
      window.api.propietaris.nomsPerImmoble(),
      window.api.propietaris.obtenir()
    ])
    if (!esOk(rNoms) || !esOk(rPropietaris)) return null
    const perId = new Map(rPropietaris.dades.map((p) => [p.id, p]))
    const propietaris = new Map<number, Propietari[]>()
    for (const { id_inmoble, id_propietari } of rNoms.dades) {
      const p = perId.get(id_propietari)
      if (!p) continue
      const llista = propietaris.get(id_inmoble) ?? []
      llista.push(p)
      propietaris.set(id_inmoble, llista)
    }
    return propietaris
  }

  async function exportar(format: FormatExportacio): Promise<void> {
    const propietaris = await carregarPropietaris()
    if (!propietaris) return

    const dadesCuinades: ColumnaIFilesExport = DadesExportacioDetallades(
      filesVisibles,
      t,
      propietaris
    )

    const dadesExportacio: DadesExportacio = {
      nomFitxer: t('exportacio.ultimsContractes.nomFitxer'),
      titolDialog: t('exportacio.ultimsContractes.titolDialog'),
      format,
      columnes: dadesCuinades.columnes,
      files: dadesCuinades.files
    }

    await exportarDades(dadesExportacio, t)
  }

  // Escriu el fitxer fix de les cartes amb els contractes visibles (mode cartes). La ruta la decideix el Main. Si no
  // queda cap contracte per exportar, no s'escriu res (el fitxer anterior no se sobreescriu amb un de buit).
  async function actualitzarCartes(): Promise<void> {
    setActualitzantCartes(true)
    try {
      const propietaris = await carregarPropietaris()
      if (!propietaris) return
      const { exportacio, exportats, ambSignantPerDefecte } = DadesCartesContractes(
        filesVisibles,
        t,
        propietaris,
        config.idioma
      )
      if (exportats > 0) {
        const resposta = await window.api.cartes.actualitzar('contractes', exportacio)
        if (esOk(resposta)) {
          notifications.show({
            color: 'green',
            message: t('exportacio.contractesActualitzats', { count: exportats })
          })
        }
      }
      // Els contractes exportats amb el primer propietari com a signant no es detallen aquí: a la llista porten l'avís
      // "Falta signant".
      if (exportats > 0 && ambSignantPerDefecte > 0) {
        notifications.show({
          color: 'yellow',
          autoClose: false,
          message: t('exportacio.contractesSignantPerDefecte', { count: ambSignantPerDefecte })
        })
      }
    } finally {
      setActualitzantCartes(false)
    }
  }

  function infoImmoble(i: Immoble): React.JSX.Element {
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
              {t('contractes.ultims.mesDadesImmoble')}
            </Title>
            <Grid gap="xs">
              <Grid.Col span={5}>
                <Text size="xs">{t('immobles.seccions.adreca')}</Text>
              </Grid.Col>
              <Grid.Col span={7}>
                <Text size="xs">{adreca(i)}</Text>
              </Grid.Col>
            </Grid>
            <Grid gap="xs">
              <Grid.Col span={5}>
                <Text size="xs">{t('immobles.camps.codiPostal')}</Text>
              </Grid.Col>
              <Grid.Col span={7}>
                <Text size="xs">{i.codi_postal}</Text>
              </Grid.Col>
            </Grid>
            <Grid gap="xs">
              <Grid.Col span={5}>
                <Text size="xs">{t('immobles.camps.localitat')}</Text>
              </Grid.Col>
              <Grid.Col span={7}>
                <Text size="xs">{i.localitat}</Text>
              </Grid.Col>
            </Grid>
            <Grid gap="xs">
              <Grid.Col span={5}>
                <Text size="xs">{t('immobles.camps.provincia')}</Text>
              </Grid.Col>
              <Grid.Col span={7}>
                <Text size="xs">{i.provincia}</Text>
              </Grid.Col>
            </Grid>
            <Grid gap="xs">
              <Grid.Col span={5}>
                <Text size="xs">{t('immobles.camps.refCatastral')}</Text>
              </Grid.Col>
              <Grid.Col span={7}>
                <Text size="xs">{i.ref_catastral}</Text>
              </Grid.Col>
            </Grid>
            <Grid gap="xs">
              <Grid.Col span={5}>
                <Text size="xs">{t('immobles.camps.superficie')}</Text>
              </Grid.Col>
              <Grid.Col span={7}>
                <Text size="xs">{formatM2(i.superficie_m2)}</Text>
              </Grid.Col>
            </Grid>
          </Stack>
        }
        multiline
        w={300}
        position="top"
      >
        <ActionIcon variant="subtle" color="gray">
          <IconInfoCircle size={32} />
        </ActionIcon>
      </Tooltip>
    )
  }

  return (
    <>
      <PantallaTaula
        refScroll={refScroll}
        capcalera={
          <>
            <Group justify="space-between" mb="md">
              <Group>
                <Title order={2}>{t('contractes.ultims.titol')} </Title>
                <AjudaContextual fitxer="ultimsContractes" idioma={config.idioma} iconSize={32} />
              </Group>
              {!carregant && (
                <Menu position="bottom-end" width={340}>
                  <Menu.Target>
                    <Button
                      leftSection={<IconFileExport size={16} />}
                      rightSection={<IconChevronDown size={16} />}
                    >
                      {t('exportacio.titol')}
                    </Button>
                  </Menu.Target>
                  <Menu.Dropdown>
                    <Menu.Item
                      leftSection={<IconDeviceFloppy size={16} />}
                      disabled={filesVisibles.length === 0}
                      onClick={() => setModalExportacioObert(true)}
                    >
                      <Text size="sm">{t('exportacio.menu.desar')}</Text>
                      <Text size="xs" c="dimmed">
                        {t('exportacio.menu.desarAjuda')}
                      </Text>
                    </Menu.Item>
                    <Menu.Item
                      leftSection={<IconMailForward size={16} />}
                      disabled={!hiHaContractesVisibles || actualitzantCartes}
                      onClick={() => void actualitzarCartes()}
                    >
                      <Text size="sm">{t('exportacio.menu.cartes')}</Text>
                      <Text size="xs" c="dimmed">
                        {t('exportacio.menu.cartesAjuda')}
                      </Text>
                    </Menu.Item>
                  </Menu.Dropdown>
                </Menu>
              )}
            </Group>
            {carregant && <Text c="dimmed">{t('comu.carregant')}</Text>}
            {!carregant && dades.length === 0 && <Text c="dimmed">{t('immobles.buit')}</Text>}

            {dades.length > 0 && (
              <SegmentedControl
                mb="sm"
                value={vista}
                onChange={canviarVista}
                data={VISTES_CONTRACTES.map((v) => ({
                  value: v,
                  label: t(`contractes.ultims.vistes.${v}`)
                }))}
              />
            )}

            {dades.length > 0 && (
              <FiltresUltimsContractes
                filtres={filtres}
                onCanvi={canviarFiltres}
                municipis={municipis}
                total={files.length}
                visibles={filesVisibles.length}
              />
            )}
            {dades.length > 0 && filesVisibles.length === 0 && (
              <Text c="dimmed">{t('contractes.ultims.filtres.cap')}</Text>
            )}
          </>
        }
      >
        {filesVisibles.length > 0 && (
          <Table stickyHeader striped highlightOnHover>
            <Table.Thead>
              <Table.Tr>
                <Table.Th />
                <Table.Th>{'Id.'}</Table.Th>
                <Table.Th>{t('immobles.seccions.adreca')}</Table.Th>
                <Table.Th />
                <Table.Th>{t('contractes.camps.dataInici')}</Table.Th>
                <Table.Th>{t('contractes.camps.dataFi')}</Table.Th>
                <Table.Th>{t('contractes.camps.dFiPrevista')}</Table.Th>
                <Table.Th>{t('contractes.camps.inquilins')}</Table.Th>
                <Table.Th>{t('contractes.camps.lloguerActual')}</Table.Th>
                <Table.Th>{t('contractes.camps.dataUltimaRevisio')}</Table.Th>
                <Table.Th>{t('contractes.camps.avisos')}</Table.Th>
                <Table.Th>{t('contractes.accions.titol')}</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {filesVisibles.map(({ immoble, contracte: c }) => (
                <Table.Tr key={c ? `c${c.id}` : `i${immoble.id}`}>
                  <Table.Td style={{ width: 1 }}>
                    {c === null ? (
                      <>
                        <Tooltip label={t('immobles.afegirContracte')}>
                          <ActionIcon
                            variant="subtle"
                            aria-label={t('immobles.afegirContracte')}
                            onClick={() => navigate(`/immobles/${immoble.id}/contractes/nou`)}
                          >
                            <IconPlus size={18} />
                          </ActionIcon>
                        </Tooltip>
                      </>
                    ) : (
                      <Tooltip label={t('contractes.editar')}>
                        <ActionIcon
                          variant="subtle"
                          aria-label={t('contractes.editar')}
                          onClick={() =>
                            editarContracte({ ...c, id_inmoble: immoble.id } as ContracteLlistat)
                          }
                        >
                          <IconPencil size={18} />
                        </ActionIcon>
                      </Tooltip>
                    )}
                  </Table.Td>
                  <Table.Td>{immoble.id}</Table.Td>
                  <Table.Td>{adreca(immoble)}</Table.Td>
                  <Table.Td>{infoImmoble(immoble)}</Table.Td>
                  {c === null ? (
                    <>
                      <Table.Td colSpan={6} ta="center">
                        <Badge variant="outline" color="gray">
                          {t('contractes.ultims.senseContracte')}
                        </Badge>
                      </Table.Td>

                      <Table.Td></Table.Td>
                      <Table.Td style={{ width: 1 }}>
                        <AccionsSenseContracte immoble={immoble} />
                      </Table.Td>
                    </>
                  ) : (
                    <>
                      <Table.Td>{formatData(c.data_inici)}</Table.Td>
                      <Table.Td>{formatData(c.data_fi)}</Table.Td>
                      <Table.Td>{formatData(c.d_fi_prevista)}</Table.Td>
                      <Table.Td>
                        <Text size="sm">{nomInquili(c.inquili_nom, c.inquili_cognoms)}</Text>
                        {c.id_inquili_2 !== null && (
                          <Text size="sm" c="dimmed">
                            {nomInquili(c.inquili2_nom, c.inquili2_cognoms)}
                          </Text>
                        )}
                      </Table.Td>
                      <Table.Td>{euros.format(c.lloguer_actual)}</Table.Td>
                      <Table.Td>{formatData(c.data_ultima_revisio)}</Table.Td>
                      <Table.Td>
                        <AvisosContracte contracte={c} config={config} />
                      </Table.Td>
                      <Table.Td style={{ width: 1 }}>
                        <AccionsContracte contracte={c} onCanvi={() => setVersio((v) => v + 1)} />
                      </Table.Td>
                    </>
                  )}
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        )}
      </PantallaTaula>

      {filesVisibles.length > 0 && <Table striped highlightOnHover></Table>}
      <ModalExportacio
        obert={modalExportacioObert}
        titol={t('exportacio.ultimsContractes.titolDialog')}
        onAcceptar={(format) => {
          setModalExportacioObert(false)
          void exportar(format)
        }}
        onCancellar={() => setModalExportacioObert(false)}
      />
    </>
  )
}

export default UltimsContractes
