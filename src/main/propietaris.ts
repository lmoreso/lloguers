import { db } from './database'
import { emailValid, esTractament, ibanValid, normalitzaIban } from '../shared/dadesPersona'
import type {
  NomPropietariImmoble,
  Propietari,
  PropietariDades,
  PropietariImmoble,
  Tractament
} from '../shared/tipus'

const COLUMNES =
  'id, tractament, nom, cognoms, nif, telefon_1, ck_tel1_wassap, ck_tel1_bizum, email, iban, domicili, municipi, id_representant'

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

// El Renderer no és de fiar: es normalitza i es valida tot aquí.
function preparar(d: PropietariDades): PropietariDades {
  if (!d) throw new Error('Propietari invàlid')
  const idRep = d.id_representant ?? null
  if (idRep !== null && !Number.isInteger(idRep)) throw new Error('Representant invàlid')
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
    id_representant: idRep
  }
  if (p.nom === null && p.cognoms === null) throw new Error('Cal el nom o els cognoms')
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

export function crearPropietari(d: PropietariDades): Propietari {
  const p = preparar(d)
  const r = db
    .prepare(
      `INSERT INTO propietaris (tractament, nom, cognoms, nif, telefon_1, ck_tel1_wassap, ck_tel1_bizum, email, iban,
         domicili, municipi, id_representant)
       VALUES (@tractament, @nom, @cognoms, @nif, @telefon_1, @ck_tel1_wassap, @ck_tel1_bizum, @email, @iban,
         @domicili, @municipi, @id_representant)`
    )
    .run(perDesar(p))
  return obtenirPropietari(Number(r.lastInsertRowid)) as Propietari
}

export function actualitzarPropietari(id: number, d: PropietariDades): void {
  const p = preparar(d)
  db.prepare(
    `UPDATE propietaris SET tractament=@tractament, nom=@nom, cognoms=@cognoms, nif=@nif, telefon_1=@telefon_1,
      ck_tel1_wassap=@ck_tel1_wassap, ck_tel1_bizum=@ck_tel1_bizum, email=@email, iban=@iban,
      domicili=@domicili, municipi=@municipi, id_representant=@id_representant
     WHERE id=@id`
  ).run({ ...perDesar(p), id })
}

// Un propietari amb immobles no es pot eliminar (FK_VIOLADA).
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
