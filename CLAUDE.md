# Lloguers: instruccions per a Claude Code

App d'escriptori d'un sol usuari per gestionar lloguers. Electron + React 19 + TypeScript + SQLite (`better-sqlite3`), electron-vite, Mantine 9, react-router-dom (HashRouter), i18next (ca/es).
L'usuari treballa en català. Respon sempre en català.

## Abans de començar
- Llegeix `NOTES.md` i `PROGRES.md` per entendre les decisions preses.
- **No modifiquis `NOTES.md` ni `PROGRES.md`** si no t'ho demano explícitament.
- No facis `git commit` ni `git push`: els faig jo. Treballa a la branca actual i deixa els canvis sense confirmar.
- No inventis noms de camps, claus de traducció, components ni funcions: comprova'ls al codi abans d'usar-los.
- Un pas cada vegada. Quan acabis, explica breument què has canviat i què he de provar.

## Comprovacions obligatòries després de canviar codi
- `npm run typecheck`
- `npm run lint`
- No executis `npm run dev` ni cap cosa que obri l'app: ho provo jo.

## Base de dades
- **Cap eina ni ordre pot tocar `~/Lloguers/`** (BD i documents reals). Les proves de migració es fan sobre una còpia a `/tmp`.
- Migracions incrustades al codi, controlades per `PRAGMA user_version` (ara fins a la 010; la 008 només toca vistes). No editis una migració ja aplicada: afegeix-ne una de nova.
- No reconstrueixis la taula `contractes` (esborraria els documents en cascada). Només `ADD COLUMN`.
- Dates ISO (`AAAA-MM-DD`), validades amb `date(x) IS x`.
- Mai `SELECT *`: llista les columnes.
- Ordre de text amb `localeCompare('ca')` (l'ordre binari d'SQLite no serveix).

## Arquitectura
- Main (accés a BD i fitxers) / Preload / Renderer. El Renderer només parla amb el Main via `window.api.*`.
- Cada canal IPC s'ha de declarar als dos fitxers de `api` del preload (`index.ts` i `index.d.ts`) i registrar al Main (`src/main/ipc/`).
- Totes les respostes són `Resultat<T>`; al Renderer es comproven amb `esOk`. Codis d'error estables, traduïts amb `t('errors.<CODI>')`. Mai es mostra el text de SQLite.
- El Renderer no envia mai rutes de fitxers al Main (només ids); el Main les valida amb `rutaDins`.
- Tipus compartits a `src/shared/tipus.ts`; utilitats compartides a `src/shared/`.

## Interfície
- Tots els textos a `ca.json` i `es.json` (mateixes claus als dos). Cap text literal als components.
- Llistes amb `PantallaTaula` (capçalera fixa).
- Camps de data amb `CampData`; imports, superfícies i percentatges amb `CampNumeric`.
- Teclat: **Ctrl+S** desa, **Intro no desa**, **Escape** torna (amb protecció de canvis sense desar). No actuen si hi ha una finestra o desplegable obert (`hiHaCapaOberta`).
- Navegació de tornada amb `useTornar`.
- A les expressions regulars, no usis `\d` (escriu `[0-9]`).

## Estil
- Codi i comentaris en català, igual que el que ja hi ha.
- Segueix el patró dels fitxers veïns abans de crear-ne un de nou.
