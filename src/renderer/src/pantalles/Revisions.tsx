import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ActionIcon,
  Badge,
  Button,
  Group,
  Menu,
  Stack,
  Table,
  Text,
  Title,
  Tooltip
} from '@mantine/core'
import { notifications } from '@mantine/notifications'
import {
  IconChevronDown,
  IconDeviceFloppy,
  IconFileExport,
  IconMailForward,
  IconPencil
} from '@tabler/icons-react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { adreca, formatData } from '../../../shared/utilitats'
import { nomInquili } from '../utils/inquilins'
import { esOk } from '../utils/resultat'
import type {
  ColumnaIFilesExport,
  ConfigObtinguda,
  DadesExportacio,
  FormatExportacio,
  ImmobleAmbContractes,
  RevisioLlistat
} from '../../../shared/tipus'
import AjudaContextual from '@renderer/components/AjudaContextual'
import ModalExportacio from '@renderer/components/ModalExportacio'
import exportarDades from '@renderer/utils/exportarDades'
import { DadesCartesRevisions, DadesExportacioRevisions } from '@renderer/utils/exportCartesRevisio'
import PantallaTaula from '@renderer/components/PantallaTaula'
import FiltresRevisions from '@renderer/components/FiltresRevisions'
import {
  desarFiltresRevisions,
  esPendent,
  filesPerFer,
  llegirFiltresRevisionsGuardats,
  passaInquilins,
  passaRang,
  revisionsDeLEstat
} from '@renderer/utils/filtresRevisions'
import type { FiltresRevisions as Filtres } from '@renderer/utils/filtresRevisions'

const adrecaDe = (r: RevisioLlistat): string =>
  `${r.immoble_via} ${r.immoble_num_via}, ${r.immoble_pis}${r.immoble_porta ? ` ${r.immoble_porta}` : ''}`

// Revisions de lloguer de tots els contractes (/revisions): només de consulta. Quatre opcions, el circuit de la feina:
// "Per fer" (contractes vigents amb la revisió pròxima o passada, el mateix criteri que l'avís), "Cartes pendents",
// "Enviades" i "Totes". Les dades es llegeixen una sola vegada; l'opció, el text i el rang filtren al Renderer. Per
// modificar una revisió, la icona de la primera columna porta a la pantalla de revisions del contracte.
function Revisions({ config }: { config: ConfigObtinguda }): React.JSX.Element {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const euros = new Intl.NumberFormat(i18n.language, { style: 'currency', currency: 'EUR' })
  const nombre = new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 4 })
  const [revisions, setRevisions] = useState<RevisioLlistat[]>([])
  const [contractes, setContractes] = useState<ImmobleAmbContractes[]>([])
  const [carregant, setCarregant] = useState(true)
  const [modalExportacioObert, setModalExportacioObert] = useState(false)
  const [actualitzantCartes, setActualitzantCartes] = useState(false)
  const refScroll = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let cancelat = false
    Promise.all([window.api.revisions.llistat(false), window.api.contractes.tots()]).then(
      ([respRevisions, respContractes]) => {
        if (cancelat) return
        if (esOk(respRevisions)) setRevisions(respRevisions.dades)
        if (esOk(respContractes)) setContractes(respContractes.dades)
        setCarregant(false)
      }
    )
    // Si el component es desmunta abans que arribin les respostes, no s'actualitza l'estat.
    return () => {
      cancelat = true
    }
  }, [])

  // L'opció, el rang i el text es recorden mentre l'app és oberta.
  const [filtres, setFiltres] = useState<Filtres>(llegirFiltresRevisionsGuardats)
  function canviarFiltres(f: Filtres): void {
    if (f.estat !== filtres.estat) refScroll.current?.scrollTo({ top: 0, behavior: 'instant' })
    desarFiltresRevisions(f)
    setFiltres(f)
  }

  const perFer = useMemo(
    () => filesPerFer(contractes, revisions, config),
    [contractes, revisions, config]
  )
  const perFerVisibles = useMemo(
    () =>
      perFer.filter(
        ({ contracte: c, dataPrevista }) =>
          passaRang(dataPrevista, filtres) &&
          passaInquilins(
            [c.inquili_nom, c.inquili_cognoms, c.inquili2_nom, c.inquili2_cognoms],
            filtres.inquilins
          )
      ),
    [perFer, filtres]
  )

  const deLEstat = useMemo(
    () => (filtres.estat === 'perFer' ? [] : revisionsDeLEstat(revisions, filtres.estat)),
    [revisions, filtres.estat]
  )
  const revisionsVisibles = useMemo(
    () =>
      deLEstat.filter(
        (r) =>
          passaRang(r.data_efecte, filtres) &&
          passaInquilins(
            [r.inquili_nom, r.inquili_cognoms, r.inquili2_nom, r.inquili2_cognoms],
            filtres.inquilins
          )
      ),
    [deLEstat, filtres]
  )

  const esPerFer = filtres.estat === 'perFer'
  const total = esPerFer ? perFer.length : deLEstat.length
  const visibles = esPerFer ? perFerVisibles.length : revisionsVisibles.length

  // Missatge quan l'opció triada no té cap fila, abans de filtrar.
  const missatgeBuit = {
    perFer: t('revisions.global.capPerFer'),
    pendents: t('revisions.global.capPendent'),
    enviades: t('revisions.global.capEnviada'),
    totes: t('revisions.global.cap')
  }[filtres.estat]

  async function exportar(format: FormatExportacio): Promise<void> {
    const dadesCuinades: ColumnaIFilesExport = DadesExportacioRevisions(revisionsVisibles, t)

    const dadesExportacio: DadesExportacio = {
      nomFitxer: t('exportacio.revisions.nomFitxer'),
      titolDialog: t('exportacio.revisions.titolDialog'),
      format,
      columnes: dadesCuinades.columnes,
      files: dadesCuinades.files
    }

    await exportarDades(dadesExportacio, t)
  }

  // Escriu el fitxer fix de les cartes amb les files visibles (mode cartes). La ruta la decideix el Main.
  async function actualitzarCartes(): Promise<void> {
    setActualitzantCartes(true)
    const resposta = await window.api.cartes.actualitzar(
      'revisions',
      DadesCartesRevisions(revisionsVisibles, t)
    )
    setActualitzantCartes(false)
    if (!esOk(resposta)) return
    notifications.show({
      color: 'green',
      message: t('exportacio.cartesActualitzades', { count: resposta.dades.files })
    })
  }

  function iconaObrir(idImmoble: number, idContracte: number): React.JSX.Element {
    return (
      <Tooltip label={t('revisions.global.obrir')}>
        <ActionIcon
          variant="subtle"
          aria-label={t('revisions.global.obrir')}
          onClick={() => navigate(`/immobles/${idImmoble}/contractes/${idContracte}/revisions`)}
        >
          <IconPencil size={18} />
        </ActionIcon>
      </Tooltip>
    )
  }

  // Els inquilins, un per línia. `segon` és null si el contracte no en té (qui crida ho decideix per l'id): un segon
  // inquilí sense nom ni cognoms surt com a "(sense nom)".
  function inquilins(
    nom: string | null,
    cognoms: string | null,
    segon: { nom: string | null; cognoms: string | null } | null
  ): React.JSX.Element {
    return (
      <Stack gap={0}>
        <Text size="sm">{nomInquili(nom, cognoms)}</Text>
        {segon !== null && <Text size="sm">{nomInquili(segon.nom, segon.cognoms)}</Text>}
      </Stack>
    )
  }

  // El % que ha introduït l'usuari; si no n'hi ha, l'efectiu (increment / lloguer anterior), en gris.
  function percentatge(r: RevisioLlistat): React.ReactNode {
    if (r.percentatge !== null) return `${nombre.format(r.percentatge)} %`
    if (r.percentatge_efectiu !== null) {
      return (
        <Text size="sm" c="dimmed" span>
          {`${nombre.format(r.percentatge_efectiu)} %`}
        </Text>
      )
    }
    return '—'
  }

  const taulaPerFer = (
    <Table stickyHeader striped highlightOnHover>
      <Table.Thead>
        <Table.Tr>
          <Table.Th />
          <Table.Th>{t('revisions.global.propera')}</Table.Th>
          <Table.Th>{t('revisions.global.inquilins')}</Table.Th>
          <Table.Th>{t('revisions.global.immoble')}</Table.Th>
          <Table.Th>{t('revisions.global.iniciContracte')}</Table.Th>
          <Table.Th>{t('revisions.global.ultimaEfecte')}</Table.Th>
          <Table.Th>%</Table.Th>
          <Table.Th>{t('revisions.camps.incrementAplicat')}</Table.Th>
          <Table.Th>{t('revisions.camps.lloguerNou')}</Table.Th>
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {perFerVisibles.map(({ immoble, contracte: c, ultima, dataPrevista, estat }) => (
          <Table.Tr key={c.id}>
            <Table.Td style={{ width: 1 }}>{iconaObrir(immoble.id, c.id)}</Table.Td>
            <Table.Td>
              <Group gap="xs" wrap="nowrap">
                <span>{formatData(dataPrevista)}</span>
                <Badge color={estat === 'caducat' ? 'red' : 'orange'}>
                  {t(`contractes.avisos.estatCaducitat.revisio.${estat}`)}
                </Badge>
              </Group>
            </Table.Td>
            <Table.Td>
              {inquilins(
                c.inquili_nom,
                c.inquili_cognoms,
                c.id_inquili_2 !== null
                  ? { nom: c.inquili2_nom, cognoms: c.inquili2_cognoms }
                  : null
              )}
            </Table.Td>
            <Table.Td>{adreca(immoble)}</Table.Td>
            <Table.Td>{formatData(c.data_inici)}</Table.Td>
            <Table.Td>{ultima ? formatData(ultima.data_efecte) : '—'}</Table.Td>
            <Table.Td>{ultima ? percentatge(ultima) : '—'}</Table.Td>
            <Table.Td>{ultima ? euros.format(ultima.increment_aplicat) : '—'}</Table.Td>
            <Table.Td>{ultima ? euros.format(ultima.lloguer_nou) : '—'}</Table.Td>
          </Table.Tr>
        ))}
      </Table.Tbody>
    </Table>
  )

  const taulaRevisions = (
    <Table stickyHeader striped highlightOnHover>
      <Table.Thead>
        <Table.Tr>
          <Table.Th />
          <Table.Th>{t('revisions.camps.dataEfecte')}</Table.Th>
          <Table.Th>{t('revisions.global.inquilins')}</Table.Th>
          <Table.Th>{t('revisions.global.immoble')}</Table.Th>
          <Table.Th>{t('revisions.camps.lloguerAnterior')}</Table.Th>
          <Table.Th>%</Table.Th>
          <Table.Th>{t('revisions.camps.incrementAplicat')}</Table.Th>
          <Table.Th>{t('revisions.camps.lloguerNou')}</Table.Th>
          <Table.Th>
            {filtres.estat === 'enviades'
              ? t('revisions.camps.dataEnviament')
              : t('revisions.historial.carta')}
          </Table.Th>
          <Table.Th>{t('revisions.camps.comentari')}</Table.Th>
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {revisionsVisibles.map((r) => (
          <Table.Tr key={r.id_revisio}>
            <Table.Td style={{ width: 1 }}>{iconaObrir(r.immoble_id, r.id_contracte)}</Table.Td>
            <Table.Td>{formatData(r.data_efecte)}</Table.Td>
            <Table.Td>
              {inquilins(
                r.inquili_nom,
                r.inquili_cognoms,
                // La vista només omple `inquili2_nom_complet` si el contracte té segon inquilí.
                r.inquili2_nom_complet !== null
                  ? { nom: r.inquili2_nom, cognoms: r.inquili2_cognoms }
                  : null
              )}
            </Table.Td>
            <Table.Td>{adrecaDe(r)}</Table.Td>
            <Table.Td>{euros.format(r.lloguer_anterior)}</Table.Td>
            <Table.Td>{percentatge(r)}</Table.Td>
            <Table.Td>{euros.format(r.increment_aplicat)}</Table.Td>
            <Table.Td>{euros.format(r.lloguer_nou)}</Table.Td>
            <Table.Td>
              {r.data_enviament !== null ? (
                formatData(r.data_enviament)
              ) : esPendent(r) ? (
                <Badge color="orange">{t('revisions.historial.pendent')}</Badge>
              ) : (
                '—'
              )}
            </Table.Td>
            <Table.Td>{r.comentari}</Table.Td>
          </Table.Tr>
        ))}
      </Table.Tbody>
    </Table>
  )

  return (
    <>
      <PantallaTaula
        refScroll={refScroll}
        capcalera={
          <>
            <Group justify="space-between" mb="md">
              <Group>
                <Title order={2}>{t('revisions.titol')}</Title>
                <AjudaContextual fitxer="revisionsLloguer" idioma={config.idioma} iconSize={32} />
              </Group>
              {/* L'exportació és de revisions: a "Per fer" (contractes) no hi és. */}
              {!esPerFer && !carregant && (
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
                      disabled={revisionsVisibles.length === 0}
                      onClick={() => setModalExportacioObert(true)}
                    >
                      <Text size="sm">{t('exportacio.menu.desar')}</Text>
                      <Text size="xs" c="dimmed">
                        {t('exportacio.menu.desarAjuda')}
                      </Text>
                    </Menu.Item>
                    <Menu.Item
                      leftSection={<IconMailForward size={16} />}
                      disabled={revisionsVisibles.length === 0 || actualitzantCartes}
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

            <FiltresRevisions
              filtres={filtres}
              onCanvi={canviarFiltres}
              total={total}
              visibles={visibles}
            />

            {carregant && <Text c="dimmed">{t('comu.carregant')}</Text>}
            {!carregant && total === 0 && <Text c="dimmed">{missatgeBuit}</Text>}
            {!carregant && total > 0 && visibles === 0 && (
              <Text c="dimmed">{t('revisions.global.capFiltres')}</Text>
            )}
          </>
        }
      >
        {visibles > 0 && (esPerFer ? taulaPerFer : taulaRevisions)}
      </PantallaTaula>

      <ModalExportacio
        obert={modalExportacioObert}
        titol={t('exportacio.revisions.titolDialog')}
        onAcceptar={(format) => {
          setModalExportacioObert(false)
          void exportar(format)
        }}
        onCancellar={() => setModalExportacioObert(false)}
      />
    </>
  )
}

export default Revisions
