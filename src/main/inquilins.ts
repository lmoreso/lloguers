import { db } from './database'
import { emailValid, esTractament, ibanValid, normalitzaIban } from '../shared/dadesPersona'
import type { Inquili, InquiliDades, Tractament } from '../shared/tipus'

// Fila tal com surt de SQLite: els indicadors són 0, 1 o NULL.
type FilaInquili = Omit<Inquili, 'ck_tel1_wassap' | 'ck_tel1_bizum'> & {
  ck_tel1_wassap: number | null
  ck_tel1_bizum: number | null
}

const COLUMNES =
  'id, tractament, nom, cognoms, nif, telefon_1, ck_tel1_wassap, ck_tel1_bizum, email, iban'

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

// El Renderer no és de fiar: es normalitza i es valida tot aquí. Un objecte sense `email`, `iban` o `tractament` (codi
// antic) es desa amb NULL.
function preparar(d: InquiliDades): InquiliDades {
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
    iban: text('iban', d.iban)
  }
  if (p.nom === null && p.cognoms === null) throw new Error('Cal el nom o els cognoms')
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

export function crearInquili(d: InquiliDades): Inquili {
  const r = db
    .prepare(
      `INSERT INTO inquilins (tractament, nom, cognoms, nif, telefon_1, ck_tel1_wassap, ck_tel1_bizum, email, iban)
       VALUES (@tractament, @nom, @cognoms, @nif, @telefon_1, @ck_tel1_wassap, @ck_tel1_bizum, @email, @iban)`
    )
    .run(aParametres(preparar(d)))
  return obtenirInquili(Number(r.lastInsertRowid)) as Inquili
}

export function actualitzarInquili(id: number, d: InquiliDades): void {
  db.prepare(
    `UPDATE inquilins SET tractament=@tractament, nom=@nom, cognoms=@cognoms, nif=@nif, telefon_1=@telefon_1,
      ck_tel1_wassap=@ck_tel1_wassap, ck_tel1_bizum=@ck_tel1_bizum, email=@email, iban=@iban
     WHERE id=@id`
  ).run({ ...aParametres(preparar(d)), id })
}

// Un inquilí amb contractes no es pot eliminar (FK_VIOLADA).
export function eliminarInquili(id: number): void {
  db.prepare('DELETE FROM inquilins WHERE id = ?').run(id)
}
