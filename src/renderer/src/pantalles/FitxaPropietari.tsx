import { useEffect, useState } from 'react'
import {
  Button,
  Checkbox,
  Fieldset,
  Group,
  Select,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
  Title
} from '@mantine/core'
import { useForm } from '@mantine/form'
import { modals } from '@mantine/modals'
import { notifications } from '@mantine/notifications'
import { IconCheck, IconCornerUpLeft, IconTrash } from '@tabler/icons-react'
import { useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import CanvisSenseDesar from '../components/CanvisSenseDesar'
import PantallaTaula from '../components/PantallaTaula'
import { emailValid, esTractament, ibanValid } from '../../../shared/dadesPersona'
import { buitANull } from '../utils/formulari'
import { esOk } from '../utils/resultat'
import { hiHaCapaOberta } from '../utils/teclat'
import { useTornar } from '../utils/useTornar'
import { TRACTAMENTS } from '../../../shared/tipus'
import type { Propietari, PropietariDades, Representant } from '../../../shared/tipus'

interface Valors {
  tractament: string | null // el desplegable treballa amb text
  nom: string
  cognoms: string
  nif: string
  telefon_1: string
  ck_tel1_wassap: boolean
  ck_tel1_bizum: boolean
  email: string
  iban: string
  domicili: string
  municipi: string
  id_representant: string | null // el desplegable treballa amb text
}

interface PantallaProps {
  propietari: Propietari | null // null = propietari nou
  representants: Representant[]
  onDesat: (propietari: Propietari) => void
}

// La pantalla amb el formulari. Es munta de nou (key) cada cop que es desa.
function PantallaPropietari({
  propietari,
  representants,
  onDesat
}: PantallaProps): React.JSX.Element {
  const { t } = useTranslation()
  const tornarEnrere = useTornar('/propietaris')

  const nomComplet = (p: { nom: string | null; cognoms: string | null }): string =>
    [p.nom, p.cognoms].filter(Boolean).join(' ') || t('propietaris.senseNom')

  // Tractament opcional (En / Na; Don / Doña); el desplegable es pot netejar.
  const opcionsTractament = TRACTAMENTS.map((v) => ({
    value: v,
    label: t(`comu.tractaments.${v}`)
  }))

  const opcions = representants.map((r) => ({
    value: String(r.id),
    label: nomComplet(r) + (r.nif ? ` (${r.nif})` : '')
  }))

  const form = useForm<Valors>({
    initialValues: {
      tractament: propietari?.tractament ?? null,
      nom: propietari?.nom ?? '',
      cognoms: propietari?.cognoms ?? '',
      nif: propietari?.nif ?? '',
      telefon_1: propietari?.telefon_1 ?? '',
      ck_tel1_wassap: propietari?.ck_tel1_wassap ?? false,
      ck_tel1_bizum: propietari?.ck_tel1_bizum ?? false,
      email: propietari?.email ?? '',
      iban: propietari?.iban ?? '',
      domicili: propietari?.domicili ?? '',
      municipi: propietari?.municipi ?? '',
      id_representant: propietari?.id_representant ? String(propietari.id_representant) : null
    },
    validate: {
      nom: (v, vals) =>
        !v.trim() && !vals.cognoms.trim() ? t('propietaris.validacio.nomOCognoms') : null,
      email: (v) => (!v.trim() || emailValid(v) ? null : t('propietaris.validacio.email')),
      iban: (v) => (!v.trim() || ibanValid(v) ? null : t('propietaris.validacio.iban'))
    }
  })

  // Desa el formulari (alta o edició). Retorna el propietari tal com ha quedat a la BD, o null si ha fallat
  // (l'error ja s'ha notificat). L'IBAN el normalitza el Main.
  async function desarValors(v: Valors): Promise<Propietari | null> {
    const dades: PropietariDades = {
      tractament: esTractament(v.tractament) ? v.tractament : null,
      nom: buitANull(v.nom),
      cognoms: buitANull(v.cognoms),
      nif: buitANull(v.nif),
      telefon_1: buitANull(v.telefon_1),
      ck_tel1_wassap: v.ck_tel1_wassap,
      ck_tel1_bizum: v.ck_tel1_bizum,
      email: buitANull(v.email),
      iban: buitANull(v.iban),
      domicili: buitANull(v.domicili),
      municipi: buitANull(v.municipi),
      id_representant: v.id_representant ? Number(v.id_representant) : null
    }
    let desat: Propietari | null = null
    if (propietari) {
      if (!esOk(await window.api.propietaris.actualitzar(propietari.id, dades))) return null
      const r = await window.api.propietaris.obtenirUn(propietari.id)
      if (esOk(r)) desat = r.dades
    } else {
      const r = await window.api.propietaris.crear(dades)
      if (esOk(r)) desat = r.dades
    }
    if (desat === null) return null
    notifications.show({ color: 'green', message: t('propietaris.desat') })
    return desat
  }

  // Desa el formulari (botó Desar i Ctrl+S). La validació mostra els errors als camps.
  function desarFormulari(): void {
    form.onSubmit((v) => {
      void desarValors(v).then((desat) => {
        if (desat !== null) onDesat(desat)
      })
    })()
  }

  // Executa una acció que canvia de pantalla; si hi ha canvis sense desar, pregunta abans.
  function anarAmbGuarda(accio: () => void): void {
    if (!form.isDirty()) {
      accio()
      return
    }
    modals.open({
      title: t('comu.canvisSenseDesar.titol'),
      children: (
        <CanvisSenseDesar
          onDesar={async () => {
            // Si hi ha errors de validació o el desat falla, ens quedem a la pantalla.
            const validacio = form.validate()
            const desat = validacio.hasErrors ? null : await desarValors(form.values)
            modals.closeAll()
            if (desat !== null) accio()
          }}
          onDescartar={() => {
            modals.closeAll()
            accio()
          }}
        />
      )
    })
  }

  const tornar = (): void => anarAmbGuarda(tornarEnrere)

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
        tornarEnrere()
      }
    })
  }

  // Ctrl+S desa; Escape = Tornar, amb la mateixa protecció. Cap dels dos actua si hi ha una finestra o un desplegable
  // visible. Intro NO desa: el formulari no té cap botó d'enviament.
  useEffect(() => {
    function alTeclat(e: KeyboardEvent): void {
      if (e.defaultPrevented) return
      if (hiHaCapaOberta()) return
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault()
        desarFormulari()
      } else if (e.key === 'Escape') {
        tornar()
      }
    }
    window.addEventListener('keydown', alTeclat)
    return () => window.removeEventListener('keydown', alTeclat)
  })

  return (
    <PantallaTaula
      capcalera={
        <Stack gap="sm" mb="md">
          <div>
            <Group justify="space-between">
              <Title order={2}>{propietari ? t('propietaris.editar') : t('propietaris.nou')}</Title>
              <Button
                variant="default"
                leftSection={<IconCornerUpLeft size={16} />}
                onClick={tornar}
              >
                {t('comu.tornar')}
              </Button>
            </Group>

            {propietari && <Text c="dimmed">{nomComplet(propietari)}</Text>}
          </div>
          <Group justify="space-between">
            <Group gap="xs">
              <Button leftSection={<IconCheck size={16} />} onClick={desarFormulari}>
                {t('comu.desar')}
              </Button>
              {propietari && (
                <Button
                  variant="default"
                  color="red"
                  leftSection={<IconTrash size={16} />}
                  onClick={() => demanarEliminar(propietari)}
                >
                  {t('comu.eliminar')}
                </Button>
              )}
            </Group>
          </Group>
        </Stack>
      }
    >
      <Stack>
        <Fieldset legend={t('propietaris.seccions.dades')}>
          <SimpleGrid cols={{ base: 1, sm: 2 }}>
            <Select
              clearable
              data={opcionsTractament}
              placeholder={t('comu.senseTractament')}
              label={t('propietaris.camps.tractament')}
              {...form.getInputProps('tractament')}
            />
            <div />
            <TextInput label={t('propietaris.camps.nom')} {...form.getInputProps('nom')} />
            <TextInput label={t('propietaris.camps.cognoms')} {...form.getInputProps('cognoms')} />
            <TextInput label={t('propietaris.camps.nif')} {...form.getInputProps('nif')} />
            <div>
              <TextInput
                label={t('propietaris.camps.telefon')}
                {...form.getInputProps('telefon_1')}
              />
              <Group mt="xs" gap="lg">
                <Checkbox
                  label={t('propietaris.camps.wassap')}
                  {...form.getInputProps('ck_tel1_wassap', { type: 'checkbox' })}
                />
                <Checkbox
                  label={t('propietaris.camps.bizum')}
                  {...form.getInputProps('ck_tel1_bizum', { type: 'checkbox' })}
                />
              </Group>
            </div>
            <TextInput label={t('propietaris.camps.email')} {...form.getInputProps('email')} />
            <TextInput
              label={t('propietaris.camps.iban')}
              placeholder="ES00 0000 0000 0000 0000 0000"
              {...form.getInputProps('iban')}
            />
          </SimpleGrid>
          <SimpleGrid cols={{ base: 1, sm: 2 }} mt="md">
            <TextInput
              label={t('propietaris.camps.domicili')}
              {...form.getInputProps('domicili')}
            />
            <TextInput
              label={t('propietaris.camps.municipi')}
              {...form.getInputProps('municipi')}
            />
          </SimpleGrid>
        </Fieldset>

        <Fieldset legend={t('propietaris.seccions.representant')}>
          <Select
            clearable
            searchable
            data={opcions}
            nothingFoundMessage={t('comu.capResultat')}
            placeholder={t('propietaris.senseRepresentant')}
            label={t('propietaris.camps.representant')}
            {...form.getInputProps('id_representant')}
          />
        </Fieldset>
      </Stack>
    </PantallaTaula>
  )
}

// /propietaris/nou  i  /propietaris/:id
function FitxaPropietari(): React.JSX.Element {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { id } = useParams() // undefined a /propietaris/nou
  const [propietari, setPropietari] = useState<Propietari | null>(null)
  const [representants, setRepresentants] = useState<Representant[]>([])
  const [carregant, setCarregant] = useState(true)
  // Canvia després de desar: el formulari es torna a muntar amb les dades noves (i sense canvis pendents).
  const [versioForm, setVersioForm] = useState(0)
  const tornarNoTrobat = useTornar('/propietaris')

  useEffect(() => {
    let cancelat = false
    const pPropietari =
      id === undefined ? Promise.resolve(null) : window.api.propietaris.obtenirUn(Number(id))
    Promise.all([pPropietari, window.api.representants.obtenir()]).then(
      ([rPropietari, rRepresentants]) => {
        if (cancelat) return
        if (rPropietari !== null && esOk(rPropietari)) setPropietari(rPropietari.dades)
        if (esOk(rRepresentants)) setRepresentants(rRepresentants.dades)
        setCarregant(false)
      }
    )
    // Si el component es desmunta abans que arribin les respostes, no s'actualitza l'estat.
    return () => {
      cancelat = true
    }
  }, [id])

  const noTrobat = id !== undefined && !carregant && propietari === null

  function alDesar(desat: Propietari): void {
    if (id === undefined) {
      // Propietari nou: passa a ser l'edició d'aquest propietari.
      navigate(`/propietaris/${desat.id}`, { replace: true })
      return
    }
    setPropietari(desat)
    setVersioForm((v) => v + 1)
  }

  return (
    <>
      {carregant && <Text c="dimmed">{t('comu.carregant')}</Text>}

      {noTrobat && (
        <>
          <Text c="dimmed">{t('propietaris.noTrobat')}</Text>
          <Button
            mt="md"
            variant="default"
            leftSection={<IconCornerUpLeft size={16} />}
            onClick={tornarNoTrobat}
          >
            {t('comu.tornar')}
          </Button>
        </>
      )}

      {/* La pantalla es munta un cop carregada: així el formulari comença amb els valors de la BD. */}
      {!carregant && !noTrobat && (
        <PantallaPropietari
          key={versioForm}
          propietari={propietari}
          representants={representants}
          onDesat={alDesar}
        />
      )}
    </>
  )
}

export default FitxaPropietari
