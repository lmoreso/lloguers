import { useEffect, useState } from 'react'
import {
  Button,
  Fieldset,
  Group,
  Select,
  SimpleGrid,
  Stack,
  Text,
  Textarea,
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
import {
  emailValid,
  esTractament,
  ibanValid,
  nifAcceptat,
  nifValid,
  nomComplet,
  normalitzaNif,
  CAMPS_OBLIGATORIS
} from '../../../shared/dadesPersona'
import { buitANull, reglesObligatoris } from '../utils/formulari'
import { esOk } from '../utils/resultat'
import { hiHaCapaOberta } from '../utils/teclat'
import { useTornar } from '../utils/useTornar'
import { TRACTAMENTS } from '../../../shared/tipus'
import type { Representant, RepresentantDades } from '../../../shared/tipus'

interface Valors {
  tractament: string | null // el desplegable treballa amb text
  nom: string
  cognoms: string
  nif: string
  telefon: string
  email: string
  iban: string
  domicili: string
  municipi: string
  comentari: string
}

interface PantallaProps {
  representant: Representant | null // null = representant nou
  onDesat: (representant: Representant) => void
}

// La pantalla amb el formulari. Es munta de nou (key) cada cop que es desa.
function PantallaRepresentant({ representant, onDesat }: PantallaProps): React.JSX.Element {
  const { t } = useTranslation()
  const tornarEnrere = useTornar('/representants')

  const nomMostrat = (r: { nom: string | null; cognoms: string | null }): string =>
    nomComplet(r) || t('representants.senseNom')

  // Tractament opcional (En / Na; Don / Doña); el desplegable es pot netejar.
  const opcionsTractament = TRACTAMENTS.map((v) => ({
    value: v,
    label: t(`comu.tractaments.${v}`)
  }))

  // NIF tal com és a la BD (null en una fitxa nova): si no canvia, no es bloqueja encara que sigui invàlid.
  const nifDesat = representant?.nif ?? null

  const form = useForm<Valors>({
    initialValues: {
      tractament: representant?.tractament ?? null,
      nom: representant?.nom ?? '',
      cognoms: representant?.cognoms ?? '',
      nif: representant?.nif ?? '',
      telefon: representant?.telefon ?? '',
      email: representant?.email ?? '',
      iban: representant?.iban ?? '',
      domicili: representant?.domicili ?? '',
      municipi: representant?.municipi ?? '',
      comentari: representant?.comentari ?? ''
    },
    validate: {
      // Buit o només d'espais: error (també en un registre antic). Les regles de més avall substitueixen la del camp.
      ...reglesObligatoris(CAMPS_OBLIGATORIS.representant, t('comu.obligatori')),
      email: (v) => (!v.trim() || emailValid(v) ? null : t('representants.validacio.email')),
      nif: (v) =>
        !v.trim()
          ? t('comu.obligatori')
          : nifAcceptat(v, nifDesat)
            ? null
            : t('comu.validacio.nif'),
      iban: (v) => (!v.trim() || ibanValid(v) ? null : t('representants.validacio.iban'))
    }
  })

  // Desa el formulari (alta o edició). Retorna el representant tal com ha quedat a la BD, o null si ha fallat
  // (l'error ja s'ha notificat). L'IBAN el normalitza el Main (sense espais i en majúscules).
  async function desarValors(v: Valors): Promise<Representant | null> {
    const dades: RepresentantDades = {
      tractament: esTractament(v.tractament) ? v.tractament : null,
      nom: buitANull(v.nom),
      cognoms: buitANull(v.cognoms),
      nif: buitANull(v.nif),
      telefon: buitANull(v.telefon),
      email: buitANull(v.email),
      iban: buitANull(v.iban),
      domicili: buitANull(v.domicili),
      municipi: buitANull(v.municipi),
      comentari: buitANull(v.comentari)
    }
    let desat: Representant | null = null
    if (representant) {
      if (!esOk(await window.api.representants.actualitzar(representant.id, dades))) return null
      const r = await window.api.representants.obtenirUn(representant.id)
      if (esOk(r)) desat = r.dades
    } else {
      const r = await window.api.representants.crear(dades)
      if (esOk(r)) desat = r.dades
    }
    if (desat === null) return null
    notifications.show({ color: 'green', message: t('representants.desat') })
    return desat
  }

  // El NIF desat és invàlid i no s'ha tocat (i no és buit, que és un error): avís suau, no bloqueja.
  const nifDesatInvalid =
    nifDesat !== null &&
    normalitzaNif(form.values.nif) !== '' &&
    !nifValid(nifDesat) &&
    normalitzaNif(form.values.nif) === normalitzaNif(nifDesat)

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

  function demanarEliminar(r: Representant): void {
    modals.openConfirmModal({
      title: t('representants.eliminar.titol'),
      children: (
        <Text size="sm">{t('representants.eliminar.confirmacio', { nom: nomMostrat(r) })}</Text>
      ),
      labels: { confirm: t('comu.eliminar'), cancel: t('comu.cancellar') },
      confirmProps: { color: 'red' },
      onConfirm: async () => {
        const resposta = await window.api.representants.eliminar(r.id)
        if (!esOk(resposta)) return // p. ex. FK_VIOLADA: representa algun propietari o és signant d'un contracte
        notifications.show({ color: 'green', message: t('representants.eliminat') })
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
          <Group justify="space-between">
            <div>
              <Title order={2}>
                {representant ? t('representants.editar') : t('representants.nou')}
              </Title>
              {representant && <Text c="dimmed">{nomMostrat(representant)}</Text>}
            </div>
            <Button variant="default" leftSection={<IconCornerUpLeft size={16} />} onClick={tornar}>
              {t('comu.tornar')}
            </Button>
          </Group>

          <Group justify="space-between">
            <Group gap="xs">
              <Button leftSection={<IconCheck size={16} />} onClick={desarFormulari}>
                {t('comu.desar')}
              </Button>
              {representant && (
                <Button
                  variant="default"
                  color="red"
                  leftSection={<IconTrash size={16} />}
                  onClick={() => demanarEliminar(representant)}
                >
                  {t('comu.eliminar')}
                </Button>
              )}
            </Group>
          </Group>
        </Stack>
      }
    >
      <Fieldset legend={t('representants.seccions.dades')}>
        <SimpleGrid cols={{ base: 1, sm: 2 }}>
          <Select
            clearable
            data={opcionsTractament}
            placeholder={t('comu.senseTractament')}
            label={t('representants.camps.tractament')}
            {...form.getInputProps('tractament')}
          />
          <div />
          <TextInput
            withAsterisk
            label={t('representants.camps.nom')}
            {...form.getInputProps('nom')}
          />
          <TextInput
            withAsterisk
            label={t('representants.camps.cognoms')}
            {...form.getInputProps('cognoms')}
          />
          <div>
            <TextInput
              withAsterisk
              label={t('representants.camps.nif')}
              {...form.getInputProps('nif')}
            />
            {nifDesatInvalid && (
              <Text size="sm" c="yellow.8" mt={4}>
                {t('comu.validacio.nifDesatInvalid')}
              </Text>
            )}
          </div>
          <TextInput
            withAsterisk
            label={t('representants.camps.domicili')}
            {...form.getInputProps('domicili')}
          />
          <TextInput
            withAsterisk
            label={t('representants.camps.municipi')}
            {...form.getInputProps('municipi')}
          />
          <TextInput label={t('representants.camps.telefon')} {...form.getInputProps('telefon')} />
          <TextInput label={t('representants.camps.email')} {...form.getInputProps('email')} />
          <TextInput
            label={t('representants.camps.iban')}
            placeholder="ES00 0000 0000 0000 0000 0000"
            {...form.getInputProps('iban')}
          />
        </SimpleGrid>
      </Fieldset>
      <Fieldset mt="md" legend={t('comu.comentari')}>
        <Textarea
          autosize
          minRows={4}
          aria-label={t('comu.comentari')}
          {...form.getInputProps('comentari')}
        />
      </Fieldset>
    </PantallaTaula>
  )
}

// /representants/nou  i  /representants/:id
function FitxaRepresentant(): React.JSX.Element {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { id } = useParams() // undefined a /representants/nou
  const [representant, setRepresentant] = useState<Representant | null>(null)
  const [carregant, setCarregant] = useState(id !== undefined)
  // Canvia després de desar: el formulari es torna a muntar amb les dades noves (i sense canvis pendents).
  const [versioForm, setVersioForm] = useState(0)
  const tornarNoTrobat = useTornar('/representants')

  useEffect(() => {
    if (id === undefined) return
    let cancelat = false
    window.api.representants.obtenirUn(Number(id)).then((resposta) => {
      if (cancelat) return
      if (esOk(resposta)) setRepresentant(resposta.dades)
      setCarregant(false)
    })
    // Si el component es desmunta abans que arribi la resposta, no s'actualitza l'estat.
    return () => {
      cancelat = true
    }
  }, [id])

  const noTrobat = id !== undefined && !carregant && representant === null

  function alDesar(desat: Representant): void {
    if (id === undefined) {
      // Representant nou: passa a ser l'edició d'aquest representant.
      navigate(`/representants/${desat.id}`, { replace: true })
      return
    }
    setRepresentant(desat)
    setVersioForm((v) => v + 1)
  }

  return (
    <>
      {carregant && <Text c="dimmed">{t('comu.carregant')}</Text>}

      {noTrobat && (
        <>
          <Text c="dimmed">{t('representants.noTrobat')}</Text>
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
        <PantallaRepresentant key={versioForm} representant={representant} onDesat={alDesar} />
      )}
    </>
  )
}

export default FitxaRepresentant
