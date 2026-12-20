import { useEffect, useState } from 'react'
import {
  ActionIcon,
  Button,
  Checkbox,
  Fieldset,
  Group,
  Menu,
  Select,
  SimpleGrid,
  Stack,
  Tabs,
  Text,
  Textarea,
  TextInput,
  Title
} from '@mantine/core'
import { useForm } from '@mantine/form'
import { randomId } from '@mantine/hooks'
import { modals } from '@mantine/modals'
import { notifications } from '@mantine/notifications'
import {
  IconArrowRight,
  IconCheck,
  IconCornerUpLeft,
  IconList,
  IconPlus,
  IconTrash
} from '@tabler/icons-react'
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
import { immoblesPerPropietari, opcionsImmobles } from '../utils/navegarPropietari'
import { esOk } from '../utils/resultat'
import { hiHaCapaOberta } from '../utils/teclat'
import { useTornar } from '../utils/useTornar'
import { TRACTAMENTS } from '../../../shared/tipus'
import type {
  Propietari,
  PropietariDades,
  RelacioRepresentant,
  Representant
} from '../../../shared/tipus'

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
  comentari: string
  representants: FilaRepresentant[]
}

// Una fila de la llista de representants. `clau` només serveix per a la `key` de React; el representant és text (és
// el que fa servir Select).
interface FilaRepresentant {
  clau: string
  id_representant: string | null
  comentari: string
  representacio_text: string
}

// Pestanya on hi ha el primer camp amb error, en l'ordre de les pestanyes. Els errors de la llista de representants
// porten la fila al nom ("representants.0.id_representant").
function pestanyaDelPrimerError(errors: Record<string, unknown>): string {
  return Object.keys(errors).every((k) => k.startsWith('representants')) ? 'representants' : 'dades'
}

interface PantallaProps {
  propietari: Propietari | null // null = propietari nou
  representants: Representant[] // tots (per triar-los)
  representantsPropietari: RelacioRepresentant[] // els d'aquest propietari, en l'ordre desat
  immoblesPropietari: number[] // ids dels immobles d'aquest propietari; buit en un propietari nou
  onDesat: (propietari: Propietari) => void
  // Pestanya activa: viu a la fitxa perquè es conservi quan el formulari es torna a muntar en desar.
  pestanya: string
  onPestanya: (pestanya: string) => void
}

// La pantalla amb el formulari. Es munta de nou (key) cada cop que es desa.
function PantallaPropietari({
  propietari,
  representants,
  representantsPropietari,
  immoblesPropietari,
  onDesat,
  pestanya,
  onPestanya
}: PantallaProps): React.JSX.Element {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const tornarEnrere = useTornar('/propietaris')

  const nomMostrat = (p: { nom: string | null; cognoms: string | null }): string =>
    nomComplet(p) || t('propietaris.senseNom')

  // Tractament opcional (En / Na; Don / Doña); el desplegable es pot netejar.
  const opcionsTractament = TRACTAMENTS.map((v) => ({
    value: v,
    label: t(`comu.tractaments.${v}`)
  }))

  const opcions = representants.map((r) => ({
    value: String(r.id),
    label: nomMostrat(r) + (r.nif ? ` (${r.nif})` : '')
  }))

  // NIF tal com és a la BD (null en una fitxa nova): si no canvia, no es bloqueja encara que sigui invàlid.
  const nifDesat = propietari?.nif ?? null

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
      comentari: propietari?.comentari ?? '',
      representants: representantsPropietari.map((r) => ({
        clau: randomId(),
        id_representant: String(r.id_representant),
        comentari: r.comentari ?? '',
        representacio_text: r.representacio_text ?? ''
      }))
    },
    validate: {
      // Buit o només d'espais: error (també en un registre antic). Les regles de més avall substitueixen la del camp.
      ...reglesObligatoris(CAMPS_OBLIGATORIS.propietari, t('comu.obligatori')),
      email: (v) => (!v.trim() || emailValid(v) ? null : t('propietaris.validacio.email')),
      nif: (v) =>
        !v.trim()
          ? t('comu.obligatori')
          : nifAcceptat(v, nifDesat)
            ? null
            : t('comu.validacio.nif'),
      iban: (v) =>
        !v.trim() ? t('comu.obligatori') : ibanValid(v) ? null : t('propietaris.validacio.iban'),
      // Cap representant és obligatori; però cada fila ha de tenir-ne un, sense repetits. L'error surt al desplegable
      // de la fila. El Main torna a comprovar el mateix (i que existeixin).
      representants: {
        id_representant: (v, vals) => {
          if (!v) return t('propietaris.validacio.representantBuit')
          return vals.representants.filter((f) => f.id_representant === v).length > 1
            ? t('propietaris.validacio.representantRepetit')
            : null
        }
      }
    }
  })

  // Els representants triats a les altres files no es poden tornar a triar.
  const opcionsFila = (index: number): { value: string; label: string }[] => {
    const altres = new Set(
      form.values.representants.filter((_, i) => i !== index).map((f) => f.id_representant)
    )
    return opcions.filter((o) => !altres.has(o.value))
  }

  // Títol d'una fila: el nom del representant triat, o "Representant N" si encara no se n'ha triat cap.
  const titolFila = (fila: FilaRepresentant, index: number): string => {
    const r = representants.find((x) => String(x.id) === fila.id_representant)
    return r ? nomMostrat(r) : t('propietaris.representants.numero', { n: index + 1 })
  }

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
      comentari: buitANull(v.comentari)
    }
    // Els representants, en l'ordre de la llista. Es desen amb el propietari, en una sola transacció.
    const relacions: RelacioRepresentant[] = v.representants.map((f) => ({
      id_representant: Number(f.id_representant), // ja validat: no és buit
      comentari: buitANull(f.comentari),
      representacio_text: buitANull(f.representacio_text)
    }))
    let desat: Propietari | null = null
    if (propietari) {
      if (!esOk(await window.api.propietaris.actualitzar(propietari.id, dades, relacions)))
        return null
      const r = await window.api.propietaris.obtenirUn(propietari.id)
      if (esOk(r)) desat = r.dades
    } else {
      const r = await window.api.propietaris.crear(dades, relacions)
      if (esOk(r)) desat = r.dades
    }
    if (desat === null) return null
    notifications.show({ color: 'green', message: t('propietaris.desat') })
    return desat
  }

  // El NIF desat és invàlid i no s'ha tocat (i no és buit, que és un error): avís suau, no bloqueja.
  const nifDesatInvalid =
    nifDesat !== null &&
    normalitzaNif(form.values.nif) !== '' &&
    !nifValid(nifDesat) &&
    normalitzaNif(form.values.nif) === normalitzaNif(nifDesat)

  // Desa el formulari (botó Desar i Ctrl+S). Si la validació falla, es canvia a la pestanya del primer error.
  function desarFormulari(): void {
    form.onSubmit(
      (v) => {
        void desarValors(v).then((desat) => {
          if (desat !== null) onDesat(desat)
        })
      },
      (errors) => onPestanya(pestanyaDelPrimerError(errors))
    )()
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
            // Si hi ha errors de validació o el desat falla, ens quedem a la pantalla, a la pestanya del primer error.
            const validacio = form.validate()
            if (validacio.hasErrors) onPestanya(pestanyaDelPrimerError(validacio.errors))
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

  // Opcions d'Immobles del menú "Anar a" (segons quants immobles té, i sempre "Nou immoble"). En un propietari nou
  // (encara sense desar) només hi ha "Nou immoble", desactivat.
  const opcionsImm = propietari ? opcionsImmobles(propietari.id, immoblesPropietari, t) : null

  function demanarEliminar(p: Propietari): void {
    modals.openConfirmModal({
      title: t('propietaris.eliminar.titol'),
      children: (
        <Text size="sm">{t('propietaris.eliminar.confirmacio', { nom: nomMostrat(p) })}</Text>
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
              <Group>
                {/* Menú "Anar a", com el de la fitxa del contracte: passa per la protecció de canvis sense desar. */}
                <Menu>
                  <Menu.Target>
                    <Button leftSection={<IconArrowRight size={16} />}>{t('comu.anarA')}</Button>
                  </Menu.Target>
                  <Menu.Dropdown>
                    {opcionsImm === null ? (
                      <Menu.Item leftSection={<IconPlus size={16} />} disabled>
                        {t('immobles.nou')}
                      </Menu.Item>
                    ) : (
                      opcionsImm.map((o) => (
                        <Menu.Item
                          key={o.key}
                          leftSection={o.icona}
                          onClick={() => anarAmbGuarda(() => o.anar(navigate))}
                        >
                          {o.literal}
                        </Menu.Item>
                      ))
                    )}
                    <Menu.Item
                      leftSection={<IconList size={16} />}
                      onClick={() => anarAmbGuarda(() => navigate('/propietaris'))}
                    >
                      {t('propietaris.llista')}
                    </Menu.Item>
                  </Menu.Dropdown>
                </Menu>
                <Button
                  variant="default"
                  leftSection={<IconCornerUpLeft size={16} />}
                  onClick={tornar}
                >
                  {t('comu.tornar')}
                </Button>
              </Group>
            </Group>

            {propietari && <Text c="dimmed">{nomMostrat(propietari)}</Text>}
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
      {/* Sense <form>: així Intro no desa. */}
      <div>
        <Tabs
          value={pestanya}
          onChange={(v) => v && onPestanya(v)}
          keepMounted
          styles={{
            list: {
              position: 'sticky',
              top: 0,
              zIndex: 10,
              backgroundColor: 'var(--mantine-color-body)'
            }
          }}
        >
          <Tabs.List>
            <Tabs.Tab value="dades">{t('propietaris.pestanyes.dades')}</Tabs.Tab>
            <Tabs.Tab value="representants">{t('propietaris.pestanyes.representants')}</Tabs.Tab>
          </Tabs.List>

          <Tabs.Panel value="dades" pt="md">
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
                  <TextInput
                    withAsterisk
                    label={t('propietaris.camps.nom')}
                    {...form.getInputProps('nom')}
                  />
                  <TextInput
                    withAsterisk
                    label={t('propietaris.camps.cognoms')}
                    {...form.getInputProps('cognoms')}
                  />
                  <div>
                    <TextInput
                      withAsterisk
                      label={t('propietaris.camps.nif')}
                      {...form.getInputProps('nif')}
                    />
                    {nifDesatInvalid && (
                      <Text size="sm" c="yellow.8" mt={4}>
                        {t('comu.validacio.nifDesatInvalid')}
                      </Text>
                    )}
                  </div>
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
                  <TextInput
                    label={t('propietaris.camps.email')}
                    {...form.getInputProps('email')}
                  />
                  <TextInput
                    withAsterisk
                    label={t('propietaris.camps.iban')}
                    placeholder="ES00 0000 0000 0000 0000 0000"
                    {...form.getInputProps('iban')}
                  />
                </SimpleGrid>
                <SimpleGrid cols={{ base: 1, sm: 2 }} mt="md">
                  <TextInput
                    withAsterisk
                    label={t('propietaris.camps.domicili')}
                    {...form.getInputProps('domicili')}
                  />
                  <TextInput
                    withAsterisk
                    label={t('propietaris.camps.municipi')}
                    {...form.getInputProps('municipi')}
                  />
                </SimpleGrid>
              </Fieldset>

              <Fieldset legend={t('comu.comentari')}>
                <Textarea
                  autosize
                  minRows={4}
                  aria-label={t('comu.comentari')}
                  {...form.getInputProps('comentari')}
                />
              </Fieldset>
            </Stack>
          </Tabs.Panel>

          {/* Un Fieldset per representant. L'ordre de la llista és el que es desa. */}
          <Tabs.Panel value="representants" pt="md">
            <Stack>
              {representants.length === 0 && (
                <Text c="dimmed" size="sm">
                  {t('propietaris.representants.senseCataleg')}
                </Text>
              )}
              {representants.length > 0 && form.values.representants.length === 0 && (
                <Text c="dimmed" size="sm">
                  {t('propietaris.representants.cap')}
                </Text>
              )}

              {form.values.representants.map((fila, index) => (
                <Fieldset key={fila.clau} legend={titolFila(fila, index)}>
                  <Stack gap="sm">
                    <Group gap="xs" align="flex-start" wrap="nowrap">
                      <Select
                        style={{ flex: 1 }}
                        withAsterisk
                        searchable
                        data={opcionsFila(index)}
                        nothingFoundMessage={t('comu.capResultat')}
                        label={t('propietaris.camps.representant')}
                        {...form.getInputProps(`representants.${index}.id_representant`)}
                      />
                      {/* A l'alçada del desplegable: el marge és el de l'etiqueta, i així un error a sota no el mou. */}
                      <ActionIcon
                        mt={25}
                        variant="default"
                        size={36}
                        color="red"
                        aria-label={t('propietaris.representants.treure')}
                        title={t('propietaris.representants.treure')}
                        onClick={() => form.removeListItem('representants', index)}
                      >
                        <IconTrash size={18} />
                      </ActionIcon>
                    </Group>
                    <SimpleGrid cols={{ base: 1, sm: 2 }}>
                      {/* La descripció va sota el camp perquè els dos quedin alineats. */}
                      <Textarea
                        autosize
                        minRows={2}
                        label={t('contractes.camps.representacioText')}
                        description={t('propietaris.representants.descripcioText')}
                        inputWrapperOrder={['label', 'input', 'description', 'error']}
                        {...form.getInputProps(`representants.${index}.representacio_text`)}
                      />
                      <Textarea
                        autosize
                        minRows={2}
                        label={t('comu.comentari')}
                        {...form.getInputProps(`representants.${index}.comentari`)}
                      />
                    </SimpleGrid>
                  </Stack>
                </Fieldset>
              ))}

              <Group>
                <Button
                  variant="default"
                  leftSection={<IconPlus size={16} />}
                  disabled={form.values.representants.length >= representants.length}
                  onClick={() =>
                    form.insertListItem('representants', {
                      clau: randomId(),
                      id_representant: null,
                      comentari: '',
                      representacio_text: ''
                    })
                  }
                >
                  {t('propietaris.representants.afegir')}
                </Button>
              </Group>
            </Stack>
          </Tabs.Panel>
        </Tabs>
      </div>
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
  // Els representants d'aquest propietari (en l'ordre desat); buit en un propietari nou.
  const [representantsPropietari, setRepresentantsPropietari] = useState<RelacioRepresentant[]>([])
  // Els immobles d'aquest propietari (ids); buit en un propietari nou.
  const [immoblesPropietari, setImmoblesPropietari] = useState<number[]>([])
  const [carregant, setCarregant] = useState(true)
  // Canvia després de desar: el formulari es torna a muntar amb les dades noves (i sense canvis pendents).
  const [versioForm, setVersioForm] = useState(0)
  // Pestanya activa del formulari. Viu aquí perquè es conservi quan el formulari es torna a muntar en desar.
  const [pestanya, setPestanya] = useState('dades')
  const tornarNoTrobat = useTornar('/propietaris')

  useEffect(() => {
    let cancelat = false
    const pPropietari =
      id === undefined ? Promise.resolve(null) : window.api.propietaris.obtenirUn(Number(id))
    const pDelPropietari =
      id === undefined ? Promise.resolve(null) : window.api.representants.dePropietari(Number(id))
    const pImmobles =
      id === undefined ? Promise.resolve(null) : window.api.propietaris.nomsPerImmoble()
    Promise.all([pPropietari, window.api.representants.obtenir(), pDelPropietari, pImmobles]).then(
      ([rPropietari, rRepresentants, rDelPropietari, rImmobles]) => {
        if (cancelat) return
        if (rImmobles !== null && esOk(rImmobles)) {
          setImmoblesPropietari(immoblesPerPropietari(rImmobles.dades).get(Number(id)) ?? [])
        }
        if (rPropietari !== null && esOk(rPropietari)) setPropietari(rPropietari.dades)
        if (esOk(rRepresentants)) setRepresentants(rRepresentants.dades)
        if (rDelPropietari !== null && esOk(rDelPropietari)) {
          setRepresentantsPropietari(rDelPropietari.dades)
        }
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
    // El formulari es torna a muntar un cop han arribat els representants desats: si es fes abans, començaria amb
    // la llista antiga.
    window.api.representants.dePropietari(desat.id).then((r) => {
      if (esOk(r)) setRepresentantsPropietari(r.dades)
      setPropietari(desat)
      setVersioForm((v) => v + 1)
    })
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
          representantsPropietari={representantsPropietari}
          immoblesPropietari={immoblesPropietari}
          onDesat={alDesar}
          pestanya={pestanya}
          onPestanya={setPestanya}
        />
      )}
    </>
  )
}

export default FitxaPropietari
