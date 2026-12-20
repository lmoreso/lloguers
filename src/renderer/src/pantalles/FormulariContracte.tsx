import { useEffect, useState, useRef } from 'react'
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
  TextInput,
  Tooltip
} from '@mantine/core'
import { useForm } from '@mantine/form'
import { modals } from '@mantine/modals'
import { notifications } from '@mantine/notifications'
import { IconCurrencyEuro, IconUserEdit } from '@tabler/icons-react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { CampData } from '../components/CampData'
import CampNumeric from '../components/CampNumeric'
import CanvisSenseDesar from '../components/CanvisSenseDesar'
import { adreca } from '../../../shared/utilitats'
import { aNumeroForm, buitANull } from '../utils/formulari'
import { esOk } from '../utils/resultat'
import { MOTIUS_FI } from '../../../shared/tipus'
import { formatIban, ibanValid, nomComplet } from '../../../shared/dadesPersona'
import {
  majusculesReferencia,
  MAX_NUM_REFERENCIA,
  normalitzaReferencia,
  referenciaValida
} from '../../../shared/referenciaContracte'
import { representacioObligatoria } from '../../../shared/signant'
import type { TipusSignant } from '../../../shared/signant'
import { representacioEnCanviarSignant } from '../../../shared/textContracte'
import type { SignantProposta } from '../../../shared/textContracte'
import type {
  CandidatsSignant,
  ConfigObtinguda,
  Contracte,
  ContracteDades,
  DocumentContracte,
  Immoble,
  Inquili,
  MotiuFi,
  Resultat,
  TipusDocumentContracte
} from '../../../shared/tipus'
import { hiHaCapaOberta } from '../utils/teclat'
import { ingresPendent } from '../utils/avisosContracte'
import DocumentUnicContracte from './DocumentUnicContracte'
import { useTornar } from '../utils/useTornar'
import PantallaTaula from '@renderer/components/PantallaTaula'

// Els selectors treballen amb text (id com a string); les dates són text ISO AAAA-MM-DD; els imports, número
// (o text mentre s'escriu).
interface Valors {
  num_referencia: string
  data_inici: string | null
  d_fi_prevista: string | null
  id_inquili: string | null
  id_inquili_2: string | null
  comentaris: string
  lloguer_inicial: number | string
  fianca_adicional: number | string
  lloguer_actual: number | string
  data_ultima_revisio: string | null
  data_fi: string | null
  motiu_fi: string | null
  devolucio_import: number | string
  devolucio_motiu: string
  fianca_import: number | string
  fianca_nc: string
  fianca_data_model2: string | null
  fianca_data_ingres: string | null
  fianca_num_registre: string
  fianca_data_notificacio: string | null
  devolucio_nc: string
  devolucio_data_sollicitud: string | null
  devolucio_data_cobrament: string | null
  fianca_comentari: string
  signant: string | null // 'p:<id>' (propietari) o 'r:<id>' (representant)
  representacio_text: string
  iban_arrendador: string | null // normalitzat (sense espais i en majúscules)
}

// El signant per la part arrendadora en un sol valor del desplegable: 'p:<id>' o 'r:<id>'.
function valorSignant(c: Contracte | null): string | null {
  if (c?.signant_propietari != null) return `p:${c.signant_propietari}`
  if (c?.signant_representant != null) return `r:${c.signant_representant}`
  return null
}

function llegirSignant(v: string | null): { tipus: TipusSignant; id: number } | null {
  if (!v) return null
  return { tipus: v.startsWith('r:') ? 'representant' : 'propietari', id: Number(v.slice(2)) }
}

// Camps de la pestanya "Fiança INCASOL" i de la pestanya "Signants". Els de la pestanya Dades són la resta.
const CAMPS_FIANCA = new Set([
  'fianca_nc',
  'fianca_data_model2',
  'fianca_data_ingres',
  'fianca_num_registre',
  'fianca_data_notificacio',
  'devolucio_nc',
  'devolucio_data_sollicitud',
  'devolucio_data_cobrament',
  'fianca_comentari'
])

// Camps de la pestanya "Dades pel contracte" (valor intern 'signants').
const CAMPS_SIGNANTS = new Set([
  'num_referencia',
  'signant',
  'representacio_text',
  'iban_arrendador'
])

// Pestanya del primer error, en l'ordre de les pestanyes: Dades, Fiança INCASOL i Dades pel contracte.
function pestanyaDelPrimerError(errors: Record<string, unknown>): string {
  const camps = Object.keys(errors)
  if (camps.some((k) => !CAMPS_FIANCA.has(k) && !CAMPS_SIGNANTS.has(k))) return 'dades'
  return camps.some((k) => CAMPS_FIANCA.has(k)) ? 'fianca' : 'signants'
}

// Què rep la capçalera (que dibuixa la fitxa) del formulari.
export interface AccionsCapcalera {
  // Executa una acció que canvia de pantalla; si hi ha canvis sense desar, pregunta abans. Amb `quedarSe`, l'acció
  // es queda a la pantalla (p. ex. exportar): "Desar i continuar" avisa el pare del desat abans de l'acció i
  // "Descartar" torna el formulari als valors carregats.
  anarAmbGuarda: (accio: () => void, quedarSe?: boolean) => void
  // Desa el formulari (el mateix que fa Ctrl+S).
  desar: () => void
  // Torna a la llista de contractes de l'immoble (amb la mateixa protecció).
  tornar: () => void
  // Configuració de l'aplicació
  config: ConfigObtinguda
}

interface Props {
  immoble: Immoble // fix: no es pot canviar ni en crear ni en editar
  contracte: Contracte | null // null = contracte nou
  inquilins: Inquili[]
  // Qui pot signar per la part arrendadora (amb el signant desat, si ja no és candidat).
  candidats: CandidatsSignant
  // Es crida després de desar (alta o edició) amb el contracte tal com ha quedat a la BD.
  onDesat: (contracte: Contracte) => void
  // La fitxa dibuixa la capçalera (títol, subtítol i botons) a dalt del formulari.
  capcalera: (accions: AccionsCapcalera) => React.ReactNode
  // Pestanya activa: viu a la fitxa perquè es conservi quan el formulari es torna a muntar en desar.
  pestanya: string
  onPestanya: (pestanya: string) => void
  // Es crida quan s'afegeix o s'elimina un document des d'un clip (la fitxa refresca la barra d'avisos).
  onDocumentsCanvi: () => void
  // Configuració de l'aplicació
  config: ConfigObtinguda
}

function FormulariContracte({
  immoble,
  contracte,
  inquilins,
  candidats,
  onDesat,
  capcalera,
  pestanya,
  onPestanya,
  onDocumentsCanvi,
  config
}: Props): React.JSX.Element {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const refScroll = useRef<HTMLDivElement>(null)

  // Documents del contracte: els de tipus únic són els que mostren els clips. Es desen a l'instant i no formen part
  // del formulari: no afecten el diàleg de canvis sense desar.
  const [documents, setDocuments] = useState<DocumentContracte[]>([])
  const [versioDocs, setVersioDocs] = useState(0)
  const idContracte = contracte?.id ?? null

  useEffect(() => {
    if (idContracte === null) return
    let cancelat = false
    window.api.documents.obtenir(idContracte).then((resposta) => {
      if (cancelat) return
      if (esOk(resposta)) setDocuments(resposta.dades)
    })
    // Si el component es desmunta abans que arribi la resposta, no s'actualitza l'estat.
    return () => {
      cancelat = true
    }
  }, [idContracte, versioDocs])

  function alCanviDocuments(): void {
    setVersioDocs((v) => v + 1)
    onDocumentsCanvi()
  }

  // Porta a la pantalla de l'inquilí triat ara al desplegable (encara que el contracte no s'hagi desat), preguntant
  // abans si hi ha canvis sense desar. En prémer Tornar allà, s'hi torna aquí.
  function editarInquili(idInquili: string | null): void {
    if (!idInquili) return
    anarAmbGuarda(() => navigate(`/inquilins/${idInquili}`))
  }

  // Desplegable d'inquilí amb la icona d'edició a la dreta (fora del camp, per no barrejar-se amb la fletxa del
  // desplegable). La icona és activa només si hi ha un inquilí triat.
  function campInquili(
    camp: 'id_inquili' | 'id_inquili_2',
    etiquetaCamp: string,
    obligatori: boolean
  ): React.ReactNode {
    const triat = form.values[camp]
    return (
      <Group gap="xs" align="flex-start" wrap="nowrap">
        <Select
          style={{ flex: 1 }}
          withAsterisk={obligatori}
          clearable={!obligatori}
          searchable
          data={opcions}
          nothingFoundMessage={t('comu.capResultat')}
          placeholder={t('contractes.cercarInquili')}
          label={etiquetaCamp}
          {...form.getInputProps(camp)}
        />
        {/* El div fa que el tooltip també surti amb la icona desactivada. L'espai de dalt l'alinea amb el camp. */}
        <Tooltip label={t('contractes.editarInquili')}>
          <div style={{ marginTop: 26 }}>
            <ActionIcon
              variant="default"
              size={36}
              disabled={!triat}
              aria-label={t('contractes.editarInquili')}
              onClick={() => editarInquili(triat)}
            >
              <IconUserEdit size={18} />
            </ActionIcon>
          </div>
        </Tooltip>
      </Group>
    )
  }

  // Etiqueta d'un camp amb la icona del seu document al costat.
  function etiquetaAmbClip(
    text: string,
    tipus: TipusDocumentContracte,
    obligatori?: boolean
  ): React.ReactNode {
    return (
      <Group gap={6} wrap="nowrap">
        <span>{text}</span>
        {obligatori && <span style={{ color: 'var(--mantine-color-red-6)' }}>*</span>}
        <DocumentUnicContracte
          idContracte={idContracte}
          tipus={tipus}
          doc={documents.find((d) => d.tipus === tipus)}
          onCanvi={alCanviDocuments}
        />
      </Group>
    )
  }

  // Nom de l'inquilí per al desplegable; el NIF ajuda a distingir-ne dos de semblants.
  const opcions = inquilins.map((i) => ({
    value: String(i.id),
    label: (nomComplet(i) || t('inquilins.senseNom')) + (i.nif ? ` (${i.nif})` : '')
  }))

  // ---- Signant per la part arrendadora ----

  const nomPersona = (p: { nom: string | null; cognoms: string | null }): string =>
    nomComplet(p) || t('propietaris.senseNom')

  // Un sol desplegable amb dos grups. Els representants diuen a qui representen.
  const opcionsSignant = [
    {
      group: t('contractes.signant.grupPropietaris'),
      items: candidats.propietaris.map((p) => ({ value: `p:${p.id}`, label: nomPersona(p) }))
    },
    {
      group: t('contractes.signant.grupRepresentants'),
      items: candidats.representants.map((r) => ({
        value: `r:${r.id}`,
        label:
          r.representats.length > 0
            ? t('contractes.signant.representa', {
                nom: nomPersona(r),
                representats: r.representats.map(nomPersona).join(', ')
              })
            : nomPersona(r)
      }))
    }
  ].filter((g) => g.items.length > 0)

  // La persona d'un valor del desplegable, tal com surt als candidats (undefined si no hi és).
  function personaSignant(v: string | null): { candidat: boolean } | undefined {
    const s = llegirSignant(v)
    if (!s) return undefined
    const llista = s.tipus === 'propietari' ? candidats.propietaris : candidats.representants
    return llista.find((x) => x.id === s.id)
  }

  // El signant d'un valor del desplegable, amb els textos de les seves relacions si és un representant.
  function signantProposta(v: string | null): SignantProposta | null {
    const s = llegirSignant(v)
    if (!s) return null
    if (s.tipus === 'propietari') return { tipus: s.tipus }
    const r = candidats.representants.find((x) => x.id === s.id)
    return { tipus: s.tipus, textos: r?.textosRepresentacio.map((x) => x.text) ?? [] }
  }

  // El signant desat. Si no ha canviat, no es bloqueja el desat (la propietat de l'immoble pot haver canviat).
  const signantDesat = valorSignant(contracte)

  // ---- IBAN de l'arrendador ----

  // L'IBAN desat: si no ha canviat, no es bloqueja el desat (el propietari pot haver canviat d'IBAN o ja no ser-ho).
  const ibanDesat = contracte?.iban_arrendador ?? null

  // Una opció per IBAN: els titulars i l'IBAN formatejat. El desat que ja no coincideix amb cap propietari, marcat.
  const opcionsIban = candidats.ibans.map((x) => ({
    value: x.iban,
    label: x.candidat
      ? t('contractes.iban.opcio', {
          titulars: x.titulars.map(nomPersona).join(', '),
          iban: formatIban(x.iban)
        })
      : t('contractes.iban.noCoincideixOpcio', { iban: formatIban(x.iban) })
  }))

  // Un nombre >= 0 o buit.
  const nombreOpcional = (v: number | string): string | null => {
    if (v === '') return null
    const n = aNumeroForm(v)
    return n === null || n < 0 ? t('immobles.validacio.numero') : null
  }

  // Suma de la fiança i de la fiança addicional (arrodonida a cèntims, per evitar errors de decimals).
  const sumaFiances = (v: Valors): number =>
    Math.round(
      ((aNumeroForm(v.fianca_import) ?? 0) + (aNumeroForm(v.fianca_adicional) ?? 0)) * 100
    ) / 100

  const form = useForm<Valors>({
    initialValues: {
      num_referencia: contracte?.num_referencia ?? '',
      data_inici: contracte?.data_inici ?? null,
      d_fi_prevista: contracte?.d_fi_prevista ?? null,
      id_inquili: contracte ? String(contracte.id_inquili) : null,
      id_inquili_2: contracte?.id_inquili_2 ? String(contracte.id_inquili_2) : null,
      comentaris: contracte?.comentaris ?? '',
      lloguer_inicial: contracte?.lloguer_inicial ?? '',
      fianca_adicional: contracte?.fianca_adicional ?? 0,
      lloguer_actual: contracte?.lloguer_actual ?? '',
      data_ultima_revisio: contracte?.data_ultima_revisio ?? null,
      data_fi: contracte?.data_fi ?? null,
      motiu_fi: contracte?.motiu_fi ?? null,
      devolucio_import: contracte?.devolucio_import ?? '',
      devolucio_motiu: contracte?.devolucio_motiu ?? '',
      fianca_import: contracte?.fianca_import ?? '',
      fianca_nc: contracte?.fianca_nc ?? '',
      fianca_data_model2: contracte?.fianca_data_model2 ?? null,
      fianca_data_ingres: contracte?.fianca_data_ingres ?? null,
      fianca_num_registre: contracte?.fianca_num_registre ?? '',
      fianca_data_notificacio: contracte?.fianca_data_notificacio ?? null,
      devolucio_nc: contracte?.devolucio_nc ?? '',
      devolucio_data_sollicitud: contracte?.devolucio_data_sollicitud ?? null,
      devolucio_data_cobrament: contracte?.devolucio_data_cobrament ?? null,
      fianca_comentari: contracte?.fianca_comentari ?? '',
      signant: signantDesat,
      representacio_text: contracte?.representacio_text ?? '',
      iban_arrendador: ibanDesat
    },
    validate: {
      // Opcional. Que no es repeteixi en cap altre contracte ho comprova el Main en desar.
      num_referencia: (v) =>
        !v.trim() || referenciaValida(normalitzaReferencia(v))
          ? null
          : t('contractes.validacio.numReferencia', { max: MAX_NUM_REFERENCIA }),
      data_inici: (v) => (v ? null : t('comu.obligatori')),
      d_fi_prevista: (v, vals) => {
        if (!v) return t('comu.obligatori')
        return vals.data_inici && v < vals.data_inici
          ? t('contractes.validacio.fiPrevistaAnterior')
          : null
      },
      data_fi: (v, vals) =>
        v && vals.data_inici && v < vals.data_inici
          ? t('contractes.validacio.dataFiAnterior')
          : null,
      id_inquili: (v) => (v ? null : t('comu.obligatori')),
      id_inquili_2: (v, vals) =>
        v && v === vals.id_inquili ? t('contractes.validacio.mateixInquili') : null,
      lloguer_inicial: (v) => (v === '' ? t('comu.obligatori') : nombreOpcional(v)),
      fianca_adicional: (v) => (v === '' ? t('comu.obligatori') : nombreOpcional(v)),
      fianca_import: nombreOpcional,
      devolucio_import: nombreOpcional,
      // Si l'import a retornar és inferior a la suma de les dues fiances, cal justificar-ho.
      devolucio_motiu: (v, vals) => {
        if (!vals.data_fi || v.trim()) return null
        const retornar = aNumeroForm(vals.devolucio_import)
        return retornar !== null && Math.round(retornar * 100) < Math.round(sumaFiances(vals) * 100)
          ? t('comu.obligatori')
          : null
      },
      // Les parelles de la fiança s'informen juntes: l'error surt al camp que falta.
      fianca_nc: (v, vals) =>
        !v.trim() && vals.fianca_data_model2 ? t('contractes.validacio.parellaModel2') : null,
      fianca_data_model2: (v, vals) =>
        v === null && vals.fianca_nc.trim() ? t('contractes.validacio.parellaModel2') : null,
      fianca_num_registre: (v, vals) =>
        !v.trim() && vals.fianca_data_notificacio
          ? t('contractes.validacio.parellaNotificacio')
          : null,
      fianca_data_notificacio: (v, vals) =>
        v === null && vals.fianca_num_registre.trim()
          ? t('contractes.validacio.parellaNotificacio')
          : null,
      // La devolució: el NC i la data de sol·licitud van junts; l'abonament no és anterior a la sol·licitud, ni la
      // sol·licitud a la fi del contracte.
      devolucio_nc: (v, vals) =>
        !v.trim() && vals.devolucio_data_sollicitud
          ? t('contractes.validacio.parellaDevolucio')
          : null,
      devolucio_data_sollicitud: (v, vals) => {
        if (v === null && vals.devolucio_nc.trim()) {
          return t('contractes.validacio.parellaDevolucio')
        }
        return v && vals.data_fi && v < vals.data_fi ? t('contractes.validacio.solAnterior') : null
      },
      devolucio_data_cobrament: (v, vals) =>
        v && vals.devolucio_data_sollicitud && v < vals.devolucio_data_sollicitud
          ? t('contractes.validacio.cobAnterior')
          : null,
      // Un signant nou ha de ser candidat de l'immoble; el desat sense canvis, no cal.
      signant: (v) =>
        !v || v === signantDesat || personaSignant(v)?.candidat
          ? null
          : t('contractes.validacio.signantNoCandidat'),
      // Obligatori si qui signa no és tota la part arrendadora (només si el signant és nou).
      representacio_text: (v, vals) => {
        const s = llegirSignant(vals.signant)
        if (!s || vals.signant === signantDesat || v.trim()) return null
        return representacioObligatoria(s.tipus, candidats.nombrePropietaris)
          ? t('comu.obligatori')
          : null
      },
      // Si s'informa, ha de ser vàlid; i si és nou, l'IBAN d'un propietari de l'immoble.
      iban_arrendador: (v) => {
        if (!v) return null
        if (!ibanValid(v)) return t('propietaris.validacio.iban')
        if (v === ibanDesat) return null
        return candidats.ibans.some((x) => x.candidat && x.iban === v)
          ? null
          : t('contractes.validacio.ibanNoCandidat')
      }
    }
  })

  const teFi = Boolean(form.values.data_fi)

  const signantTriat = llegirSignant(form.values.signant)
  // L'asterisc avisa sempre; el desat només es bloqueja si el signant és nou (vegeu la validació).
  const textRepresentacioObligatori =
    signantTriat !== null &&
    representacioObligatoria(signantTriat.tipus, candidats.nombrePropietaris)
  // El signant desat que ja no és propietari ni representant d'un propietari de l'immoble: avís suau, no bloqueja.
  const signantJaNoCandidat =
    form.values.signant !== null &&
    form.values.signant === signantDesat &&
    personaSignant(form.values.signant)?.candidat === false

  // L'IBAN desat que ja no coincideix amb cap propietari de l'immoble: avís suau, no bloqueja.
  const ibanJaNoCoincideix =
    form.values.iban_arrendador !== null &&
    form.values.iban_arrendador === ibanDesat &&
    candidats.ibans.some((x) => x.iban === ibanDesat && !x.candidat)

  // El número de referència s'escriu en majúscules. El valor es posa al camp abans de desar-lo al formulari perquè el
  // cursor no salti al final quan s'edita pel mig.
  function canviarReferencia(camp: HTMLInputElement): void {
    const valor = majusculesReferencia(camp.value)
    if (valor !== camp.value) {
      const { selectionStart, selectionEnd } = camp
      camp.value = valor
      camp.setSelectionRange(selectionStart, selectionEnd)
    }
    form.setFieldValue('num_referencia', valor)
  }

  // Si el Main ha rebutjat el desat perquè el número de referència ja el té un altre contracte, l'error surt sota el
  // camp (no com a notificació) i es canvia a la seva pestanya.
  function referenciaDuplicada(r: Resultat<unknown>): boolean {
    if (r.ok || r.error !== 'REFERENCIA_DUPLICADA') return false
    form.setFieldError('num_referencia', t('errors.REFERENCIA_DUPLICADA'))
    onPestanya('signants')
    return true
  }

  // Esborrar el signant buida el text de representació (que queda desactivat). En triar un signant, el text passa a
  // ser el proposat per a aquest signant si és buit o encara és el proposat per a l'anterior; un text escrit per
  // l'usuari no es toca (vegeu `representacioEnCanviarSignant`).
  function canviarSignant(v: string | null): void {
    const anterior = signantProposta(form.values.signant)
    form.setFieldValue('signant', v)
    form.setFieldValue(
      'representacio_text',
      representacioEnCanviarSignant(
        form.values.representacio_text,
        anterior,
        signantProposta(v),
        candidats.nombrePropietaris,
        config.idioma
      )
    )
  }

  const retornarForm = aNumeroForm(form.values.devolucio_import)
  const justificacioObligatoria =
    teFi &&
    retornarForm !== null &&
    Math.round(retornarForm * 100) < Math.round(sumaFiances(form.values) * 100)

  // Esborrar la data de fi buida les dades que només tenen sentit amb el contracte tancat, i les desactiva. En posar
  // la data de fi per primer cop, l'import a retornar surt amb la suma de les dues fiances (si encara és buit).
  function canviarDataFi(v: string | null): void {
    const teFiAbans = Boolean(form.values.data_fi)
    form.setFieldValue('data_fi', v)
    if (!v) {
      form.setValues({
        motiu_fi: null,
        devolucio_import: '',
        devolucio_motiu: '',
        devolucio_nc: '',
        devolucio_data_sollicitud: null,
        devolucio_data_cobrament: null
      })
      return
    }
    if (!teFiAbans && form.values.devolucio_import === '') {
      const suma = sumaFiances(form.values)
      if (suma > 0) form.setFieldValue('devolucio_import', suma)
    }
  }

  // Desa el formulari (alta o edició). Retorna el contracte tal com ha quedat a la BD, o null si ha fallat
  // (l'error ja s'ha notificat).
  async function desarValors(v: Valors): Promise<Contracte | null> {
    // Els camps obligatoris ja estan validats: els `as` només ajusten el tipus.
    const lloguerInicial = aNumeroForm(v.lloguer_inicial) as number
    const signant = llegirSignant(v.signant)
    const dades: ContracteDades = {
      id_inmoble: immoble.id,
      num_referencia: buitANull(normalitzaReferencia(v.num_referencia)),
      data_inici: v.data_inici as string,
      data_fi: v.data_fi,
      motiu_fi: (v.motiu_fi as MotiuFi | null) ?? null,
      id_inquili: Number(v.id_inquili),
      id_inquili_2: v.id_inquili_2 ? Number(v.id_inquili_2) : null,
      d_fi_prevista: v.d_fi_prevista as string,
      lloguer_inicial: lloguerInicial,
      // El lloguer actual i la data de l'última revisió els canvien només les revisions: en actualitzar, el Main
      // ignora aquests dos valors. En crear, els fixa a partir del lloguer inicial i de la data d'inici.
      lloguer_actual: contracte ? contracte.lloguer_actual : lloguerInicial,
      data_ultima_revisio: contracte ? contracte.data_ultima_revisio : (v.data_inici as string),
      fianca_adicional: aNumeroForm(v.fianca_adicional) as number,
      fianca_import: aNumeroForm(v.fianca_import),
      fianca_nc: buitANull(v.fianca_nc),
      fianca_data_model2: v.fianca_data_model2,
      fianca_data_ingres: v.fianca_data_ingres,
      fianca_data_notificacio: v.fianca_data_notificacio,
      fianca_num_registre: buitANull(v.fianca_num_registre),
      fianca_comentari: buitANull(v.fianca_comentari),
      devolucio_nc: buitANull(v.devolucio_nc),
      devolucio_data_sollicitud: v.devolucio_data_sollicitud,
      devolucio_data_cobrament: v.devolucio_data_cobrament,
      devolucio_import: aNumeroForm(v.devolucio_import),
      devolucio_motiu: buitANull(v.devolucio_motiu),
      comentaris: buitANull(v.comentaris),
      signant_propietari: signant?.tipus === 'propietari' ? signant.id : null,
      signant_representant: signant?.tipus === 'representant' ? signant.id : null,
      representacio_text: signant ? buitANull(v.representacio_text) : null,
      iban_arrendador: v.iban_arrendador
    }

    let desat: Contracte | null = null
    if (contracte) {
      const rDesat = await window.api.contractes.actualitzar(contracte.id, dades)
      if (referenciaDuplicada(rDesat) || !esOk(rDesat)) return null // p. ex. CONTRACTE_SOLAPAT
      const r = await window.api.contractes.obtenirUn(contracte.id)
      if (esOk(r)) desat = r.dades
    } else {
      const r = await window.api.contractes.crear(dades)
      if (referenciaDuplicada(r)) return null
      if (esOk(r)) desat = r.dades
    }
    if (desat === null) return null

    // Un contracte obert que passa a tancat, amb fiança: queda pendent gestionar la devolució.
    const acabaDeTancar = contracte !== null && contracte.data_fi === null && dades.data_fi !== null
    const teFianca =
      dades.fianca_import !== null ||
      dades.fianca_data_model2 !== null ||
      dades.fianca_data_notificacio !== null
    const avisDevolucio = acabaDeTancar && teFianca
    notifications.show({
      color: avisDevolucio ? 'yellow' : 'green',
      message: avisDevolucio ? t('contractes.desatTancat') : t('contractes.desat')
    })
    // Fiança INCASOL sense la data de l'ingrés: cal gestionar-ne l'ingrés.
    if (ingresPendent(dades)) {
      notifications.show({ color: 'yellow', message: t('contractes.avisIngres') })
    }
    return desat
  }

  async function desar(v: Valors): Promise<void> {
    const desat = await desarValors(v)
    if (desat !== null) onDesat(desat)
  }

  // Desa el formulari (botó Desar i Ctrl+S). Si la validació falla, es canvia a la pestanya del primer error.
  function desarFormulari(): void {
    form.onSubmit(desar, (errors) => onPestanya(pestanyaDelPrimerError(errors)))()
  }

  // Executa una acció que canvia de pantalla; si hi ha canvis sense desar, pregunta abans. Amb `quedarSe` (accions
  // que no surten de la pantalla, com exportar), "Desar i continuar" crida `onDesat` (el pare recarrega les dades i
  // torna a muntar el formulari) abans de l'acció, i "Descartar" torna el formulari als valors carregats.
  function anarAmbGuarda(accio: () => void, quedarSe = false): void {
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
            if (desat === null) return
            if (quedarSe) onDesat(desat)
            accio()
          }}
          onDescartar={() => {
            modals.closeAll()
            if (quedarSe) form.reset()
            accio()
          }}
        />
      )
    })
  }

  // Torna a la pantalla que ha cridat aquesta (la llista de contractes, "Contractes"...), preguntant abans si
  // hi ha canvis sense desar. Si no hi ha cap pantalla anterior, va a la llista de contractes de l'immoble.
  const tornarEnrere = useTornar(`/immobles/${immoble.id}/contractes`)
  const tornar = (): void => anarAmbGuarda(tornarEnrere)

  // El número de referència és a dalt de tot de la seva pestanya: si té un error, s'hi puja perquè es vegi
  // (un duplicat no porta notificació).
  const errorReferencia = form.errors.num_referencia
  useEffect(() => {
    if (errorReferencia) refScroll.current?.scrollTo({ top: 0, behavior: 'instant' })
  }, [errorReferencia])

  // Ctrl+S desa; Escape = Tornar, amb la mateixa protecció. Cap dels dos actua si hi ha una finestra o un
  // desplegable obert (calendari, diàleg de canvis sense desar, revisar lloguer...). Intro NO desa: el formulari no
  // té cap botó d'enviament.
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
      <PantallaTaula
        refScroll={refScroll}
        capcalera={<>{capcalera({ anarAmbGuarda, desar: desarFormulari, tornar, config })}</>}
      >
        <Tabs
          value={pestanya}
          onChange={(v) => {
            v && onPestanya(v)
            refScroll.current?.scrollTo({ top: 0, behavior: 'instant' })
          }}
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
            <Tabs.Tab value="dades">{t('contractes.pestanyes.dades')}</Tabs.Tab>
            <Tabs.Tab value="fianca">{t('contractes.pestanyes.fianca')}</Tabs.Tab>
            <Tabs.Tab value="signants">{t('contractes.pestanyes.signants')}</Tabs.Tab>
          </Tabs.List>

          <Tabs.Panel value="dades" pt="md">
            <Stack>
              <Fieldset legend={t('contractes.seccions.dades')}>
                <SimpleGrid cols={{ base: 1, sm: 2 }}>
                  <TextInput
                    readOnly
                    variant="filled"
                    label={t('contractes.camps.immoble')}
                    value={adreca(immoble)}
                    style={{ gridColumn: '1 / -1' }}
                  />
                  {campInquili('id_inquili', t('contractes.camps.inquili'), true)}
                  {campInquili('id_inquili_2', t('contractes.camps.inquili2'), false)}
                  <CampData
                    // withAsterisk
                    label={etiquetaAmbClip(t('contractes.camps.dataInici'), 'contracte', true)}
                    {...form.getInputProps('data_inici')}
                  />
                  <CampData
                    withAsterisk
                    label={t('contractes.camps.dFiPrevista')}
                    {...form.getInputProps('d_fi_prevista')}
                  />
                </SimpleGrid>
                <Textarea
                  mt="md"
                  autosize
                  minRows={2}
                  label={t('contractes.camps.comentaris')}
                  {...form.getInputProps('comentaris')}
                />
              </Fieldset>

              <Fieldset legend={t('contractes.seccions.lloguer')}>
                <SimpleGrid cols={{ base: 1, sm: 3 }}>
                  <CampNumeric
                    withAsterisk
                    tipus="import"
                    label={t('contractes.camps.lloguerInicial')}
                    {...form.getInputProps('lloguer_inicial')}
                  />
                  <CampNumeric
                    tipus="import"
                    label={t('contractes.camps.fiancaImport')}
                    {...form.getInputProps('fianca_import')}
                  />
                  <CampNumeric
                    withAsterisk
                    tipus="import"
                    label={t('contractes.camps.fiancaAdicional')}
                    {...form.getInputProps('fianca_adicional')}
                  />
                  {/* El lloguer actual i la data de revisió només existeixen en editar, i només els canvien les revisions. */}
                  {contracte && (
                    <>
                      <CampNumeric
                        readOnly
                        variant="filled"
                        tipus="import"
                        label={t('contractes.camps.lloguerActual')}
                        value={form.values.lloguer_actual}
                      />
                      <CampData
                        readOnly
                        variant="filled"
                        label={t('contractes.camps.dataUltimaRevisio')}
                        value={form.values.data_ultima_revisio}
                      />
                      {/* A la mateixa línia que els dos camps, a la dreta. Porta a la pantalla de revisions (amb la
                        protecció de canvis sense desar), també amb el contracte tancat: llavors és de consulta. */}
                      <Group justify="flex-end" align="flex-end">
                        <Button
                          variant="default"
                          leftSection={<IconCurrencyEuro size={16} />}
                          onClick={() =>
                            anarAmbGuarda(() =>
                              navigate(
                                `/immobles/${immoble.id}/contractes/${contracte.id}/revisions`
                              )
                            )
                          }
                        >
                          {t('contractes.revisar.titol')}
                        </Button>
                      </Group>
                    </>
                  )}
                </SimpleGrid>
              </Fieldset>

              <Fieldset legend={t('contractes.seccions.tancament')}>
                {!teFi && (
                  <Text size="sm" c="dimmed" mb="sm">
                    {t('contractes.nota.senseFi')}
                  </Text>
                )}
                <SimpleGrid cols={{ base: 1, sm: 2 }}>
                  <CampData
                    clearable
                    label={t('contractes.camps.dataFi')}
                    {...form.getInputProps('data_fi')}
                    onChange={canviarDataFi}
                  />
                  <Select
                    clearable
                    disabled={!teFi}
                    data={MOTIUS_FI.map((m) => ({
                      value: m,
                      label: t(`contractes.motiusFi.${m}`)
                    }))}
                    label={t('contractes.camps.motiuFi')}
                    {...form.getInputProps('motiu_fi')}
                  />
                  <CampNumeric
                    disabled={!teFi}
                    tipus="import"
                    label={t('contractes.camps.importARetornar')}
                    {...form.getInputProps('devolucio_import')}
                  />
                </SimpleGrid>
                <Textarea
                  mt="md"
                  autosize
                  minRows={3}
                  disabled={!teFi}
                  withAsterisk={justificacioObligatoria}
                  label={t('contractes.camps.justificacioImport')}
                  {...form.getInputProps('devolucio_motiu')}
                />
              </Fieldset>
            </Stack>
          </Tabs.Panel>

          <Tabs.Panel value="fianca" pt="md">
            <Stack>
              <Fieldset legend={t('contractes.seccions.ingres')}>
                <SimpleGrid cols={{ base: 1, sm: 2 }}>
                  <CampNumeric
                    tipus="import"
                    disabled
                    label={t('contractes.camps.fiancaImport')}
                    // {...form.getInputProps('fianca_import')}
                    value={form.values.fianca_import}
                  />
                  <div />
                  <TextInput
                    label={t('contractes.camps.fiancaNc')}
                    {...form.getInputProps('fianca_nc')}
                  />
                  <CampData
                    clearable
                    label={etiquetaAmbClip(t('contractes.camps.fiancaDataModel2'), 'fianca_model2')}
                    {...form.getInputProps('fianca_data_model2')}
                  />
                  <CampData
                    clearable
                    label={etiquetaAmbClip(t('contractes.camps.fiancaDataIngres'), 'rebut')}
                    // label={t('contractes.camps.fiancaDataIngres')}
                    {...form.getInputProps('fianca_data_ingres')}
                  />
                  <div />
                  <TextInput
                    label={t('contractes.camps.fiancaNumRegistre')}
                    {...form.getInputProps('fianca_num_registre')}
                  />
                  <CampData
                    clearable
                    label={etiquetaAmbClip(
                      t('contractes.camps.fiancaDataNotificacio'),
                      'fianca_notificacio'
                    )}
                    {...form.getInputProps('fianca_data_notificacio')}
                  />
                </SimpleGrid>
              </Fieldset>

              <Fieldset legend={t('contractes.seccions.devolucio')}>
                {!teFi && (
                  <Text size="sm" c="dimmed" mb="sm">
                    {t('contractes.nota.senseFi')}
                  </Text>
                )}
                <SimpleGrid cols={{ base: 1, sm: 2 }}>
                  <TextInput
                    disabled={!teFi}
                    label={t('contractes.camps.devolucioNc')}
                    {...form.getInputProps('devolucio_nc')}
                  />
                  <CampData
                    clearable
                    disabled={!teFi}
                    label={etiquetaAmbClip(
                      t('contractes.camps.devolucioDataSollicitud'),
                      'fianca_model3'
                    )}
                    {...form.getInputProps('devolucio_data_sollicitud')}
                  />
                  <CampData
                    clearable
                    disabled={!teFi}
                    label={t('contractes.camps.devolucioDataCobrament')}
                    {...form.getInputProps('devolucio_data_cobrament')}
                  />
                </SimpleGrid>
              </Fieldset>

              <Fieldset legend={t('contractes.seccions.comentari')}>
                <Textarea
                  autosize
                  minRows={2}
                  label={t('contractes.camps.fiancaComentari')}
                  {...form.getInputProps('fianca_comentari')}
                />
              </Fieldset>
            </Stack>
          </Tabs.Panel>

          <Tabs.Panel value="signants" pt="md">
            <Stack>
              <SimpleGrid cols={{ base: 1, sm: 2 }}>
                <TextInput
                  label={t('contractes.camps.numReferencia')}
                  {...form.getInputProps('num_referencia')}
                  onChange={(e) => canviarReferencia(e.currentTarget)}
                />
              </SimpleGrid>

              <Fieldset legend={t('contractes.seccions.signant')}>
                <SimpleGrid cols={{ base: 1, sm: 2 }}>
                  <div>
                    <Select
                      clearable
                      searchable
                      data={opcionsSignant}
                      nothingFoundMessage={t('comu.capResultat')}
                      placeholder={
                        opcionsSignant.length > 0
                          ? t('contractes.signant.senseSignant')
                          : t('contractes.signant.senseCandidats')
                      }
                      label={t('contractes.camps.signant')}
                      {...form.getInputProps('signant')}
                      onChange={canviarSignant}
                    />
                    {signantJaNoCandidat && (
                      <Text size="sm" c="yellow.8" mt={4}>
                        {t('contractes.signant.jaNoCandidat')}
                      </Text>
                    )}
                  </div>
                </SimpleGrid>
                <Textarea
                  mt="md"
                  autosize
                  minRows={2}
                  disabled={signantTriat === null}
                  withAsterisk={textRepresentacioObligatori}
                  label={t('contractes.camps.representacioText')}
                  description={t('contractes.signant.descripcioText')}
                  {...form.getInputProps('representacio_text')}
                />
              </Fieldset>

              <Fieldset legend={t('contractes.seccions.cobrament')}>
                <SimpleGrid cols={{ base: 1, sm: 2 }}>
                  <div>
                    <Select
                      clearable
                      searchable
                      data={opcionsIban}
                      nothingFoundMessage={t('comu.capResultat')}
                      placeholder={
                        opcionsIban.length > 0
                          ? t('contractes.iban.senseIban')
                          : t('contractes.iban.capPropietariAmbIban')
                      }
                      label={t('contractes.camps.ibanArrendador')}
                      {...form.getInputProps('iban_arrendador')}
                    />
                    {ibanJaNoCoincideix && (
                      <Text size="sm" c="yellow.8" mt={4}>
                        {t('contractes.iban.jaNoCoincideix')}
                      </Text>
                    )}
                  </div>
                </SimpleGrid>
              </Fieldset>
            </Stack>
          </Tabs.Panel>
        </Tabs>
      </PantallaTaula>
    </>
  )
}

export default FormulariContracte
