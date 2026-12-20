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
import type {
  RelacioRepresentant,
  Representant,
  RepresentantDades,
  RepresentantPropietari,
  Tractament
} from '../shared/tipus'

const COLUMNES =
  'id, tractament, nom, cognoms, nif, telefon, email, iban, domicili, municipi, comentari'

// Un text, o buit (null/undefined/en blanc -> null).
function text(nom: string, v: unknown): string | null {
  if (v === null || v === undefined) return null
  if (typeof v !== 'string') throw new Error(`${nom} invàlid`)
  return v.trim() || null
}

// Un tractament de la llista, o buit (null/undefined/'' -> null). Qualsevol altre valor és un error.
function tractament(v: unknown): Tractament | null {
  if (v === null || v === undefined || v === '') return null
  if (!esTractament(v)) throw new Error('tractament invàlid')
  return v
}

// El Renderer no és de fiar: es normalitza i es valida tot aquí.
function preparar(d: RepresentantDades, nifDesat: string | null): RepresentantDades {
  if (!d) throw new Error('Representant invàlid')
  const p: RepresentantDades = {
    tractament: tractament(d.tractament),
    nom: text('nom', d.nom),
    cognoms: text('cognoms', d.cognoms),
    nif: text('nif', d.nif),
    telefon: text('telefon', d.telefon),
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
  const buits = campsObligatorisBuits(p, CAMPS_OBLIGATORIS.representant)
  if (buits.length > 0) throw new Error(`Camps obligatoris buits: ${buits.join(', ')}`)
  if (!nifAcceptat(nif, nifDesat)) throw new Error('NIF invàlid')
  if (p.email !== null && !emailValid(p.email)) throw new Error('Adreça de correu invàlida')
  if (p.iban !== null) {
    if (!ibanValid(p.iban)) throw new Error('IBAN invàlid')
    p.iban = normalitzaIban(p.iban)
  }
  return p
}

// Ordenats pels cognoms i el nom, amb la col·lació catalana (SQLite ordena en binari: "Àlvarez" quedaria després de "Zamora").
export function obtenirRepresentants(): Representant[] {
  const files = db.prepare(`SELECT ${COLUMNES} FROM representants`).all() as Representant[]
  const nom = (a: string | null, b: string | null): number =>
    (a ?? '').localeCompare(b ?? '', 'ca', { sensitivity: 'base' })
  return files.sort((a, b) => nom(a.cognoms, b.cognoms) || nom(a.nom, b.nom) || a.id - b.id)
}

export function obtenirRepresentant(id: number): Representant | undefined {
  return db.prepare(`SELECT ${COLUMNES} FROM representants WHERE id = ?`).get(id) as
    Representant | undefined
}

// ---- Representants dels propietaris (taula propietari_representants) ----

// Els representants d'un propietari, amb els textos de cada relació, en l'ordre en què es van desar (el de la llista
// de la fitxa).
export function obtenirRepresentantsPropietari(idPropietari: number): RelacioRepresentant[] {
  if (!Number.isInteger(idPropietari)) throw new Error('Propietari invàlid')
  return db
    .prepare(
      `SELECT id_representant, comentari, representacio_text FROM propietari_representants
       WHERE id_propietari = ? ORDER BY id`
    )
    .all(idPropietari) as RelacioRepresentant[]
}

// Tots els representants de tots els propietaris, en una sola consulta (per a la llista de Propietaris). Dins de
// cada propietari, el mateix ordre que `obtenirRepresentantsPropietari`.
export function obtenirRepresentantsPerPropietari(): RepresentantPropietari[] {
  return db
    .prepare(
      `SELECT id_propietari, id_representant FROM propietari_representants
       ORDER BY id_propietari, id`
    )
    .all() as RepresentantPropietari[]
}

// NIF tal com és ara a la BD (null si no en té o si la fila no existeix): el NIF antic que no canvia no es bloqueja.
function llegirNifDesat(id: number): string | null {
  const fila = db.prepare('SELECT nif FROM representants WHERE id = ?').get(id) as
    { nif: string | null } | undefined
  return fila?.nif ?? null
}

export function crearRepresentant(d: RepresentantDades): Representant {
  const p = preparar(d, null)
  const r = db
    .prepare(
      `INSERT INTO representants (tractament, nom, cognoms, nif, telefon, email, iban, domicili, municipi, comentari)
       VALUES (@tractament, @nom, @cognoms, @nif, @telefon, @email, @iban, @domicili, @municipi, @comentari)`
    )
    .run(p)
  return obtenirRepresentant(Number(r.lastInsertRowid)) as Representant
}

// El NIF desat es llegeix dins de la mateixa transacció que l'UPDATE.
export function actualitzarRepresentant(id: number, d: RepresentantDades): void {
  db.transaction(() => {
    const p = preparar(d, llegirNifDesat(id))
    db.prepare(
      `UPDATE representants SET tractament=@tractament, nom=@nom, cognoms=@cognoms, nif=@nif, telefon=@telefon,
        email=@email, iban=@iban, domicili=@domicili, municipi=@municipi, comentari=@comentari
       WHERE id=@id`
    ).run({ ...p, id })
  })()
}

// Un representant assignat a algun propietari, o signant d'un contracte, no es pot eliminar (FK_VIOLADA).
export function eliminarRepresentant(id: number): void {
  db.prepare('DELETE FROM representants WHERE id = ?').run(id)
}
