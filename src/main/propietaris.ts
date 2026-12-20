import { db } from './database'
import {
  emailValid,
  esTractament,
  ibanValid,
  nifAcceptat,
  normalitzaIban,
  normalitzaNif,
  CAMPS_OBLIGATORIS,
  campsObligatorisBuits
} from '../shared/dadesPersona'
import { obtenirRepresentantsPropietari } from './representants'
import type {
  NomPropietariImmoble,
  Propietari,
  PropietariDades,
  PropietariImmoble,
  RelacioRepresentant,
  Tractament
} from '../shared/tipus'

const COLUMNES =
  'id, tractament, nom, cognoms, nif, telefon_1, ck_tel1_wassap, ck_tel1_bizum, email, iban, domicili, municipi, comentari'

// Fila tal com surt de SQLite: els indicadors són 0, 1 o NULL; a l'app són boolean.
type Fila = Omit<Propietari, 'ck_tel1_wassap' | 'ck_tel1_bizum'> & {
  ck_tel1_wassap: number | null
  ck_tel1_bizum: number | null
}

const aPropietari = (f: Fila): Propietari => ({
  ...f,
  ck_tel1_wassap: f.ck_tel1_wassap === 1,
  ck_tel1_bizum: f.ck_tel1_bizum === 1
})

// Un text, o buit (null/undefined/en blanc -> null).
function text(nom: string, v: unknown): string | null {
  if (v === null || v === undefined) return null
  if (typeof v !== 'string') throw new Error(`${nom} invàlid`)
  return v.trim() || null
}

function booleà(nom: string, v: unknown): boolean {
  if (v === null || v === undefined) return false
  if (typeof v !== 'boolean') throw new Error(`${nom} invàlid`)
  return v
}

// Un tractament de la llista, o buit (null/undefined/'' -> null). Qualsevol altre valor és un error.
function tractament(v: unknown): Tractament | null {
  if (v === null || v === undefined || v === '') return null
  if (!esTractament(v)) throw new Error('tractament invàlid')
  return v
}

// El Renderer no és de fiar: es normalitza i es valida tot aquí. `nifDesat` és el NIF que hi ha a la BD (null en un
// propietari nou).
function preparar(d: PropietariDades, nifDesat: string | null): PropietariDades {
  if (!d) throw new Error('Propietari invàlid')
  const p: PropietariDades = {
    tractament: tractament(d.tractament),
    nom: text('nom', d.nom),
    cognoms: text('cognoms', d.cognoms),
    nif: text('nif', d.nif),
    telefon_1: text('telefon_1', d.telefon_1),
    ck_tel1_wassap: booleà('ck_tel1_wassap', d.ck_tel1_wassap),
    ck_tel1_bizum: booleà('ck_tel1_bizum', d.ck_tel1_bizum),
    email: text('email', d.email),
    iban: text('iban', d.iban),
    domicili: text('domicili', d.domicili),
    municipi: text('municipi', d.municipi),
    comentari: text('comentari', d.comentari)
  }
  // NIF normalitzat (només separadors -> buit). Un NIF antic que no ha canviat no es bloqueja.
  const nif = normalitzaNif(p.nif ?? '')
  p.nif = nif || null
  // Camps obligatoris: també en actualitzar un registre antic (la BD no els imposa).
  const buits = campsObligatorisBuits(p, CAMPS_OBLIGATORIS.propietari)
  if (buits.length > 0) throw new Error(`Camps obligatoris buits: ${buits.join(', ')}`)
  if (!nifAcceptat(nif, nifDesat)) throw new Error('NIF invàlid')
  if (p.email !== null && !emailValid(p.email)) throw new Error('Adreça de correu invàlida')
  if (p.iban !== null) {
    if (!ibanValid(p.iban)) throw new Error('IBAN invàlid')
    p.iban = normalitzaIban(p.iban)
  }
  return p
}

// A SQLite, els indicadors es desen com a 0/1.
const perDesar = (p: PropietariDades): Record<string, string | number | null> => ({
  ...p,
  ck_tel1_wassap: p.ck_tel1_wassap ? 1 : 0,
  ck_tel1_bizum: p.ck_tel1_bizum ? 1 : 0
})

// Ordenats pels cognoms i el nom, amb la col·lació catalana (SQLite ordena en binari: "Àlvarez" quedaria després de "Zamora").
export function obtenirPropietaris(): Propietari[] {
  const files = (db.prepare(`SELECT ${COLUMNES} FROM propietaris`).all() as Fila[]).map(aPropietari)
  const nom = (a: string | null, b: string | null): number =>
    (a ?? '').localeCompare(b ?? '', 'ca', { sensitivity: 'base' })
  return files.sort((a, b) => nom(a.cognoms, b.cognoms) || nom(a.nom, b.nom) || a.id - b.id)
}

export function obtenirPropietari(id: number): Propietari | undefined {
  const f = db.prepare(`SELECT ${COLUMNES} FROM propietaris WHERE id = ?`).get(id) as
    Fila | undefined
  return f ? aPropietari(f) : undefined
}

// Els representants d'un propietari: ids enters, sense repetits, de representants que existeixen, amb els dos textos
// de cada relació normalitzats. Es valida tot abans de tocar res.
function prepararRepresentants(relacions: RelacioRepresentant[]): RelacioRepresentant[] {
  if (!Array.isArray(relacions)) throw new Error('Llista de representants invàlida')
  const vistos = new Set<number>()
  const existeix = db.prepare('SELECT 1 FROM representants WHERE id = ?')
  return relacions.map((r) => {
    const id: unknown = r?.id_representant
    if (typeof id !== 'number' || !Number.isInteger(id)) throw new Error('Representant invàlid')
    if (vistos.has(id)) throw new Error('Representant repetit')
    if (existeix.get(id) === undefined) throw new Error('El representant no existeix')
    vistos.add(id)
    return {
      id_representant: id,
      comentari: text('comentari', r.comentari),
      representacio_text: text('representacio_text', r.representacio_text)
    }
  })
}

// Desa els representants d'un propietari (dins de la transacció del propietari). Si la llista és la mateixa que la
// desada (mateixos ids, mateix ordre i mateixos textos), no es toca res; si no, se substitueixen tots, en l'ordre de la
// llista (el mateix patró que `desarPropietarisImmoble`).
function desarRepresentantsPropietari(
  idPropietari: number,
  relacions: RelacioRepresentant[]
): void {
  const desats = obtenirRepresentantsPropietari(idPropietari)
  const iguals = (a: RelacioRepresentant, b: RelacioRepresentant): boolean =>
    a.id_representant === b.id_representant &&
    a.comentari === b.comentari &&
    a.representacio_text === b.representacio_text
  if (desats.length === relacions.length && desats.every((r, i) => iguals(r, relacions[i]))) return
  db.prepare('DELETE FROM propietari_representants WHERE id_propietari = ?').run(idPropietari)
  const inserir = db.prepare(
    `INSERT INTO propietari_representants (id_propietari, id_representant, comentari, representacio_text)
     VALUES (@id_propietari, @id_representant, @comentari, @representacio_text)`
  )
  for (const r of relacions) inserir.run({ ...r, id_propietari: idPropietari })
}

// NIF tal com és ara a la BD (null si no en té o si la fila no existeix): el NIF antic que no canvia no es bloqueja.
function llegirNifDesat(id: number): string | null {
  const fila = db.prepare('SELECT nif FROM propietaris WHERE id = ?').get(id) as
    { nif: string | null } | undefined
  return fila?.nif ?? null
}

// Crea el propietari i els seus representants en una sola transacció: si alguna cosa falla, no es crea res.
export function crearPropietari(
  d: PropietariDades,
  representants: RelacioRepresentant[]
): Propietari {
  const p = preparar(d, null)
  const relacions = prepararRepresentants(representants)
  const id = db.transaction(() => {
    const r = db
      .prepare(
        `INSERT INTO propietaris (tractament, nom, cognoms, nif, telefon_1, ck_tel1_wassap, ck_tel1_bizum, email,
           iban, domicili, municipi, comentari)
         VALUES (@tractament, @nom, @cognoms, @nif, @telefon_1, @ck_tel1_wassap, @ck_tel1_bizum, @email,
           @iban, @domicili, @municipi, @comentari)`
      )
      .run(perDesar(p))
    const nou = Number(r.lastInsertRowid)
    desarRepresentantsPropietari(nou, relacions)
    return nou
  })()
  return obtenirPropietari(id) as Propietari
}

// Actualitza el propietari i els seus representants en una sola transacció.
export function actualitzarPropietari(
  id: number,
  d: PropietariDades,
  representants: RelacioRepresentant[]
): void {
  if (!Number.isInteger(id)) throw new Error('Propietari invàlid')
  const relacions = prepararRepresentants(representants)
  db.transaction(() => {
    // El NIF desat es llegeix dins de la mateixa transacció que l'UPDATE.
    const p = preparar(d, llegirNifDesat(id))
    db.prepare(
      `UPDATE propietaris SET tractament=@tractament, nom=@nom, cognoms=@cognoms, nif=@nif, telefon_1=@telefon_1,
        ck_tel1_wassap=@ck_tel1_wassap, ck_tel1_bizum=@ck_tel1_bizum, email=@email, iban=@iban,
        domicili=@domicili, municipi=@municipi, comentari=@comentari
       WHERE id=@id`
    ).run({ ...perDesar(p), id })
    desarRepresentantsPropietari(id, relacions)
  })()
}

// Un propietari amb immobles no es pot eliminar (FK_VIOLADA). Els seus representants se'n van amb ell (CASCADE).
export function eliminarPropietari(id: number): void {
  db.prepare('DELETE FROM propietaris WHERE id = ?').run(id)
}

// ---- Propietaris d'un immoble ----

// El de més percentatge primer.
export function obtenirPropietarisImmoble(idInmoble: number): PropietariImmoble[] {
  return db
    .prepare(
      `SELECT id_propietari, percentatge FROM immoble_propietaris
       WHERE id_inmoble = ? ORDER BY percentatge DESC, id`
    )
    .all(idInmoble) as PropietariImmoble[]
}

// Els noms dels propietaris de tots els immobles, en una sola consulta (per a la llista d'Immobles). Dins de cada
// immoble, el mateix ordre que `obtenirPropietarisImmoble`: el de més percentatge primer.
export function obtenirNomsPropietarisImmobles(): NomPropietariImmoble[] {
  return db
    .prepare(
      `SELECT ip.id_inmoble, ip.id_propietari, p.nom, p.cognoms
       FROM immoble_propietaris ip
       JOIN propietaris p ON p.id = ip.id_propietari
       ORDER BY ip.id_inmoble, ip.percentatge DESC, ip.id`
    )
    .all() as NomPropietariImmoble[]
}

// Desa TOTS els propietaris d'un immoble alhora, en una transacció: substitueix els que hi havia. La llista ha de
// ser buida (l'immoble no té propietaris) o sumar exactament 100. La BD no ho pot imposar (és una regla entre files),
// així que es valida aquí abans de tocar res; si alguna cosa falla, no es canvia res.
export function desarPropietarisImmoble(idInmoble: number, files: PropietariImmoble[]): void {
  if (!Number.isInteger(idInmoble)) throw new Error('Immoble invàlid')
  if (!Array.isArray(files)) throw new Error('Llista de propietaris invàlida')
  const vistos = new Set<number>()
  let suma = 0 // en centèsimes, per evitar errors de decimals (33,33 + 33,33 + 33,34)
  for (const f of files) {
    if (!f || !Number.isInteger(f.id_propietari)) throw new Error('Propietari invàlid')
    if (
      typeof f.percentatge !== 'number' ||
      !Number.isFinite(f.percentatge) ||
      f.percentatge <= 0 ||
      f.percentatge > 100
    ) {
      throw new Error('Percentatge invàlid')
    }
    if (vistos.has(f.id_propietari)) throw new Error('Propietari repetit')
    vistos.add(f.id_propietari)
    suma += Math.round(f.percentatge * 100)
  }
  if (files.length > 0 && suma !== 10000) throw new Error('Els percentatges han de sumar 100')

  db.transaction(() => {
    db.prepare('DELETE FROM immoble_propietaris WHERE id_inmoble = ?').run(idInmoble)
    const inserir = db.prepare(
      'INSERT INTO immoble_propietaris (id_inmoble, id_propietari, percentatge) VALUES (?, ?, ?)'
    )
    for (const f of files) {
      inserir.run(idInmoble, f.id_propietari, Math.round(f.percentatge * 100) / 100)
    }
  })()
}
