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
import type { Inquili, InquiliDades, Tractament } from '../shared/tipus'

// Fila tal com surt de SQLite: els indicadors són 0, 1 o NULL.
type FilaInquili = Omit<Inquili, 'ck_tel1_wassap' | 'ck_tel1_bizum'> & {
  ck_tel1_wassap: number | null
  ck_tel1_bizum: number | null
}

const COLUMNES =
  'id, tractament, nom, cognoms, nif, telefon_1, ck_tel1_wassap, ck_tel1_bizum, email, iban, comentari'

// SQLite -> aplicació: 1 és true; 0 i NULL són false.
function deFila(f: FilaInquili): Inquili {
  return {
    ...f,
    ck_tel1_wassap: f.ck_tel1_wassap === 1,
    ck_tel1_bizum: f.ck_tel1_bizum === 1
  }
}

// Aplicació -> SQLite: better-sqlite3 no admet boolean com a paràmetre.
function aParametres(d: InquiliDades): Record<string, string | number | null> {
  return {
    ...d,
    ck_tel1_wassap: d.ck_tel1_wassap ? 1 : 0,
    ck_tel1_bizum: d.ck_tel1_bizum ? 1 : 0
  }
}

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

// El Renderer no és de fiar: es normalitza i es valida tot aquí. Un objecte sense `email`, `iban`, `tractament` o
// `comentari` (codi antic) es desa amb NULL. `nifDesat` és el NIF que hi ha a la BD (null en un inquilí nou).
function preparar(d: InquiliDades, nifDesat: string | null): InquiliDades {
  if (!d) throw new Error('Inquilí invàlid')
  const p: InquiliDades = {
    tractament: tractament(d.tractament),
    nom: text('nom', d.nom),
    cognoms: text('cognoms', d.cognoms),
    nif: text('nif', d.nif),
    telefon_1: text('telefon_1', d.telefon_1),
    ck_tel1_wassap: booleà('ck_tel1_wassap', d.ck_tel1_wassap),
    ck_tel1_bizum: booleà('ck_tel1_bizum', d.ck_tel1_bizum),
    email: text('email', d.email),
    iban: text('iban', d.iban),
    comentari: text('comentari', d.comentari)
  }
  // NIF normalitzat (només separadors -> buit). Un NIF antic que no ha canviat no es bloqueja.
  const nif = normalitzaNif(p.nif ?? '')
  p.nif = nif || null
  // Camps obligatoris: també en actualitzar un registre antic (la BD no els imposa).
  const buits = campsObligatorisBuits(p, CAMPS_OBLIGATORIS.inquili)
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
export function obtenirInquilins(): Inquili[] {
  const files = (db.prepare(`SELECT ${COLUMNES} FROM inquilins`).all() as FilaInquili[]).map(deFila)
  const nom = (a: string | null, b: string | null): number =>
    (a ?? '').localeCompare(b ?? '', 'ca', { sensitivity: 'base' })
  return files.sort((a, b) => nom(a.cognoms, b.cognoms) || nom(a.nom, b.nom) || a.id - b.id)
}

export function obtenirInquili(id: number): Inquili | undefined {
  const fila = db.prepare(`SELECT ${COLUMNES} FROM inquilins WHERE id = ?`).get(id) as
    FilaInquili | undefined
  return fila ? deFila(fila) : undefined
}

// NIF tal com és ara a la BD (null si no en té o si la fila no existeix): el NIF antic que no canvia no es bloqueja.
function llegirNifDesat(id: number): string | null {
  const fila = db.prepare('SELECT nif FROM inquilins WHERE id = ?').get(id) as
    { nif: string | null } | undefined
  return fila?.nif ?? null
}

export function crearInquili(d: InquiliDades): Inquili {
  const r = db
    .prepare(
      `INSERT INTO inquilins (tractament, nom, cognoms, nif, telefon_1, ck_tel1_wassap, ck_tel1_bizum, email, iban, comentari)
       VALUES (@tractament, @nom, @cognoms, @nif, @telefon_1, @ck_tel1_wassap, @ck_tel1_bizum, @email, @iban, @comentari)`
    )
    .run(aParametres(preparar(d, null)))
  return obtenirInquili(Number(r.lastInsertRowid)) as Inquili
}

// El NIF desat es llegeix dins de la mateixa transacció que l'UPDATE.
export function actualitzarInquili(id: number, d: InquiliDades): void {
  db.transaction(() => {
    const p = preparar(d, llegirNifDesat(id))
    db.prepare(
      `UPDATE inquilins SET tractament=@tractament, nom=@nom, cognoms=@cognoms, nif=@nif, telefon_1=@telefon_1,
        ck_tel1_wassap=@ck_tel1_wassap, ck_tel1_bizum=@ck_tel1_bizum, email=@email, iban=@iban,
        comentari=@comentari
       WHERE id=@id`
    ).run({ ...aParametres(p), id })
  })()
}

// Un inquilí amb contractes no es pot eliminar (FK_VIOLADA).
export function eliminarInquili(id: number): void {
  db.prepare('DELETE FROM inquilins WHERE id = ?').run(id)
}
