// Regles del signant d'un contracte per la part arrendadora, compartides pel Main i el Renderer.

export type TipusSignant = 'propietari' | 'representant'

// El text de representació és obligatori quan qui signa no és, ell sol, tota la part arrendadora: un representant, o
// un propietari d'un immoble que en té més d'un. (Si el signant d'un contracte desat no canvia, no es bloqueja el
// desat: ho decideix qui crida.)
export function representacioObligatoria(tipus: TipusSignant, nombrePropietaris: number): boolean {
  return tipus === 'representant' || nombrePropietaris > 1
}
