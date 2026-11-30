import { db } from './database'
import { emailValid, ibanValid, normalitzaIban } from '../shared/dadesPersona'
import type { Representant, RepresentantDades } from '../shared/tipus'

const COLUMNES = 'id, nom, cognoms, nif, telefon, email, iban'

// Un text, o buit (null/undefined/en blanc -> null).
function text(nom: string, v: unknown): string | null {
  if (v === null || v === undefined) return null
  if (typeof v !== 'string') throw new Error(`${nom} invàlid`)
  return v.trim() || null
}

// El Renderer no és de fiar: es normalitza i es valida tot aquí.
function preparar(d: RepresentantDades): RepresentantDades {
  if (!d) throw new Error('Representant invàlid')
  const p: RepresentantDades = {
    nom: text('nom', d.nom),
    cognoms: text('cognoms', d.cognoms),
    nif: text('nif', d.nif),
    telefon: text('telefon', d.telefon),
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

export function crearRepresentant(d: RepresentantDades): Representant {
  const p = preparar(d)
  const r = db
    .prepare(
      `INSERT INTO representants (nom, cognoms, nif, telefon, email, iban)
       VALUES (@nom, @cognoms, @nif, @telefon, @email, @iban)`
    )
    .run(p)
  return obtenirRepresentant(Number(r.lastInsertRowid)) as Representant
}

export function actualitzarRepresentant(id: number, d: RepresentantDades): void {
  const p = preparar(d)
  db.prepare(
    `UPDATE representants SET nom=@nom, cognoms=@cognoms, nif=@nif, telefon=@telefon, email=@email, iban=@iban
     WHERE id=@id`
  ).run({ ...p, id })
}

// Un representant que representa algun propietari no es pot eliminar (FK_VIOLADA).
export function eliminarRepresentant(id: number): void {
  db.prepare('DELETE FROM representants WHERE id = ?').run(id)
}
