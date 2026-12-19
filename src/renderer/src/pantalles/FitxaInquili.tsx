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
import type { Inquili, InquiliDades } from '../../../shared/tipus'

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
  comentari: string
}

interface PantallaProps {
  inquili: Inquili | null // null = inquilí nou
  onDesat: (inquili: Inquili) => void
}

// La pantalla amb el formulari. Es munta de nou (key) cada cop que es desa.
function PantallaInquili({ inquili, onDesat }: PantallaProps): React.JSX.Element {
  const { t } = useTranslation()
  const tornarEnrere = useTornar('/inquilins')

  const nomMostrat = (i: { nom: string | null; cognoms: string | null }): string =>
    nomComplet(i) || t('inquilins.senseNom')

  // Tractament opcional (En / Na; Don / Doña); el desplegable es pot netejar.
  const opcionsTractament = TRACTAMENTS.map((v) => ({
    value: v,
    label: t(`comu.tractaments.${v}`)
  }))

  // NIF tal com és a la BD (null en una fitxa nova): si no canvia, no es bloqueja encara que sigui invàlid.
  const nifDesat = inquili?.nif ?? null

  const form = useForm<Valors>({
    initialValues: {
      tractament: inquili?.tractament ?? null,
      nom: inquili?.nom ?? '',
      cognoms: inquili?.cognoms ?? '',
      nif: inquili?.nif ?? '',
      telefon_1: inquili?.telefon_1 ?? '',
      ck_tel1_wassap: inquili?.ck_tel1_wassap ?? false,
      ck_tel1_bizum: inquili?.ck_tel1_bizum ?? false,
      email: inquili?.email ?? '',
      iban: inquili?.iban ?? '',
      comentari: inquili?.comentari ?? ''
    },
    validate: {
      // Buit o només d'espais: error (també en un registre antic). Les regles de més avall substitueixen la del camp.
      ...reglesObligatoris(CAMPS_OBLIGATORIS.inquili, t('comu.obligatori')),
      email: (v) => (!v.trim() || emailValid(v) ? null : t('inquilins.validacio.email')),
      nif: (v) =>
        !v.trim()
          ? t('comu.obligatori')
          : nifAcceptat(v, nifDesat)
            ? null
            : t('comu.validacio.nif'),
      iban: (v) => (!v.trim() || ibanValid(v) ? null : t('inquilins.validacio.iban'))
    }
  })

  // Desa el formulari (alta o edició). Retorna l'inquilí tal com ha quedat a la BD, o null si ha fallat (l'error ja
  // s'ha notificat). L'IBAN el normalitza el Main.
  async function desarValors(v: Valors): Promise<Inquili | null> {
    const dades: InquiliDades = {
      tractament: esTractament(v.tractament) ? v.tractament : null,
      nom: buitANull(v.nom),
      cognoms: buitANull(v.cognoms),
      nif: buitANull(v.nif),
      telefon_1: buitANull(v.telefon_1),
      ck_tel1_wassap: v.ck_tel1_wassap,
      ck_tel1_bizum: v.ck_tel1_bizum,
      email: buitANull(v.email),
      iban: buitANull(v.iban),
      comentari: buitANull(v.comentari)
    }
    let desat: Inquili | null = null
    if (inquili) {
      if (!esOk(await window.api.inquilins.actualitzar(inquili.id, dades))) return null
      const r = await window.api.inquilins.obtenirUn(inquili.id)
      if (esOk(r)) desat = r.dades
    } else {
      const r = await window.api.inquilins.crear(dades)
      if (esOk(r)) desat = r.dades
    }
    if (desat === null) return null
    notifications.show({ color: 'green', message: t('inquilins.desat') })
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

  function demanarEliminar(i: Inquili): void {
    modals.openConfirmModal({
      title: t('inquilins.eliminar.titol'),
      children: (
        <Text size="sm">{t('inquilins.eliminar.confirmacio', { nom: nomMostrat(i) })}</Text>
      ),
      labels: { confirm: t('comu.eliminar'), cancel: t('comu.cancellar') },
      confirmProps: { color: 'red' },
      onConfirm: async () => {
        const resposta = await window.api.inquilins.eliminar(i.id)
        if (!esOk(resposta)) return // p. ex. FK_VIOLADA: té contractes
        notifications.show({ color: 'green', message: t('inquilins.eliminat') })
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
              <Title order={2}>{inquili ? t('inquilins.editar') : t('inquilins.nou')}</Title>
              {inquili && <Text c="dimmed">{nomMostrat(inquili)}</Text>}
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
              {inquili && (
                <Button
                  variant="default"
                  color="red"
                  leftSection={<IconTrash size={16} />}
                  onClick={() => demanarEliminar(inquili)}
                >
                  {t('comu.eliminar')}
                </Button>
              )}
            </Group>
          </Group>
        </Stack>
      }
    >
      <Fieldset legend={t('inquilins.seccions.dades')}>
        <SimpleGrid cols={{ base: 1, sm: 2 }}>
          <Select
            clearable
            data={opcionsTractament}
            placeholder={t('comu.senseTractament')}
            label={t('inquilins.camps.tractament')}
            {...form.getInputProps('tractament')}
          />
          <div />
          <TextInput withAsterisk label={t('inquilins.camps.nom')} {...form.getInputProps('nom')} />
          <TextInput
            withAsterisk
            label={t('inquilins.camps.cognoms')}
            {...form.getInputProps('cognoms')}
          />
          <div>
            <TextInput
              withAsterisk
              label={t('inquilins.camps.nif')}
              {...form.getInputProps('nif')}
            />
            {nifDesatInvalid && (
              <Text size="sm" c="yellow.8" mt={4}>
                {t('comu.validacio.nifDesatInvalid')}
              </Text>
            )}
          </div>
          <div>
            <TextInput label={t('inquilins.camps.telefon')} {...form.getInputProps('telefon_1')} />
            <Group mt="xs" gap="lg">
              <Checkbox
                label={t('inquilins.camps.wassap')}
                {...form.getInputProps('ck_tel1_wassap', { type: 'checkbox' })}
              />
              <Checkbox
                label={t('inquilins.camps.bizum')}
                {...form.getInputProps('ck_tel1_bizum', { type: 'checkbox' })}
              />
            </Group>
          </div>
          <TextInput label={t('inquilins.camps.email')} {...form.getInputProps('email')} />
          <TextInput
            label={t('inquilins.camps.iban')}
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

// /inquilins/nou  i  /inquilins/:id
function FitxaInquili(): React.JSX.Element {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { id } = useParams() // undefined a /inquilins/nou
  const [inquili, setInquili] = useState<Inquili | null>(null)
  const [carregant, setCarregant] = useState(id !== undefined)
  // Canvia després de desar: el formulari es torna a muntar amb les dades noves (i sense canvis pendents).
  const [versioForm, setVersioForm] = useState(0)
  const tornarNoTrobat = useTornar('/inquilins')

  useEffect(() => {
    if (id === undefined) return
    let cancelat = false
    window.api.inquilins.obtenirUn(Number(id)).then((resposta) => {
      if (cancelat) return
      if (esOk(resposta)) setInquili(resposta.dades)
      setCarregant(false)
    })
    // Si el component es desmunta abans que arribi la resposta, no s'actualitza l'estat.
    return () => {
      cancelat = true
    }
  }, [id])

  const noTrobat = id !== undefined && !carregant && inquili === null

  function alDesar(desat: Inquili): void {
    if (id === undefined) {
      // Inquilí nou: passa a ser l'edició d'aquest inquilí.
      navigate(`/inquilins/${desat.id}`, { replace: true })
      return
    }
    setInquili(desat)
    setVersioForm((v) => v + 1)
  }

  return (
    <>
      {carregant && <Text c="dimmed">{t('comu.carregant')}</Text>}

      {noTrobat && (
        <>
          <Text c="dimmed">{t('inquilins.noTrobat')}</Text>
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
        <PantallaInquili key={versioForm} inquili={inquili} onDesat={alDesar} />
      )}
    </>
  )
}

export default FitxaInquili
