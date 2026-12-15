import { useEffect, useState } from 'react'
import { Alert, Button, Group, Stack, Text, Title } from '@mantine/core'
import { modals } from '@mantine/modals'
import { notifications } from '@mantine/notifications'
import {
  IconFileText,
  IconPlus,
  IconTrash,
  IconFiles,
  IconCornerUpLeft,
  IconCheck
} from '@tabler/icons-react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { adreca } from '../../../shared/utilitats'
import { alertes } from '../utils/avisosImmoble'
import { teAvisos } from '../utils/avisosContracte'
import { propietariImmobleNou } from '../utils/navegarPropietari'
import { esOk } from '../utils/resultat'
import FormulariImmoble from './FormulariImmoble'
import type { AccionsCapcalera } from './FormulariImmoble'
import type { ConfigObtinguda, Immoble, Propietari, PropietariImmoble } from '../../../shared/tipus'
import { useTornar } from '../utils/useTornar'

interface Props {
  config: ConfigObtinguda
}
function FitxaImmoble({ config }: Props): React.JSX.Element {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { id } = useParams() // undefined a /immobles/nou
  // Immoble nou creat des d'un propietari (menú "Nou immoble" de Propietaris): aquest propietari surt ja posat.
  const { state } = useLocation()
  const idPropietariNou = id === undefined ? propietariImmobleNou(state) : null
  const [immoble, setImmoble] = useState<Immoble | null>(null)
  // També un immoble nou carrega: cal la llista de propietaris per al desplegable.
  const [carregant, setCarregant] = useState(true)
  // Tots els propietaris (per triar-los) i els d'aquest immoble amb el seu percentatge.
  const [propietaris, setPropietaris] = useState<Propietari[]>([])
  const [propietarisImmoble, setPropietarisImmoble] = useState<PropietariImmoble[]>([])
  // Algun dels contractes que surten a la vista per defecte de "Contractes" d'aquest immoble té algun avís.
  const [contractesAmbAvisos, setContractesAmbAvisos] = useState(false)
  // Canvia després de desar: el formulari es torna a muntar amb les dades noves (i sense canvis pendents).
  const [versioForm, setVersioForm] = useState(0)
  // Pestanya activa del formulari. Viu aquí perquè es conservi quan el formulari es torna a muntar en desar.
  const [pestanya, setPestanya] = useState('adreca')
  // Torna a la pantalla que ha cridat aquesta; si no n'hi ha cap, a la llista d'Immobles.
  const tornarEnrere = useTornar('/immobles')

  useEffect(() => {
    let cancelat = false
    if (id === undefined) {
      window.api.propietaris.obtenir().then((rPropietaris) => {
        if (cancelat) return
        if (esOk(rPropietaris)) {
          setPropietaris(rPropietaris.dades)
          // Ja posat, amb el 100 % (és l'únic): forma part dels valors inicials, així que no compta com a canvi
          // sense desar. Si el propietari ja no existeix, no es posa res.
          if (rPropietaris.dades.some((p) => p.id === idPropietariNou)) {
            setPropietarisImmoble([{ id_propietari: idPropietariNou as number, percentatge: 100 }])
          }
        }
        setCarregant(false)
      })
      return () => {
        cancelat = true
      }
    }
    Promise.all([
      window.api.inmobles.obtenirUn(Number(id)),
      window.api.contractes.ultims(),
      window.api.propietaris.obtenir(),
      window.api.propietaris.deImmoble(Number(id))
    ]).then(([rImmoble, rUltims, rPropietaris, rPropietarisImmoble]) => {
      if (cancelat) return
      if (esOk(rImmoble)) setImmoble(rImmoble.dades)
      if (esOk(rUltims)) {
        setContractesAmbAvisos(
          rUltims.dades.some(
            (x) => x.immoble.id === Number(id) && x.contractes.some((c) => teAvisos(c, config))
          )
        )
      }
      if (esOk(rPropietaris)) setPropietaris(rPropietaris.dades)
      if (esOk(rPropietarisImmoble)) setPropietarisImmoble(rPropietarisImmoble.dades)
      setCarregant(false)
    })
    // Si el component es desmunta abans que arribin les respostes, no s'actualitza l'estat.
    return () => {
      cancelat = true
    }
  }, [config, id, idPropietariNou])

  const noTrobat = id !== undefined && !carregant && immoble === null
  const titol = id !== undefined ? t('immobles.editar') : t('immobles.nou')

  function alDesar(desat: Immoble): void {
    if (id === undefined) {
      // Immoble nou: passa a ser l'edició d'aquest immoble.
      navigate(`/immobles/${desat.id}`, { replace: true })
      return
    }
    // El formulari es torna a muntar un cop han arribat els propietaris desats: si es fes abans, començaria amb
    // els d'abans de desar.
    window.api.propietaris.deImmoble(desat.id).then((r) => {
      if (esOk(r)) setPropietarisImmoble(r.dades)
      setImmoble(desat)
      setVersioForm((v) => v + 1)
    })
  }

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
        tornarEnrere()
      }
    })
  }

  // Capçalera: títol, subtítol, barra d'avisos i una sola fila de botons (accions a l'esquerra; Tornar i Desar
  // a la dreta). Es veu a totes les pestanyes. La dibuixa el formulari a dalt de tot, i ens dona
  // `anarAmbGuarda` per preguntar abans de sortir si hi ha canvis sense desar.
  function capcalera({ anarAmbGuarda, desar, tornar }: AccionsCapcalera): React.ReactNode {
    const alertesImmoble = immoble ? alertes(immoble, config.diesAvisDocumentCaducat) : []
    return (
      <Stack gap="sm" mb="md">
        <div>
          <Group justify="space-between">
            <Title order={2}>{titol}</Title>
            <Button variant="default" onClick={tornar} leftSection={<IconCornerUpLeft size={16} />}>
              {t('comu.tornar')}
            </Button>
          </Group>
          {immoble && (
            <Text c="dimmed">
              {t('immobles.subtitol', { id: immoble.id, adreca: adreca(immoble) })}
            </Text>
          )}
        </div>

        {(alertesImmoble.length > 0 || contractesAmbAvisos) && (
          <Alert color="orange">
            <Stack gap={2}>
              {alertesImmoble.map((a) => (
                <Text key={a.clau} size="sm">
                  {t(`immobles.caducitats.${a.clau}`)}: {t(`immobles.caducitats.${a.estat}`)}
                </Text>
              ))}
              {contractesAmbAvisos && (
                <Text size="sm">{t('immobles.caducitats.contractesAmbAvisos')}</Text>
              )}
            </Stack>
          </Alert>
        )}

        <Group justify="space-between">
          <Group gap="xs">
            <Button onClick={desar} leftSection={<IconCheck size={16} />}>
              {t('comu.desar')}
            </Button>
            {immoble && (
              <>
                <Button
                  variant="default"
                  leftSection={<IconPlus size={16} />}
                  onClick={() => anarAmbGuarda(() => navigate('/immobles/nou'))}
                >
                  {t('immobles.nouBoto')}
                </Button>
                <Button
                  variant="default"
                  leftSection={<IconFileText size={16} />}
                  onClick={() =>
                    anarAmbGuarda(() => navigate(`/immobles/${immoble.id}/contractes`))
                  }
                >
                  {t('contractes.titol')}
                </Button>
                <Button
                  variant="default"
                  leftSection={<IconFiles size={16} />}
                  onClick={() => anarAmbGuarda(() => navigate(`/immobles/${immoble.id}/documents`))}
                >
                  {t('documentsImmoble.boto')}
                </Button>
                <Button
                  variant="default"
                  color="red"
                  leftSection={<IconTrash size={16} />}
                  onClick={() => demanarEliminar(immoble)}
                >
                  {t('comu.eliminar')}
                </Button>
              </>
            )}
          </Group>
        </Group>
      </Stack>
    )
  }

  return (
    <>
      {carregant && (
        <Title order={2} mb="md">
          {titol}
        </Title>
      )}

      {carregant && <Text c="dimmed">{t('comu.carregant')}</Text>}

      {noTrobat && (
        <>
          <Group justify="space-between">
            <Title order={2}>{titol}</Title>
            <Button
              mt="md"
              variant="default"
              onClick={tornarEnrere}
              leftSection={<IconCornerUpLeft size={16} />}
            >
              {t('comu.tornar')}
            </Button>
          </Group>
          <Text c="dimmed">{t('immobles.noTrobat')}</Text>
        </>
      )}

      {/* El formulari es munta un cop carregat: així comença amb els valors de la BD. */}
      {!carregant && !noTrobat && (
        <FormulariImmoble
          key={versioForm}
          immoble={immoble}
          propietaris={propietaris}
          propietarisImmoble={propietarisImmoble}
          onDesat={alDesar}
          capcalera={capcalera}
          pestanya={pestanya}
          onPestanya={setPestanya}
        />
      )}
    </>
  )
}

export default FitxaImmoble
