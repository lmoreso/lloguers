import { useEffect, useState } from 'react'
import { Alert, Button, Group, Menu, Stack, Text, Title, Tooltip } from '@mantine/core'
import {
  IconArrowRight,
  IconCheck,
  IconChevronDown,
  IconCornerUpLeft,
  IconDeviceFloppy,
  IconFileExport,
  IconFiles,
  IconMailForward
} from '@tabler/icons-react'
import { useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { adreca } from '../../../shared/utilitats'
import { esOk } from '../utils/resultat'
import FormulariContracte from './FormulariContracte'
import type { AccionsCapcalera } from './FormulariContracte'
import type {
  CandidatsSignant,
  Contracte,
  Immoble,
  Inquili,
  ContracteLlistat,
  ConfigObtinguda,
  FilaDades,
  FormatExportacio,
  Propietari
} from '../../../shared/tipus'
import { modals } from '@mantine/modals'
import { notifications } from '@mantine/notifications'
import { IconPlus, IconTrash } from '@tabler/icons-react'
import { formatData } from '../../../shared/utilitats'
import { nomInquili } from '../utils/inquilins'
import {
  avisos,
  cartaPendent,
  devolucioPendent,
  documentsQueFalten,
  faltaSignant,
  ingresPendent
} from '../utils/avisosContracte'
import { useTornar } from '../utils/useTornar'
import { navegarContractes } from '@renderer/utils/navegarContractes'
import ModalExportacio from '@renderer/components/ModalExportacio'
import exportarDades from '@renderer/utils/exportarDades'
import {
  DadesCartesContractes,
  DadesExportacioDetallades,
  nomICognoms
} from '@renderer/utils/exportImmoblesIContractes'

type OpcioExportacio = 'fitxer' | 'cartes'

// Les dades d'un contracte per exportar-lo: la fila (immoble i contracte, com a la llista) i els propietaris
// actuals de l'immoble.
interface DadesContracteExportacio {
  fila: FilaDades
  propietaris: Map<number, Propietari[]>
}

interface Props {
  config: ConfigObtinguda
}

// /immobles/:id/contractes/nou  i  /immobles/:id/contractes/:idContracte
function FitxaContracte({ config }: Props): React.JSX.Element {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { id, idContracte } = useParams() // idContracte és undefined en un contracte nou
  const [immoble, setImmoble] = useState<Immoble | null>(null)
  const [inquilins, setInquilins] = useState<Inquili[]>([])
  // Qui pot signar per la part arrendadora (amb el signant desat, si ja no és candidat).
  const [candidats, setCandidats] = useState<CandidatsSignant>({
    propietaris: [],
    representants: [],
    nombrePropietaris: 0,
    ibans: []
  })
  const [contracte, setContracte] = useState<Contracte | null>(null)
  const [carregant, setCarregant] = useState(true)
  // Canvia després de desar: el formulari es torna a muntar amb les dades noves (i sense canvis pendents).
  const [versioForm, setVersioForm] = useState(0)
  // Pestanya activa del formulari. Viu aquí perquè es conservi quan el formulari es torna a muntar en desar.
  const [pestanya, setPestanya] = useState('dades')
  // El mateix contracte tal com surt a la llista de l'immoble: porta els indicadors dels documents, que calen
  // per als avisos de dalt.
  const [llistat, setLlistat] = useState<ContracteLlistat | null>(null)
  // Canvia després de desar: es tornen a llegir les dades i els avisos.
  const [versioDades, setVersioDades] = useState(0)
  // Torna a la pantalla que ha cridat aquesta; si no n'hi ha cap, a la llista de l'immoble (o a Immobles, si l'immoble no existeix).
  const tornarEnrere = useTornar(`/immobles/${id}/contractes`)
  // Exportació del contracte. Viu aquí i no al formulari, que es torna a muntar en desar (amb "Desar i continuar" el
  // modal de format es perdria).
  const [modalExportacioObert, setModalExportacioObert] = useState(false)
  const [exportantCartes, setExportantCartes] = useState(false)

  useEffect(() => {
    let cancelat = false
    const pContracte =
      idContracte === undefined
        ? Promise.resolve(null)
        : window.api.contractes.obtenirUn(Number(idContracte))
    const pLlistat =
      idContracte === undefined ? Promise.resolve(null) : window.api.contractes.obtenir(Number(id))
    Promise.all([
      window.api.inmobles.obtenirUn(Number(id)),
      window.api.inquilins.obtenir(),
      pContracte,
      pLlistat,
      window.api.contractes.candidatsSignant(
        Number(id),
        idContracte === undefined ? null : Number(idContracte)
      )
    ]).then(([rImmoble, rInquilins, rContracte, rLlistat, rCandidats]) => {
      if (cancelat) return
      if (esOk(rImmoble)) setImmoble(rImmoble.dades)
      if (esOk(rInquilins)) setInquilins(rInquilins.dades)
      if (esOk(rCandidats)) setCandidats(rCandidats.dades)
      if (rContracte !== null && esOk(rContracte)) setContracte(rContracte.dades)
      if (rLlistat !== null && esOk(rLlistat)) {
        setLlistat(rLlistat.dades.find((c) => c.id === Number(idContracte)) ?? null)
      }
      setCarregant(false)
    })
    // Si el component es desmunta abans que arribin les respostes, no s'actualitza l'estat.
    return () => {
      cancelat = true
    }
  }, [id, idContracte, versioDades])

  // Un contracte que no existeix, o que és d'un altre immoble, es tracta com a no trobat.
  const contracteNoTrobat =
    idContracte !== undefined && (contracte === null || contracte.id_inmoble !== Number(id))
  const noTrobat = !carregant && (immoble === null || contracteNoTrobat)

  function alDesar(desat: Contracte): void {
    if (idContracte === undefined) {
      // Contracte nou: passa a ser l'edició d'aquest contracte.
      navigate(`/immobles/${desat.id_inmoble}/contractes/${desat.id}`, { replace: true })
      return
    }
    setContracte(desat)
    setVersioForm((v) => v + 1)
    setVersioDades((v) => v + 1)
  }

  // Les dades del contracte obert, llegides ara de la BD (després de "Desar i continuar" ja hi són), amb les mateixes
  // columnes que la llista de Contractes. Els propietaris, el de més percentatge primer (ordre de `deImmoble`). Si
  // alguna lectura falla, `esOk` mostra l'error i retorna null: no s'exporta res.
  async function llegirFila(): Promise<DadesContracteExportacio | null> {
    const [rContracte, rImmoble, rDeImmoble, rPropietaris] = await Promise.all([
      window.api.contractes.obtenirUnExt(Number(idContracte)),
      window.api.inmobles.obtenirUn(Number(id)),
      window.api.propietaris.deImmoble(Number(id)),
      window.api.propietaris.obtenir()
    ])
    if (!esOk(rContracte) || !esOk(rImmoble) || !esOk(rDeImmoble) || !esOk(rPropietaris)) {
      return null
    }
    const c = rContracte.dades
    const i = rImmoble.dades
    if (c === null || i === null) {
      notifications.show({ color: 'red', message: t('contractes.noTrobat') })
      return null
    }
    // Omple `caducitat_fi` i `caducitat_revisio`, que surten a l'exportació (a la llista ho fa la mateixa crida).
    avisos(c, config)
    const perId = new Map(rPropietaris.dades.map((p) => [p.id, p]))
    const delImmoble = rDeImmoble.dades.flatMap(
      ({ id_propietari }) => perId.get(id_propietari) ?? []
    )
    return { fila: { immoble: i, contracte: c }, propietaris: new Map([[i.id, delImmoble]]) }
  }

  // "Desar les dades en un fitxer…" (mode usuari, amb el modal de format i el diàleg del sistema).
  async function exportarFitxer(format: FormatExportacio): Promise<void> {
    const dades = await llegirFila()
    if (dades === null) return
    const exportacio = DadesExportacioDetallades([dades.fila], t, dades.propietaris)
    await exportarDades(
      {
        nomFitxer: t('exportacio.ultimsContractes.nomFitxer'),
        titolDialog: t('exportacio.ultimsContractes.titolDialog'),
        format,
        columnes: exportacio.columnes,
        files: exportacio.files
      },
      t
    )
  }

  // "Actualitzar les dades de les cartes" (mode cartes): el fitxer de les cartes passa a tenir només aquest contracte
  // (una fila per a l'arrendador i una per a l'arrendatari). Si l'immoble té més d'un propietari i el contracte no té
  // signant, primer ho pregunta; si l'usuari continua, s'exporta amb el primer propietari com a signant.
  async function actualitzarCartes(): Promise<void> {
    setExportantCartes(true)
    try {
      const dades = await llegirFila()
      if (dades === null) return
      const primer = dades.propietaris.get(dades.fila.immoble.id)?.[0]
      if (dades.fila.contracte && faltaSignant(dades.fila.contracte) && primer) {
        const nom = nomICognoms(primer.nom, primer.cognoms) ?? t('propietaris.senseNom')
        const continuar = await new Promise<boolean>((resolve) =>
          modals.openConfirmModal({
            title: t('contractes.exportar'),
            children: <Text size="sm">{t('contractes.avisSignantExportacio', { nom })}</Text>,
            labels: { confirm: t('comu.continuar'), cancel: t('comu.cancellar') },
            onConfirm: () => resolve(true),
            onCancel: () => resolve(false),
            onClose: () => resolve(false)
          })
        )
        if (!continuar) return
      }
      const { exportacio, exportats } = DadesCartesContractes(
        [dades.fila],
        t,
        dades.propietaris,
        config.idioma
      )
      const resposta = await window.api.cartes.actualitzar('contractes', exportacio)
      if (!esOk(resposta)) return
      notifications.show({
        color: 'green',
        message: t('exportacio.contractesActualitzats', { count: exportats })
      })
    } finally {
      setExportantCartes(false)
    }
  }

  function exportar(opcio: OpcioExportacio): void {
    if (opcio === 'fitxer') setModalExportacioObert(true)
    else void actualitzarCartes()
  }

  function demanarEliminar(c: Contracte): void {
    const nom = (idInquili: number): string => {
      const i = inquilins.find((x) => x.id === idInquili)
      return nomInquili(i?.nom ?? null, i?.cognoms ?? null)
    }
    const noms = [
      nom(c.id_inquili),
      ...(c.id_inquili_2 !== null ? [nom(c.id_inquili_2)] : [])
    ].join(' / ')
    modals.openConfirmModal({
      title: t('contractes.eliminar.titol'),
      children: (
        <Text size="sm">
          {t('contractes.eliminar.confirmacio', {
            inquilins: noms,
            inici: formatData(c.data_inici)
          })}
        </Text>
      ),
      labels: { confirm: t('comu.eliminar'), cancel: t('comu.cancellar') },
      confirmProps: { color: 'red' },
      onConfirm: async () => {
        const resposta = await window.api.contractes.eliminar(c.id)
        if (!esOk(resposta)) return
        notifications.show({ color: 'green', message: t('contractes.eliminat') })
        tornarEnrere()
      }
    })
  }

  const menusAnarA = contracte ? navegarContractes('editar', contracte, t) : null

  // Capçalera: títol, subtítol i una sola fila de botons (Desar i Documents a l'esquerra; Tornar a la dreta). La
  // dibuixa el formulari a dalt de tot, i ens dona `anarAmbGuarda` per preguntar abans de sortir si hi ha
  // canvis sense desar.
  function capcalera({ anarAmbGuarda, desar, tornar, config }: AccionsCapcalera): React.ReactNode {
    return (
      <Stack gap="sm" mb="md">
        <div>
          <Group justify="space-between">
            <Title order={2}>
              {idContracte === undefined ? t('contractes.nou') : t('contractes.editar')}
            </Title>
            <Group>
              {menusAnarA && menusAnarA.length > 0 && (
                <Menu>
                  <Menu.Target>
                    <Button leftSection={<IconArrowRight size={16} />} mt="md">
                      {t('comu.anarA')}
                    </Button>
                  </Menu.Target>
                  <Menu.Dropdown>
                    {menusAnarA.map((menu) => (
                      <Menu.Item
                        key={menu.key}
                        leftSection={menu.icona}
                        //onClick={() => navigate(menu.ruta)}
                        onClick={() => anarAmbGuarda(() => navigate(menu.ruta))}
                      >
                        {menu.literal}
                      </Menu.Item>
                    ))}
                  </Menu.Dropdown>
                </Menu>
              )}
              <Button
                mt="md"
                variant="default"
                onClick={tornar}
                leftSection={<IconCornerUpLeft size={16} />}
              >
                {t('comu.tornar')}
              </Button>
            </Group>
          </Group>

          {immoble && <Text c="dimmed">{adreca(immoble)}</Text>}
        </div>

        {llistat &&
          (() => {
            const linies: string[] = [
              ...avisos(llistat, config).map((a) => t(`contractes.avisos.${a.clau}.${a.estat}`)),
              ...(cartaPendent(llistat) ? [t('contractes.avisCarta')] : []),
              ...(ingresPendent(llistat) ? [t('contractes.avisIngres')] : []),
              ...documentsQueFalten(llistat).map((d) => t(`documents.avis.${d}`)),
              ...(devolucioPendent(llistat) ? [t('contractes.avisos.devolucioPendent')] : [])
            ]
            return linies.length > 0 ? (
              <Alert color="orange">
                <Stack gap={2}>
                  {linies.map((l) => (
                    <Text key={l} size="sm">
                      {l}
                    </Text>
                  ))}
                </Stack>
              </Alert>
            ) : null
          })()}

        <Group justify="space-between">
          <Group gap="xs">
            <Button leftSection={<IconCheck size={16} />} onClick={desar}>
              {t('comu.desar')}
            </Button>
            {contracte && (
              <>
                <Button
                  variant="default"
                  leftSection={<IconFiles size={16} />}
                  onClick={() =>
                    anarAmbGuarda(() =>
                      navigate(
                        `/immobles/${contracte.id_inmoble}/contractes/${contracte.id}/documents`
                      )
                    )
                  }
                >
                  {t('contractes.accions.documents')}
                </Button>
                <Button
                  variant="default"
                  leftSection={<IconPlus size={16} />}
                  onClick={() =>
                    anarAmbGuarda(() =>
                      navigate(`/immobles/${contracte.id_inmoble}/contractes/nou`)
                    )
                  }
                >
                  {t('comu.afegir')}
                </Button>
                <Button
                  variant="default"
                  color="red"
                  leftSection={<IconTrash size={16} />}
                  onClick={() => demanarEliminar(contracte)}
                >
                  {t('comu.eliminar')}
                </Button>
              </>
            )}
            {/* El mateix menú que el de la llista de Contractes, amb aquest contracte sol. En un contracte nou
                (sense desar), desactivat. */}
            <Tooltip label={t('contractes.exportarSenseDesar')} disabled={contracte !== null}>
              <div>
                <Menu position="bottom-end" width={340} disabled={contracte === null}>
                  <Menu.Target>
                    <Button
                      disabled={contracte === null}
                      leftSection={<IconFileExport size={16} />}
                      rightSection={<IconChevronDown size={16} />}
                    >
                      {t('contractes.exportar')}
                    </Button>
                  </Menu.Target>
                  <Menu.Dropdown>
                    <Menu.Item
                      leftSection={<IconDeviceFloppy size={16} />}
                      onClick={() => anarAmbGuarda(() => exportar('fitxer'), true)}
                    >
                      <Text size="sm">{t('exportacio.menu.desar')}</Text>
                      <Text size="xs" c="dimmed">
                        {t('exportacio.menu.desarAjuda')}
                      </Text>
                    </Menu.Item>
                    <Menu.Item
                      leftSection={<IconMailForward size={16} />}
                      disabled={exportantCartes}
                      onClick={() => anarAmbGuarda(() => exportar('cartes'), true)}
                    >
                      <Text size="sm">{t('exportacio.menu.cartes')}</Text>
                      <Text size="xs" c="dimmed">
                        {t('exportacio.menu.cartesAjuda')}
                      </Text>
                    </Menu.Item>
                  </Menu.Dropdown>
                </Menu>
              </div>
            </Tooltip>
          </Group>
        </Group>
      </Stack>
    )
  }

  return (
    <>
      {carregant && <Text c="dimmed">{t('comu.carregant')}</Text>}

      {noTrobat && (
        <>
          <Group justify="space-between">
            <Title order={2}>{t('contractes.editar')}</Title>
            <Button
              mt="md"
              variant="default"
              onClick={tornarEnrere}
              leftSection={<IconCornerUpLeft size={16} />}
            >
              {t('comu.tornar')}
            </Button>
          </Group>
          <Text c="dimmed">
            {immoble === null ? t('immobles.noTrobat') : t('contractes.noTrobat')}
          </Text>
        </>
      )}

      {/* El formulari es munta un cop carregat: així comença amb els valors de la BD. */}
      {!carregant && !noTrobat && immoble && (
        <FormulariContracte
          key={versioForm}
          immoble={immoble}
          contracte={contracte}
          inquilins={inquilins}
          candidats={candidats}
          onDesat={alDesar}
          capcalera={capcalera}
          pestanya={pestanya}
          onPestanya={setPestanya}
          onDocumentsCanvi={() => setVersioDades((v) => v + 1)}
          config={config}
        />
      )}

      <ModalExportacio
        obert={modalExportacioObert}
        titol={t('exportacio.ultimsContractes.titolDialog')}
        onAcceptar={(format) => {
          setModalExportacioObert(false)
          void exportarFitxer(format)
        }}
        onCancellar={() => setModalExportacioObert(false)}
      />
    </>
  )
}

export default FitxaContracte
