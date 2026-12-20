import { db } from './database'
import { esborrarCarpetaContracte } from './documents'
import { obtenirInmobles } from './inmobles'
import { ibanValid, normalitzaIban } from '../shared/dadesPersona'
import { normalitzaReferencia, referenciaValida } from '../shared/referenciaContracte'
import { representacioObligatoria } from '../shared/signant'
import { MOTIUS_FI } from '../shared/tipus'
import type {
  CandidatsSignant,
  Contracte,
  ContracteDades,
  ContracteLlistat,
  IbanArrendador,
  ImmobleAmbContractes,
  PersonaSignant,
  RepresentantSignant
} from '../shared/tipus'

// Camps editables d'un contracte: tots els de la taula tret de l'id i dels d'auditoria.
const CAMPS: (keyof ContracteDades)[] = [
  'id_inmoble',
  'num_referencia',
  'data_inici',
  'data_fi',
  'motiu_fi',
  'id_inquili',
  'id_inquili_2',
  'd_fi_prevista',
  'lloguer_inicial',
  'lloguer_actual',
  'data_ultima_revisio',
  'fianca_adicional',
  'fianca_import',
  'fianca_nc',
  'fianca_data_model2',
  'fianca_data_ingres',
  'fianca_data_notificacio',
  'fianca_num_registre',
  'fianca_comentari',
  'devolucio_nc',
  'devolucio_data_sollicitud',
  'devolucio_data_cobrament',
  'devolucio_import',
  'devolucio_motiu',
  'comentaris',
  'signant_propietari',
  'signant_representant',
  'representacio_text',
  'iban_arrendador'
]

const COLUMNES = ['id', ...CAMPS].join(', ')

// Les mateixes columnes amb el prefix de la taula, més els noms i el tractament dels dos inquilins (JOIN), el nom
// del signant (subconsultes per clau primària: el propietari si n'hi ha, si no el representant; així no cal tocar els
// JOIN de cada consulta) i si el contracte té algun document de les classes de la fiança (EXISTS: 0 o 1).
const COLUMNES_LLISTAT = `${['id', ...CAMPS].map((c) => `c.${c}`).join(', ')},
  q.nom AS inquili_nom, q.cognoms AS inquili_cognoms, q.nif AS inquili1_nif, q.telefon_1 AS inquili1_telefon,
  q2.nom AS inquili2_nom, q2.cognoms AS inquili2_cognoms, q2.nif AS inquili2_nif, q2.telefon_1 AS inquili2_telefon,
  q.tractament AS inquili1_tractament, q2.tractament AS inquili2_tractament,
  CASE WHEN c.signant_propietari IS NOT NULL
    THEN (SELECT sp.nom FROM propietaris sp WHERE sp.id = c.signant_propietari)
    ELSE (SELECT sr.nom FROM representants sr WHERE sr.id = c.signant_representant) END AS signant_nom,
  CASE WHEN c.signant_propietari IS NOT NULL
    THEN (SELECT sp.cognoms FROM propietaris sp WHERE sp.id = c.signant_propietari)
    ELSE (SELECT sr.cognoms FROM representants sr WHERE sr.id = c.signant_representant) END AS signant_cognoms,
  CASE WHEN c.signant_propietari IS NOT NULL
    THEN (SELECT sp.nif FROM propietaris sp WHERE sp.id = c.signant_propietari)
    ELSE (SELECT sr.nif FROM representants sr WHERE sr.id = c.signant_representant) END AS signant_nif,
  CASE WHEN c.signant_propietari IS NOT NULL
    THEN (SELECT sp.tractament FROM propietaris sp WHERE sp.id = c.signant_propietari)
    ELSE (SELECT sr.tractament FROM representants sr WHERE sr.id = c.signant_representant) END AS signant_tractament,
  CASE WHEN c.signant_propietari IS NOT NULL
    THEN (SELECT sp.domicili FROM propietaris sp WHERE sp.id = c.signant_propietari)
    ELSE (SELECT sr.domicili FROM representants sr WHERE sr.id = c.signant_representant) END AS signant_domicili,
  CASE WHEN c.signant_propietari IS NOT NULL
    THEN (SELECT sp.municipi FROM propietaris sp WHERE sp.id = c.signant_propietari)
    ELSE (SELECT sr.municipi FROM representants sr WHERE sr.id = c.signant_representant) END AS signant_municipi,
  (SELECT COUNT(*) FROM immoble_propietaris ip WHERE ip.id_inmoble = c.id_inmoble) AS nombre_propietaris,
  EXISTS (SELECT 1 FROM documents_contracte d
    WHERE d.id_contracte = c.id AND d.tipus = 'fianca_model2') AS te_doc_model2,
  EXISTS (SELECT 1 FROM documents_contracte d
    WHERE d.id_contracte = c.id AND d.tipus = 'fianca_notificacio') AS te_doc_notificacio,
  EXISTS (SELECT 1 FROM documents_contracte d
    WHERE d.id_contracte = c.id AND d.tipus = 'rebut') AS te_doc_rebut,
  EXISTS (SELECT 1 FROM documents_contracte d
    WHERE d.id_contracte = c.id AND d.tipus = 'fianca_model3') AS te_doc_model3,
  EXISTS (SELECT 1 FROM revisions_lloguer r
    WHERE r.id_contracte = c.id AND r.data_enviament IS NULL
      AND round(r.increment_aplicat, 2) <> 0) AS carta_pendent`

// Fila tal com surt de SQLite: els indicadors són 0 o 1. El Main els converteix a boolean.
type FilaLlistat = Omit<
  ContracteLlistat,
  | 'te_doc_model2'
  | 'te_doc_notificacio'
  | 'te_doc_model3'
  | 'carta_pendent'
  // Aquests no es guarden a la BD
  | 'caducitat_fi'
  | 'caducitat_revisio'
> & {
  te_doc_model2: number
  te_doc_notificacio: number
  te_doc_model3: number
  carta_pendent: number
}

function aLlistat(f: FilaLlistat): ContracteLlistat {
  return {
    ...f,
    te_doc_model2: f.te_doc_model2 === 1,
    te_doc_notificacio: f.te_doc_notificacio === 1,
    te_doc_model3: f.te_doc_model3 === 1,
    carta_pendent: f.carta_pendent === 1,
    caducitat_fi: null,
    caducitat_revisio: null
  }
}

// Contractes d'un immoble, l'últim primer. S'hi entra només des d'Immobles.
// El segon inquilí és opcional, per això el LEFT JOIN; el primer és obligatori (JOIN).
export function obtenirContractes(idInmoble: number): ContracteLlistat[] {
  const files = db
    .prepare(
      `SELECT ${COLUMNES_LLISTAT}
       FROM contractes c
       JOIN inquilins q ON q.id = c.id_inquili
       LEFT JOIN inquilins q2 ON q2.id = c.id_inquili_2
       WHERE c.id_inmoble = ?
       ORDER BY c.data_inici DESC, c.id DESC`
    )
    .all(idInmoble) as FilaLlistat[]
  return files.map(aLlistat)
}

// Els contractes de cada immoble que encara no han acabat (sense data de fi, o amb data de fi d'avui o
// posterior) més el de data d'inici més recent (en empat, l'id més alt). Així, un immoble amb un contracte
// tancat a futur i un altre de posterior mostra els dos; amb un vigent i un d'antic, només el vigent; i si
// tots han acabat, només l'últim. Els immobles sense contracte hi surten igualment, amb la llista buida.
// Dins d'un immoble, en ordre cronològic. Els immobles, ordenats com a Immobles.
export function obtenirUltimsContractes(): ImmobleAmbContractes[] {
  // "Avui" en hora local (no en UTC, que és el que dona date('now') de SQLite).
  const d = new Date()
  const avui = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

  const files = db
    .prepare(
      `SELECT ${COLUMNES_LLISTAT}
       FROM contractes c
       JOIN inquilins q ON q.id = c.id_inquili
       LEFT JOIN inquilins q2 ON q2.id = c.id_inquili_2
       WHERE c.data_fi IS NULL
          OR c.data_fi >= @avui
          OR c.id = (
            SELECT c2.id FROM contractes c2
            WHERE c2.id_inmoble = c.id_inmoble
            ORDER BY c2.data_inici DESC, c2.id DESC
            LIMIT 1
          )
       ORDER BY c.data_inici, c.id`
    )
    .all({ avui }) as FilaLlistat[]

  const perImmoble = new Map<number, ContracteLlistat[]>()
  for (const f of files) {
    const llista = perImmoble.get(f.id_inmoble) ?? []
    llista.push(aLlistat(f))
    perImmoble.set(f.id_inmoble, llista)
  }
  return obtenirInmobles().map((immoble) => ({
    immoble,
    contractes: perImmoble.get(immoble.id) ?? []
  }))
}

// Tots els contractes de cada immoble, per a la pantalla Contractes (que en filtra la vista al Renderer). Dins
// d'un immoble, el més recent primer (data d'inici descendent; en empat, l'id més alt). Els immobles, ordenats
// com a Immobles; els que no tenen contracte hi surten amb la llista buida.
export function obtenirTotsContractes(): ImmobleAmbContractes[] {
  const files = db
    .prepare(
      `SELECT ${COLUMNES_LLISTAT}
       FROM contractes c
       JOIN inquilins q ON q.id = c.id_inquili
       LEFT JOIN inquilins q2 ON q2.id = c.id_inquili_2
       ORDER BY c.data_inici DESC, c.id DESC`
    )
    .all() as FilaLlistat[]

  const perImmoble = new Map<number, ContracteLlistat[]>()
  for (const f of files) {
    const llista = perImmoble.get(f.id_inmoble) ?? []
    llista.push(aLlistat(f))
    perImmoble.set(f.id_inmoble, llista)
  }
  return obtenirInmobles().map((immoble) => ({
    immoble,
    contractes: perImmoble.get(immoble.id) ?? []
  }))
}

// Últim contracte d'un immoble (només un x immoble)
export function obtenirUltimContracteImmoble(id_inmoble: number): ContracteLlistat | undefined {
  return db
    .prepare(
      `SELECT ${COLUMNES_LLISTAT}
       FROM contractes c
       JOIN inquilins q ON q.id = c.id_inquili
       LEFT JOIN inquilins q2 ON q2.id = c.id_inquili_2
       WHERE c.id = (
            SELECT c2.id FROM contractes c2
            WHERE c2.id_inmoble = c.id_inmoble
            ORDER BY c2.data_inici DESC, c2.id DESC
            LIMIT 1
          )
		  AND c.id_inmoble = ?`
    )
    .get(id_inmoble) as ContracteLlistat | undefined
}

export function obtenirContracte(id: number): Contracte | undefined {
  return db.prepare(`SELECT ${COLUMNES} FROM contractes WHERE id = ?`).get(id) as
    Contracte | undefined
}

export function obtenirContracteExt(id: number): ContracteLlistat | undefined {
  return db
    .prepare(
      `SELECT ${COLUMNES_LLISTAT} FROM contractes c
       JOIN inquilins q ON q.id = c.id_inquili
       LEFT JOIN inquilins q2 ON q2.id = c.id_inquili_2
       WHERE c.id = ?`
    )
    .get(id) as ContracteLlistat | undefined
}

// ---- Signant per la part arrendadora ----

const nomPersona = (a: { nom: string | null; cognoms: string | null }): string =>
  `${a.cognoms ?? ''} ${a.nom ?? ''}`

// Els IBAN dels propietaris de l'immoble (el de més percentatge primer), normalitzats. Un IBAN compartit per diversos
// propietaris hi surt una sola vegada, amb tots els titulars.
function ibansImmoble(idInmoble: number): IbanArrendador[] {
  const files = db
    .prepare(
      `SELECT p.nom, p.cognoms, p.iban
       FROM immoble_propietaris ip
       JOIN propietaris p ON p.id = ip.id_propietari
       WHERE ip.id_inmoble = ? AND p.iban IS NOT NULL AND trim(p.iban) <> ''
       ORDER BY ip.percentatge DESC, ip.id`
    )
    .all(idInmoble) as { nom: string | null; cognoms: string | null; iban: string }[]
  const perIban = new Map<string, IbanArrendador>()
  for (const f of files) {
    const iban = normalitzaIban(f.iban)
    const x = perIban.get(iban) ?? { iban, titulars: [], candidat: true }
    x.titulars.push({ nom: f.nom, cognoms: f.cognoms })
    perIban.set(iban, x)
  }
  return [...perIban.values()]
}

// Qui pot signar un contracte de l'immoble: els seus propietaris (el de més percentatge primer) i els representants
// d'aquests propietaris (una sola vegada cadascun, amb tots els propietaris que representa; ordenats pel nom amb la
// col·lació catalana), amb els textos de representació d'aquestes relacions (en l'ordre dels propietaris). Si es dona `idContracte` i el seu signant desat ja no és candidat, s'hi afegeix amb
// `candidat: false` (perquè el formulari el pugui mostrar). També porta els IBAN dels propietaris (per a l'IBAN de
// l'arrendador), amb el mateix criteri per a l'IBAN desat que ja no coincideix amb cap propietari.
export function candidatsSignant(idInmoble: number, idContracte: number | null): CandidatsSignant {
  if (!Number.isInteger(idInmoble)) throw new Error('Immoble invàlid')
  if (idContracte !== null && !Number.isInteger(idContracte)) throw new Error('Contracte invàlid')

  const propietaris = (
    db
      .prepare(
        `SELECT p.id, p.nom, p.cognoms
         FROM immoble_propietaris ip
         JOIN propietaris p ON p.id = ip.id_propietari
         WHERE ip.id_inmoble = ?
         ORDER BY ip.percentatge DESC, ip.id`
      )
      .all(idInmoble) as Omit<PersonaSignant, 'candidat'>[]
  ).map((p) => ({ ...p, candidat: true }))

  const files = db
    .prepare(
      `SELECT r.id, r.nom, r.cognoms, p.id AS p_id, p.nom AS p_nom, p.cognoms AS p_cognoms,
         pr.representacio_text
       FROM immoble_propietaris ip
       JOIN propietaris p ON p.id = ip.id_propietari
       JOIN propietari_representants pr ON pr.id_propietari = p.id
       JOIN representants r ON r.id = pr.id_representant
       WHERE ip.id_inmoble = ?
       ORDER BY ip.percentatge DESC, ip.id, pr.id`
    )
    .all(idInmoble) as {
    id: number
    nom: string | null
    cognoms: string | null
    p_id: number
    p_nom: string | null
    p_cognoms: string | null
    representacio_text: string | null
  }[]
  const perId = new Map<number, RepresentantSignant>()
  for (const f of files) {
    const r = perId.get(f.id) ?? {
      id: f.id,
      nom: f.nom,
      cognoms: f.cognoms,
      candidat: true,
      representats: [],
      textosRepresentacio: []
    }
    r.representats.push({ nom: f.p_nom, cognoms: f.p_cognoms })
    if (f.representacio_text !== null && f.representacio_text.trim() !== '') {
      r.textosRepresentacio.push({ id_propietari: f.p_id, text: f.representacio_text })
    }
    perId.set(f.id, r)
  }
  const representants = [...perId.values()].sort(
    (a, b) =>
      nomPersona(a).localeCompare(nomPersona(b), 'ca', { sensitivity: 'base' }) || a.id - b.id
  )

  const ibans = ibansImmoble(idInmoble)

  // El signant desat que ja no és candidat, i l'IBAN desat que ja no coincideix amb cap propietari.
  if (idContracte !== null) {
    const c = db
      .prepare(
        'SELECT signant_propietari, signant_representant, iban_arrendador FROM contractes WHERE id = ?'
      )
      .get(idContracte) as
      | {
          signant_propietari: number | null
          signant_representant: number | null
          iban_arrendador: string | null
        }
      | undefined
    const ibanDesat = c?.iban_arrendador ? normalitzaIban(c.iban_arrendador) : null
    if (ibanDesat !== null && !ibans.some((x) => x.iban === ibanDesat)) {
      ibans.push({ iban: ibanDesat, titulars: [], candidat: false })
    }
    const sp = c?.signant_propietari ?? null
    const sr = c?.signant_representant ?? null
    if (sp !== null && !propietaris.some((p) => p.id === sp)) {
      const p = db.prepare('SELECT id, nom, cognoms FROM propietaris WHERE id = ?').get(sp) as
        Omit<PersonaSignant, 'candidat'> | undefined
      if (p) propietaris.push({ ...p, candidat: false })
    }
    if (sr !== null && !representants.some((r) => r.id === sr)) {
      const r = db.prepare('SELECT id, nom, cognoms FROM representants WHERE id = ?').get(sr) as
        Omit<PersonaSignant, 'candidat'> | undefined
      if (r)
        representants.push({ ...r, candidat: false, representats: [], textosRepresentacio: [] })
    }
  }

  const nombrePropietaris = (
    db
      .prepare('SELECT count(*) AS n FROM immoble_propietaris WHERE id_inmoble = ?')
      .get(idInmoble) as { n: number }
  ).n

  return { propietaris, representants, nombrePropietaris, ibans }
}

// IBAN de l'arrendador (opcional): si s'informa, ha de ser vàlid. Si és nou (contracte nou o IBAN canviat), ha de
// coincidir amb l'IBAN d'un dels propietaris de l'immoble. Si no ha canviat respecte del desat, no es bloqueja encara
// que el propietari hagi canviat d'IBAN o ja no ho sigui (mateix criteri que el signant).
function validarIbanArrendador(
  p: ContracteDades,
  idInmoble: number,
  antic: Contracte | null
): void {
  const iban = p.iban_arrendador
  if (iban === null) return
  if (!ibanValid(iban)) throw new Error("IBAN de l'arrendador invàlid")
  const desat = antic?.iban_arrendador ? normalitzaIban(antic.iban_arrendador) : null
  if (iban === desat) return
  if (!ibansImmoble(idInmoble).some((x) => x.iban === iban)) {
    throw new Error("L'IBAN de l'arrendador no és de cap propietari de l'immoble")
  }
}

// Regles del signant (la BD no té CHECK): un propietari o un representant, mai tots dos; el text de representació
// només amb signant. Si el signant és nou (contracte nou o signant canviat), ha de ser candidat de l'immoble i, si
// qui signa no és tota la part arrendadora, cal el text. Si no ha canviat respecte del desat, no es bloqueja per cap
// d'aquestes dues regles: la propietat de l'immoble pot haver canviat després, i no ha d'impedir editar el contracte.
function validarSignant(p: ContracteDades, idInmoble: number, antic: Contracte | null): void {
  const sp = p.signant_propietari
  const sr = p.signant_representant
  if (sp !== null && sr !== null) {
    throw new Error('El signant és un propietari o un representant, no tots dos')
  }
  if (sp === null && sr === null) {
    if (p.representacio_text !== null) throw new Error('Text de representació sense signant')
    return
  }
  const canviat =
    antic === null || antic.signant_propietari !== sp || antic.signant_representant !== sr
  if (!canviat) return

  const c = candidatsSignant(idInmoble, null)
  const esCandidat =
    sp !== null ? c.propietaris.some((x) => x.id === sp) : c.representants.some((x) => x.id === sr)
  if (!esCandidat) throw new Error("El signant no és candidat de l'immoble")
  const tipus = sp !== null ? 'propietari' : 'representant'
  if (p.representacio_text === null && representacioObligatoria(tipus, c.nombrePropietaris)) {
    throw new Error('Cal el text de representació')
  }
}

// Un id opcional (null/undefined -> null).
function idOpcional(nom: string, v: unknown): number | null {
  if (v === null || v === undefined) return null
  if (typeof v !== 'number' || !Number.isInteger(v)) throw new Error(`${nom} invàlid`)
  return v
}

// ---- Validació (el Renderer no és de fiar; les columnes noves no porten CHECK) ----

// Un text, o buit (null/undefined/en blanc -> null).
function text(nom: string, v: unknown): string | null {
  if (v === null || v === undefined) return null
  if (typeof v !== 'string') throw new Error(`${nom} invàlid`)
  return v.trim() || null
}

function nombreOpcional(nom: string, v: unknown): number | null {
  if (v === null || v === undefined) return null
  if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) throw new Error(`${nom} invàlid`)
  return v
}

// Una data amb forma ISO AAAA-MM-DD. El format l'imposa el CHECK de la BD; aquí només serveix per no comparar
// com a text una data mal escrita (que la BD rebutjarà amb CHECK_VIOLAT).
const esISO = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)

function nombreObligatori(nom: string, v: unknown): number {
  const n = nombreOpcional(nom, v)
  if (n === null) throw new Error(`${nom} és obligatori`)
  return n
}

// El número de referència: buit -> null; si s'informa, en majúscules i amb el format correcte.
function numReferencia(v: unknown): string | null {
  const net = text('num_referencia', v)
  if (net === null) return null
  const ref = normalitzaReferencia(net)
  if (!referenciaValida(ref)) throw new Error('num_referencia invàlid')
  return ref
}

// El número de referència no es pot repetir en cap altre contracte. `idPropi` és el contracte que es desa (null en
// crear): pot conservar el seu valor.
function validarReferenciaUnica(ref: string | null, idPropi: number | null): void {
  if (ref === null) return
  const altre = db
    .prepare('SELECT 1 FROM contractes WHERE num_referencia = ? AND id IS NOT ?')
    .get(ref, idPropi)
  if (altre !== undefined) {
    throw Object.assign(new Error('El número de referència ja el té un altre contracte'), {
      code: 'REFERENCIA_DUPLICADA'
    })
  }
}

// Normalitza i valida un contracte. Retorna les dades netes, o llança un error. `antic` és el contracte desat (null en
// crear): el signant es valida contra l'immoble desat, i un signant sense canvis no bloqueja.
function preparar(d: ContracteDades, antic: Contracte | null): ContracteDades {
  if (!d) throw new Error('Contracte invàlid')
  const p: ContracteDades = {
    ...d,
    num_referencia: numReferencia(d.num_referencia),
    data_fi: d.data_fi ?? null,
    id_inquili_2: d.id_inquili_2 ?? null,
    fianca_data_model2: d.fianca_data_model2 ?? null,
    fianca_data_ingres: d.fianca_data_ingres ?? null,
    fianca_data_notificacio: d.fianca_data_notificacio ?? null,
    devolucio_data_sollicitud: d.devolucio_data_sollicitud ?? null,
    devolucio_data_cobrament: d.devolucio_data_cobrament ?? null,
    comentaris: text('comentaris', d.comentaris),
    fianca_nc: text('fianca_nc', d.fianca_nc),
    fianca_num_registre: text('fianca_num_registre', d.fianca_num_registre),
    fianca_comentari: text('fianca_comentari', d.fianca_comentari),
    devolucio_nc: text('devolucio_nc', d.devolucio_nc),
    devolucio_motiu: text('devolucio_motiu', d.devolucio_motiu),
    motiu_fi: text('motiu_fi', d.motiu_fi) as ContracteDades['motiu_fi'],
    lloguer_inicial: nombreObligatori('lloguer_inicial', d.lloguer_inicial),
    lloguer_actual: nombreObligatori('lloguer_actual', d.lloguer_actual),
    fianca_adicional: nombreObligatori('fianca_adicional', d.fianca_adicional ?? 0),
    fianca_import: nombreOpcional('fianca_import', d.fianca_import),
    devolucio_import: nombreOpcional('devolucio_import', d.devolucio_import),
    signant_propietari: idOpcional('signant_propietari', d.signant_propietari),
    signant_representant: idOpcional('signant_representant', d.signant_representant),
    representacio_text: text('representacio_text', d.representacio_text),
    iban_arrendador: text('iban_arrendador', d.iban_arrendador)
  }
  if (p.iban_arrendador !== null) p.iban_arrendador = normalitzaIban(p.iban_arrendador)

  if (p.motiu_fi !== null && !(MOTIUS_FI as readonly unknown[]).includes(p.motiu_fi)) {
    throw new Error('Motiu de tancament invàlid')
  }
  // El NC i la data de sol·licitud de la devolució s'informen junts.
  if ((p.devolucio_nc === null) !== (p.devolucio_data_sollicitud === null)) {
    throw new Error("El NC i la data de sol·licitud de la devolució s'han d'informar junts")
  }
  // Les dades de tancament només amb el contracte tancat. (La BD ja ho exigeix per a la resta de la devolució.)
  if (p.data_fi === null && (p.devolucio_nc !== null || p.motiu_fi !== null)) {
    throw new Error('Les dades de tancament només es poden informar amb el contracte tancat')
  }
  // Si l'import a retornar és inferior a la suma de les dues fiances, cal justificar-ho (només amb el contracte
  // tancat; amb el contracte obert, la BD ja rebutja qualsevol dada de devolució).
  const suma = Math.round(((p.fianca_import ?? 0) + p.fianca_adicional) * 100)
  if (
    p.data_fi !== null &&
    p.devolucio_import !== null &&
    Math.round(p.devolucio_import * 100) < suma &&
    p.devolucio_motiu === null
  ) {
    throw new Error('Cal justificar un import a retornar inferior a la fiança')
  }
  const sol = p.devolucio_data_sollicitud
  const cob = p.devolucio_data_cobrament
  if (esISO(sol) && esISO(cob) && cob < sol) {
    throw new Error("L'abonament no pot ser anterior a la sol·licitud")
  }
  if (esISO(sol) && esISO(p.data_fi) && sol < p.data_fi) {
    throw new Error('La sol·licitud no pot ser anterior a la fi del contracte')
  }
  // En actualitzar, l'immoble és el desat (id_inmoble s'ignora).
  validarSignant(p, antic?.id_inmoble ?? p.id_inmoble, antic)
  validarIbanArrendador(p, antic?.id_inmoble ?? p.id_inmoble, antic)
  validarReferenciaUnica(p.num_referencia, antic?.id ?? null)
  return p
}

// ---- CRUD ----

const SQL_INSERT = `INSERT INTO contractes (${CAMPS.join(', ')})
  VALUES (${CAMPS.map((c) => `@${c}`).join(', ')})`

// L'immoble no es pot canviar: no entra a l'UPDATE.
const CAMPS_UPDATE = CAMPS.filter((c) => c !== 'id_inmoble')
const SQL_UPDATE = `UPDATE contractes SET ${CAMPS_UPDATE.map((c) => `${c}=@${c}`).join(', ')}
  WHERE id=@id`

// En crear, el lloguer actual i la data de l'última revisió surten del lloguer inicial i de la data d'inici
// (el formulari no els demana): s'ignora el que arribi. Un trigger no podria: la columna NOT NULL fallaria abans.
// En una transacció: la validació del signant llegeix els propietaris de l'immoble, i la del número de referència, els
// altres contractes.
export function crearContracte(d: ContracteDades): Contracte {
  return db.transaction(() => {
    const p = preparar(
      { ...d, lloguer_actual: d.lloguer_inicial, data_ultima_revisio: d.data_inici },
      null
    )
    const r = db.prepare(SQL_INSERT).run(Object.fromEntries(CAMPS.map((c) => [c, p[c]])))
    return obtenirContracte(Number(r.lastInsertRowid)) as Contracte
  })()
}

// L'immoble no es pot canviar (`id_inmoble` s'ignora). El lloguer actual i la data de l'última revisió els canvien
// només les revisions (`revisions_lloguer`): els valors que arribin al formulari s'ignoren. L'única excepció és
// l'arrossegament: mentre el contracte no s'ha revisat mai (la data de l'última revisió és la d'inici) i no té cap
// revisió registrada, el lloguer actual i la data segueixen el lloguer inicial i la data d'inici. Sense la
// comprovació de les revisions, una revisió amb el dia d'efecte igual al d'inici es confondria amb "mai revisat".
export function actualitzarContracte(id: number, d: ContracteDades): void {
  db.transaction(() => {
    const antic = obtenirContracte(id)
    if (!antic) return
    const p = preparar(
      {
        ...d,
        lloguer_actual: antic.lloguer_actual,
        data_ultima_revisio: antic.data_ultima_revisio
      },
      antic
    )
    const teRevisions =
      db.prepare('SELECT 1 FROM revisions_lloguer WHERE id_contracte = ? LIMIT 1').get(id) !==
      undefined
    if (!teRevisions && antic.data_ultima_revisio === antic.data_inici) {
      p.lloguer_actual = p.lloguer_inicial
      p.data_ultima_revisio = p.data_inici
    }
    db.prepare(SQL_UPDATE).run({
      ...Object.fromEntries(CAMPS_UPDATE.map((c) => [c, p[c]])),
      id
    })
  })()
}

// Esborra el contracte. Les files de documents_contracte s'esborren en cascada; els fitxers del disc (la carpeta
// del contracte) s'esborren després, un cop confirmat l'esborrat de la fila.
export function eliminarContracte(id: number): void {
  db.prepare('DELETE FROM contractes WHERE id = ?').run(id)
  esborrarCarpetaContracte(id)
}
