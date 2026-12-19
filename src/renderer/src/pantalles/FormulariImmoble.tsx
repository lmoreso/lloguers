import { useEffect, useState } from 'react'
import {
  ActionIcon,
  Button,
  Fieldset,
  Group,
  Select,
  SimpleGrid,
  Stack,
  Tabs,
  Text,
  Textarea,
  TextInput
} from '@mantine/core'
import { useForm } from '@mantine/form'
import { randomId } from '@mantine/hooks'
import { modals } from '@mantine/modals'
import { notifications } from '@mantine/notifications'
import { useTranslation } from 'react-i18next'
import { IconPlus, IconTrash } from '@tabler/icons-react'
import CanvisSenseDesar from '../components/CanvisSenseDesar'
import { esOk } from '../utils/resultat'
import type {
  DocumentImmoble,
  Immoble,
  ImmobleDades,
  Propietari,
  PropietariImmoble,
  TipusDocumentImmoble
} from '../../../shared/tipus'
import { aNumeroForm, buitANull } from '../utils/formulari'
import DocumentUnicImmoble from './DocumentUnicImmoble'
import { CampData } from '@renderer/components/CampData'
import CampNumeric from '@renderer/components/CampNumeric'
import { hiHaCapaOberta } from '../utils/teclat'
import { useTornar } from '../utils/useTornar'
import PantallaTaula from '@renderer/components/PantallaTaula'
import { nomComplet } from '../../../shared/dadesPersona'

// Els camps de text són sempre string al formulari; a la BD els buits són NULL.
// Les dates són text ISO AAAA-MM-DD (o null), tal com les desa la BD. Els números (superfícies, imports i
// l'any) són text, amb coma o punt decimal; es converteixen en desar.
interface Valors {
  via: string
  num_via: string
  pis: string
  porta: string
  codi_postal: string
  localitat: string
  provincia: string
  comentari: string
  ref_catastral: string
  superficie_m2: number | string
  superficie_pati: number | string
  superficie_llocs_comuns: number | string
  percentatge_finca: number | string
  val_cadastral_total: number | string
  val_cadastral_constr: number | string
  any_construccio: string
  data_compra: string | null
  valor_compra: number | string
  cert_en_reg: string
  cert_en_class: string
  cert_en_data: string | null
  cert_en_caduc: string | null
  ced_hab_reg: string
  ced_hab_superficie_util: number | string
  ced_hab_llindar_ocupacio: number | string
  ced_hab_data: string | null
  ced_hab_caduc: string | null
  propietaris: FilaPropietari[]
}

// Una fila de la pestanya Propietaris. `clau` només serveix per a la `key` de React; el propietari és text (és el
// que fa servir Select) i el percentatge, com els altres camps numèrics.
interface FilaPropietari {
  clau: string
  id_propietari: string | null
  percentatge: number | string
}

// Un percentatge en centèsimes (enter), per sumar sense errors de decimals (33,33 + 33,33 + 33,34). Igual que el Main.
const centesimes = (v: number | string): number => Math.round((aNumeroForm(v) ?? 0) * 100)

// Camps de la pestanya "Adreça" i de la pestanya "Cadastre". Els de "Certificat i cèdula" són la resta, i els
// propietaris tenen la seva pestanya.
const CAMPS_ADRECA = [
  'via',
  'num_via',
  'pis',
  'porta',
  'codi_postal',
  'localitat',
  'provincia',
  'comentari'
]
const CAMPS_CADASTRE = [
  'ref_catastral',
  'superficie_m2',
  'superficie_pati',
  'superficie_llocs_comuns',
  'percentatge_finca',
  'val_cadastral_total',
  'val_cadastral_constr',
  'any_construccio',
  'data_compra',
  'valor_compra'
]

// Pestanya on hi ha el primer camp amb error, en l'ordre de les pestanyes (els propietaris, els últims).
function pestanyaDelPrimerError(errors: Record<string, unknown>): string {
  if (CAMPS_ADRECA.some((k) => k in errors)) return 'adreca'
  if (CAMPS_CADASTRE.some((k) => k in errors)) return 'cadastre'
  return Object.keys(errors).every((k) => k.startsWith('propietaris'))
    ? 'propietaris'
    : 'certificat'
}

// Què rep la capçalera (que dibuixa la fitxa) del formulari.
export interface AccionsCapcalera {
  // Executa una acció que canvia de pantalla; si hi ha canvis sense desar, pregunta abans.
  anarAmbGuarda: (accio: () => void) => void
  // Desa el formulari (el mateix que fa Ctrl+S).
  desar: () => void
  // Torna a la llista d'Immobles (amb la mateixa protecció).
  tornar: () => void
}

interface Props {
  immoble: Immoble | null
  // Tots els propietaris (per triar-los) i els que té ara l'immoble, amb el seu percentatge.
  propietaris: Propietari[]
  propietarisImmoble: PropietariImmoble[]
  // Es crida després de desar (alta o edició) amb l'immoble tal com ha quedat a la BD.
  onDesat: (immoble: Immoble) => void
  // La fitxa dibuixa la capçalera (títol, avisos i botons) a dalt del formulari.
  capcalera: (accions: AccionsCapcalera) => React.ReactNode
  // Pestanya activa: viu a la fitxa perquè es conservi quan el formulari es torna a muntar en desar.
  pestanya: string
  onPestanya: (pestanya: string) => void
}

function FormulariImmoble({
  immoble,
  propietaris,
  propietarisImmoble,
  onDesat,
  capcalera,
  pestanya,
  onPestanya
}: Props): React.JSX.Element {
  const { t, i18n } = useTranslation()
  const anyActual = new Date().getFullYear()

  // Documents de l'immoble (els de tipus únic són els que es mostren a les icones de les seccions). Es desen a
  // l'instant i no formen part del formulari: no afecten el diàleg de canvis sense desar.
  const [documents, setDocuments] = useState<DocumentImmoble[]>([])
  const [versioDocs, setVersioDocs] = useState(0)
  const idImmoble = immoble?.id ?? null

  useEffect(() => {
    if (idImmoble === null) return
    let cancelat = false
    window.api.documentsImmoble.obtenir(idImmoble).then((resposta) => {
      if (cancelat) return
      if (esOk(resposta)) setDocuments(resposta.dades)
    })
    // Si el component es desmunta abans que arribi la resposta, no s'actualitza l'estat.
    return () => {
      cancelat = true
    }
  }, [idImmoble, versioDocs])

  // Títol d'una secció amb la icona del seu document únic al costat.
  function legenda(titol: string, tipus: TipusDocumentImmoble): React.ReactNode {
    return (
      <Group gap={6} wrap="nowrap">
        <span>{titol}</span>
        <DocumentUnicImmoble
          idInmoble={idImmoble}
          tipus={tipus}
          doc={documents.find((d) => d.tipus === tipus)}
          onCanvi={() => setVersioDocs((v) => v + 1)}
        />
      </Group>
    )
  }

  // Un nombre >= 0 o buit (els imports i les superfícies opcionals).
  const nombreOpcional = (v: number | string): string | null => {
    if (v === '') return null
    const n = aNumeroForm(v)
    return n === null || n < 0 ? t('immobles.validacio.numero') : null
  }

  // Un percentatge en centèsimes, amb els decimals de l'idioma actiu (p. ex. "99,5").
  const formatPercentatge = (cent: number): string =>
    new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 2 }).format(cent / 100)

  // Opcions del desplegable de propietaris: nom i cognoms (i el NIF, si en té), com a la fitxa del propietari.
  const nomMostrat = (p: Propietari): string => nomComplet(p) || t('propietaris.senseNom')
  const opcionsPropietaris = propietaris.map((p) => ({
    value: String(p.id),
    label: nomMostrat(p) + (p.nif ? ` (${p.nif})` : '')
  }))

  const form = useForm<Valors>({
    initialValues: {
      via: immoble?.via ?? '',
      num_via: immoble?.num_via ?? '',
      pis: immoble?.pis ?? '',
      porta: immoble?.porta ?? '',
      codi_postal: immoble?.codi_postal ?? '',
      localitat: immoble?.localitat ?? '',
      provincia: immoble?.provincia ?? '',
      comentari: immoble?.comentari ?? '',
      ref_catastral: immoble?.ref_catastral ?? '',
      superficie_m2: immoble?.superficie_m2 ?? '',
      superficie_pati: immoble?.superficie_pati ?? '',
      superficie_llocs_comuns: immoble?.superficie_llocs_comuns ?? '',
      percentatge_finca: immoble?.percentatge_finca ?? '',
      val_cadastral_total: immoble?.val_cadastral_total ?? '',
      val_cadastral_constr: immoble?.val_cadastral_constr ?? '',
      any_construccio: String(immoble?.any_construccio ?? ''),
      data_compra: immoble?.data_compra ?? null,
      valor_compra: immoble?.valor_compra ?? '',
      cert_en_reg: immoble?.cert_en_reg ?? '',
      cert_en_class: immoble?.cert_en_class ?? '',
      cert_en_data: immoble?.cert_en_data ?? null,
      cert_en_caduc: immoble?.cert_en_caduc ?? null,
      ced_hab_reg: immoble?.ced_hab_reg ?? '',
      ced_hab_superficie_util: immoble?.ced_hab_superficie_util ?? '',
      ced_hab_llindar_ocupacio: immoble?.ced_hab_llindar_ocupacio ?? '',
      ced_hab_data: immoble?.ced_hab_data ?? null,
      ced_hab_caduc: immoble?.ced_hab_caduc ?? null,
      propietaris: propietarisImmoble.map((p) => ({
        clau: randomId(),
        id_propietari: String(p.id_propietari),
        percentatge: p.percentatge
      }))
    },

    validate: {
      via: (v) => (v.trim() ? null : t('comu.obligatori')),
      num_via: (v) => (v.trim() ? null : t('comu.obligatori')),
      pis: (v) => (v.trim() ? null : t('comu.obligatori')),
      codi_postal: (v) => (v.trim() ? null : t('comu.obligatori')),
      localitat: (v) => (v.trim() ? null : t('comu.obligatori')),
      provincia: (v) => (v.trim() ? null : t('comu.obligatori')),
      ref_catastral: (v) => (v.trim() ? null : t('comu.obligatori')),
      superficie_m2: (v) => {
        if (v === '') return t('comu.obligatori')
        const n = aNumeroForm(v)
        return n === null || n < 0 ? t('immobles.validacio.numero') : null
      },
      superficie_pati: nombreOpcional,
      superficie_llocs_comuns: nombreOpcional,
      percentatge_finca: (v) => {
        const e = nombreOpcional(v)
        if (e) return e
        const n = aNumeroForm(v)
        return n !== null && n > 100 ? t('immobles.validacio.percentatgeFinca') : null
      },
      valor_compra: nombreOpcional,
      val_cadastral_total: nombreOpcional,
      // La construcció no pot valer més que el total (si hi són els dos).
      val_cadastral_constr: (v, vals) => {
        const e = nombreOpcional(v)
        if (e) return e
        const constr = aNumeroForm(v)
        const total = aNumeroForm(vals.val_cadastral_total)
        return constr !== null && total !== null && constr > total
          ? t('immobles.validacio.construccioMajor')
          : null
      },
      any_construccio: (v) => {
        if (!v.trim()) return null
        const n = Number(v)
        return Number.isInteger(n) && n >= 1800 && n <= anyActual
          ? null
          : t('immobles.validacio.anyInvalid', { max: anyActual })
      },
      // La compra no pot ser anterior a l'1 de gener de l'any de construcció (si hi són els dos).
      data_compra: (v, vals) => {
        const any = Number(vals.any_construccio)
        return v && vals.any_construccio.trim() && Number.isInteger(any) && v < `${any}-01-01`
          ? t('immobles.validacio.compraAnterior')
          : null
      },
      // La superfície útil no pot superar la superfície (si hi són les dues).
      ced_hab_superficie_util: (v, vals) => {
        const e = nombreOpcional(v)
        if (e) return e
        const util = aNumeroForm(v)
        const sup = aNumeroForm(vals.superficie_m2)
        return util !== null && sup !== null && util > sup
          ? t('immobles.validacio.utilMajor')
          : null
      },
      // Nombre de persones: un enter >= 1, o buit.
      ced_hab_llindar_ocupacio: (v) => {
        if (v === '') return null
        const n = aNumeroForm(v)
        return n !== null && Number.isInteger(n) && n >= 1
          ? null
          : t('immobles.validacio.llindarOcupacio')
      },
      // Cap propietari és obligatori; però si n'hi ha, cada fila ha d'estar completa, sense repetits, i la suma ha
      // de ser exactament 100. El Main torna a comprovar el mateix.
      propietaris: (files) => {
        if (files.length === 0) return null
        if (files.some((f) => !f.id_propietari)) return t('immobles.validacio.propietariBuit')
        if (new Set(files.map((f) => f.id_propietari)).size !== files.length) {
          return t('immobles.validacio.propietariRepetit')
        }
        if (
          files.some((f) => {
            const n = aNumeroForm(f.percentatge)
            return n === null || n <= 0 || n > 100
          })
        ) {
          return t('immobles.validacio.percentatge')
        }
        const suma = files.reduce((acc, f) => acc + centesimes(f.percentatge), 0)
        return suma === 10000
          ? null
          : t('immobles.validacio.suma100', { suma: formatPercentatge(suma) })
      }
    }
  })

  // Desa el formulari (alta o edició). Retorna l'immoble tal com ha quedat a la BD, o null si ha fallat
  // (l'error ja s'ha notificat).
  async function desarValors(v: Valors): Promise<Immoble | null> {
    const dades: ImmobleDades = {
      via: v.via.trim(),
      num_via: v.num_via.trim(),
      pis: v.pis.trim(),
      porta: buitANull(v.porta),
      codi_postal: v.codi_postal.trim(),
      localitat: v.localitat.trim(),
      provincia: v.provincia.trim(),
      ref_catastral: v.ref_catastral.trim(),
      superficie_m2: aNumeroForm(v.superficie_m2) as number, // ja validat: no és buit
      superficie_pati: aNumeroForm(v.superficie_pati),
      superficie_llocs_comuns: aNumeroForm(v.superficie_llocs_comuns),
      percentatge_finca: aNumeroForm(v.percentatge_finca),
      cert_en_reg: buitANull(v.cert_en_reg),
      cert_en_class: buitANull(v.cert_en_class),
      cert_en_data: v.cert_en_data,
      cert_en_caduc: v.cert_en_caduc,
      ced_hab_reg: buitANull(v.ced_hab_reg),
      ced_hab_data: v.ced_hab_data,
      ced_hab_caduc: v.ced_hab_caduc,
      ced_hab_superficie_util: aNumeroForm(v.ced_hab_superficie_util),
      ced_hab_llindar_ocupacio: aNumeroForm(v.ced_hab_llindar_ocupacio),
      val_cadastral_total: aNumeroForm(v.val_cadastral_total),
      val_cadastral_constr: aNumeroForm(v.val_cadastral_constr),
      any_construccio: v.any_construccio.trim() ? Number(v.any_construccio) : null, // ja validat
      data_compra: v.data_compra,
      valor_compra: aNumeroForm(v.valor_compra),
      comentari: buitANull(v.comentari)
    }
    let desat: Immoble | null = null
    if (immoble) {
      if (!esOk(await window.api.inmobles.actualitzar(immoble.id, dades))) return null
      const r = await window.api.inmobles.obtenirUn(immoble.id)
      if (esOk(r)) desat = r.dades
    } else {
      const r = await window.api.inmobles.crear(dades)
      if (esOk(r)) desat = r.dades
    }
    if (desat === null) return null

    // Els propietaris es desen tots alhora (ja validats), només si han canviat o si l'immoble és nou i en té.
    if (form.isDirty('propietaris') || (!immoble && v.propietaris.length > 0)) {
      const files: PropietariImmoble[] = v.propietaris.map((f) => ({
        id_propietari: Number(f.id_propietari),
        percentatge: aNumeroForm(f.percentatge) as number
      }))
      const r = await window.api.propietaris.desarDeImmoble(desat.id, files)
      // En una edició, ens quedem al formulari amb el que s'ha escrit (l'error ja s'ha notificat). En un alta,
      // l'immoble ja existeix: se segueix, perquè tornar a desar no en creï un altre.
      if (!esOk(r) && immoble) return null
    }

    notifications.show({ color: 'green', message: t('immobles.desat') })
    return desat
  }

  async function desar(v: Valors): Promise<void> {
    const desat = await desarValors(v)
    if (desat !== null) onDesat(desat)
  }

  // Suma dels percentatges de les files, en centèsimes (per a la línia de total).
  const sumaPropietaris = form.values.propietaris.reduce(
    (acc, f) => acc + centesimes(f.percentatge),
    0
  )
  // Els propietaris triats a les altres files no es poden tornar a triar.
  const opcionsFila = (index: number): { value: string; label: string }[] => {
    const altres = new Set(
      form.values.propietaris.filter((_, i) => i !== index).map((f) => f.id_propietari)
    )
    return opcionsPropietaris.filter((o) => !altres.has(o.value))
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
            // Si hi ha errors de validació o el desat falla, ens quedem a la pantalla: es tanca el diàleg,
            // es canvia a la pestanya del primer error i els errors es veuen al formulari.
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

  // Torna a la pantalla que ha cridat aquesta (la llista d'Immobles, un altre immoble, "Contractes"...),
  // preguntant abans si hi ha canvis sense desar. Si no n'hi ha cap, va a la llista d'Immobles.
  const tornarEnrere = useTornar('/immobles')
  const tornar = (): void => anarAmbGuarda(tornarEnrere)

  // Desa el formulari (botó Desar i Ctrl+S). Si la validació falla, es canvia a la pestanya del primer error.
  function desarFormulari(): void {
    form.onSubmit(desar, (errors) => onPestanya(pestanyaDelPrimerError(errors)))()
  }

  // Ctrl+S desa; Escape = Tornar, amb la mateixa protecció. Cap dels dos actua si hi ha una finestra o un
  // desplegable visible (calendari, menú d'un clip, diàleg de canvis sense desar...): llavors Escape només tanca això.
  // Intro NO desa: el formulari no té cap botó d'enviament.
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
    <>
      <PantallaTaula capcalera={<>{capcalera({ anarAmbGuarda, desar: desarFormulari, tornar })}</>}>
        {/* Sense <form>: així Intro no desa. Si la validació falla, es canvia a la pestanya del primer error. */}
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
              <Tabs.Tab value="adreca">{t('immobles.pestanyes.adreca')}</Tabs.Tab>
              <Tabs.Tab value="cadastre">{t('immobles.pestanyes.cadastre')}</Tabs.Tab>
              <Tabs.Tab value="certificat">{t('immobles.pestanyes.certificat')}</Tabs.Tab>
              <Tabs.Tab value="propietaris">{t('immobles.pestanyes.propietaris')}</Tabs.Tab>
            </Tabs.List>

            <Tabs.Panel value="adreca" pt="md">
              <Stack>
                <Fieldset legend={t('immobles.seccions.adreca')}>
                  <SimpleGrid cols={{ base: 1, sm: 2 }}>
                    <TextInput
                      withAsterisk
                      label={t('immobles.camps.via')}
                      {...form.getInputProps('via')}
                    />
                    <TextInput
                      withAsterisk
                      label={t('immobles.camps.numVia')}
                      {...form.getInputProps('num_via')}
                    />
                    <TextInput
                      withAsterisk
                      label={t('immobles.camps.pis')}
                      {...form.getInputProps('pis')}
                    />
                    <TextInput label={t('immobles.camps.porta')} {...form.getInputProps('porta')} />
                    <TextInput
                      withAsterisk
                      label={t('immobles.camps.codiPostal')}
                      {...form.getInputProps('codi_postal')}
                    />
                    <TextInput
                      withAsterisk
                      label={t('immobles.camps.localitat')}
                      {...form.getInputProps('localitat')}
                    />
                    <TextInput
                      withAsterisk
                      label={t('immobles.camps.provincia')}
                      {...form.getInputProps('provincia')}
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

            <Tabs.Panel value="cadastre" pt="md">
              <Stack>
                <Fieldset legend={legenda(t('immobles.seccions.cadastre'), 'fitxa_cadastral')}>
                  <SimpleGrid cols={{ base: 1, sm: 2 }}>
                    <TextInput
                      withAsterisk
                      label={t('immobles.camps.refCatastral')}
                      {...form.getInputProps('ref_catastral')}
                    />
                    <CampNumeric
                      withAsterisk
                      tipus="superficie"
                      label={t('immobles.camps.superficieVivenda')}
                      {...form.getInputProps('superficie_m2')}
                    />
                    <CampNumeric
                      tipus="superficie"
                      label={t('immobles.camps.superficiePati')}
                      {...form.getInputProps('superficie_pati')}
                    />
                    <CampNumeric
                      tipus="superficie"
                      label={t('immobles.camps.superficieLlocsComuns')}
                      {...form.getInputProps('superficie_llocs_comuns')}
                    />
                    <CampNumeric
                      tipus="percentatge"
                      label={t('immobles.camps.percentatgeFinca')}
                      {...form.getInputProps('percentatge_finca')}
                    />
                    <div />
                    <CampNumeric
                      tipus="import"
                      label={t('immobles.camps.valCadastralTotal')}
                      {...form.getInputProps('val_cadastral_total')}
                    />
                    <CampNumeric
                      tipus="import"
                      label={t('immobles.camps.valCadastralConstr')}
                      {...form.getInputProps('val_cadastral_constr')}
                    />
                    <TextInput
                      inputMode="numeric"
                      label={t('immobles.camps.anyConstruccio')}
                      {...form.getInputProps('any_construccio')}
                    />
                    <CampData
                      label={t('immobles.camps.dataCompra')}
                      {...form.getInputProps('data_compra')}
                    />
                    <CampNumeric
                      tipus="import"
                      label={t('immobles.camps.valorCompra')}
                      {...form.getInputProps('valor_compra')}
                    />
                  </SimpleGrid>
                </Fieldset>
              </Stack>
            </Tabs.Panel>

            <Tabs.Panel value="certificat" pt="md">
              <Stack>
                <Fieldset
                  legend={legenda(t('immobles.seccions.certificat'), 'certificat_energetic')}
                >
                  <SimpleGrid cols={{ base: 1, sm: 2 }}>
                    <TextInput
                      label={t('immobles.camps.registre')}
                      {...form.getInputProps('cert_en_reg')}
                    />
                    <TextInput
                      label={t('immobles.camps.classe')}
                      {...form.getInputProps('cert_en_class')}
                    />
                    <CampData
                      label={t('immobles.camps.data')}
                      {...form.getInputProps('cert_en_data')}
                    />
                    <CampData
                      label={t('immobles.camps.caducitat')}
                      {...form.getInputProps('cert_en_caduc')}
                    />
                  </SimpleGrid>
                </Fieldset>

                <Fieldset legend={legenda(t('immobles.seccions.cedula'), 'cedula_habitabilitat')}>
                  <SimpleGrid cols={{ base: 1, sm: 2 }}>
                    <TextInput
                      label={t('immobles.camps.registre')}
                      {...form.getInputProps('ced_hab_reg')}
                    />
                    <div />
                    <CampNumeric
                      tipus="superficie"
                      label={t('immobles.camps.superficieUtil')}
                      {...form.getInputProps('ced_hab_superficie_util')}
                    />
                    <CampNumeric
                      tipus="unitats"
                      label={t('immobles.camps.llindarOcupacio')}
                      {...form.getInputProps('ced_hab_llindar_ocupacio')}
                    />
                    <CampData
                      label={t('immobles.camps.data')}
                      {...form.getInputProps('ced_hab_data')}
                    />
                    <CampData
                      label={t('immobles.camps.caducitat')}
                      {...form.getInputProps('ced_hab_caduc')}
                    />
                  </SimpleGrid>
                </Fieldset>
              </Stack>
            </Tabs.Panel>

            <Tabs.Panel value="propietaris" pt="md">
              <Fieldset legend={t('immobles.seccions.propietaris')}>
                <Stack gap="sm">
                  {propietaris.length === 0 && (
                    <Text c="dimmed" size="sm">
                      {t('immobles.propietaris.senseCataleg')}
                    </Text>
                  )}
                  {propietaris.length > 0 && form.values.propietaris.length === 0 && (
                    <Text c="dimmed" size="sm">
                      {t('immobles.propietaris.cap')}
                    </Text>
                  )}

                  {form.values.propietaris.map((fila, index) => (
                    <Group key={fila.clau} gap="xs" align="flex-end" wrap="nowrap">
                      <Select
                        style={{ flex: 1 }}
                        withAsterisk
                        searchable
                        data={opcionsFila(index)}
                        nothingFoundMessage={t('comu.capResultat')}
                        label={t('immobles.camps.propietari')}
                        {...form.getInputProps(`propietaris.${index}.id_propietari`)}
                      />
                      <CampNumeric
                        w={140}
                        withAsterisk
                        tipus="percentatge"
                        label={t('immobles.camps.percentatge')}
                        {...form.getInputProps(`propietaris.${index}.percentatge`)}
                      />
                      <ActionIcon
                        variant="default"
                        size={36}
                        color="red"
                        aria-label={t('immobles.propietaris.treure')}
                        title={t('immobles.propietaris.treure')}
                        onClick={() => form.removeListItem('propietaris', index)}
                      >
                        <IconTrash size={18} />
                      </ActionIcon>
                    </Group>
                  ))}

                  {form.values.propietaris.length > 0 && (
                    <Text size="sm" fw={500} c={sumaPropietaris === 10000 ? undefined : 'red'}>
                      {t('immobles.propietaris.total', {
                        suma: formatPercentatge(sumaPropietaris)
                      })}
                    </Text>
                  )}

                  {form.errors.propietaris && (
                    <Text c="red" size="sm">
                      {form.errors.propietaris}
                    </Text>
                  )}

                  <Group>
                    <Button
                      variant="default"
                      leftSection={<IconPlus size={16} />}
                      disabled={form.values.propietaris.length >= propietaris.length}
                      onClick={() =>
                        form.insertListItem('propietaris', {
                          clau: randomId(),
                          id_propietari: null,
                          percentatge: ''
                        })
                      }
                    >
                      {t('immobles.propietaris.afegir')}
                    </Button>
                  </Group>
                </Stack>
              </Fieldset>
            </Tabs.Panel>
          </Tabs>
        </div>
      </PantallaTaula>
    </>
  )
}

export default FormulariImmoble
