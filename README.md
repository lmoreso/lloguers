# Lloguers

Aplicació d'escriptori per a Linux per gestionar immobles de lloguer. És per a un sol usuari i desa les dades al teu ordinador, en una base de dades SQLite.

## Què fa

- **Immobles**: adreça, cadastre, certificat energètic, cèdula d'habitabilitat i propietaris amb el seu percentatge.
- **Persones**: fitxes d'inquilins, propietaris i representants.
- **Contractes**: inquilins, signant, lloguer, fiança INCASOL i la seva devolució, i tancament. No permet períodes solapats en un mateix immoble.
- **Revisions de lloguer**: càlcul de l'increment, historial i seguiment de les cartes pendents i enviades.
- **Documents**: fitxers adjunts a cada immoble i a cada contracte.
- **Avisos**: caducitats, fi de contracte, revisions, fiances i documents que falten.
- **Exportació**: dades en ODS, XLSX o CSV, també preparades per combinar correspondència amb el LibreOffice Writer.
- **Idiomes**: català i castellà.

## Instal·lació

Per a Linux de 64 bits (x86_64). Descarrega el paquet des de la pàgina de [Releases](https://github.com/lmoreso/lloguers/releases).

**Paquet `.deb` (recomanat)**, des de la carpeta on l'has desat (canvia `VERSIO` pel número de la versió):

```bash
sudo apt install ./lloguers_VERSIO_amd64.deb
```

**AppImage**, sense instal·lació:

```bash
chmod +x lloguers-VERSIO.AppImage
./lloguers-VERSIO.AppImage
```

No hi ha actualitzacions automàtiques: per actualitzar, instal·la el paquet de la versió nova.

## Les teves dades

Tot és a la carpeta `~/Lloguers/`:

| Element | Contingut |
|---|---|
| `lloguers.sqlite` | Base de dades |
| `documents/` | Fitxers adjunts |
| `cartes/` | Dades exportades per a les cartes |
| `config.json` | Idioma i preferències |

Fes-ne una còpia de seguretat periòdicament, i sempre abans d'instal·lar una versió nova: els canvis de la base de dades s'apliquen sols en la primera arrencada. Tanca l'aplicació abans de copiar la carpeta.

## Desenvolupament

Fet amb Electron, React, TypeScript, Vite (electron-vite), Mantine i SQLite (`better-sqlite3`).

Calen Node.js 24, Git i les eines de compilació:

```bash
sudo apt install -y build-essential python3 git
```

Obtenir el codi i arrencar l'aplicació:

```bash
git clone https://github.com/lmoreso/lloguers.git
cd lloguers
npm install
npm run dev
```

> **Atenció**: `npm run dev` i l'aplicació instal·lada fan servir la mateixa carpeta `~/Lloguers/`. Si hi tens dades reals, fes-ne una còpia abans.

Si Electron no arrenca i surt l'error `The SUID sandbox helper binary was found, but is not configured correctly`:

```bash
sudo chown root:root node_modules/electron/dist/chrome-sandbox
sudo chmod 4755 node_modules/electron/dist/chrome-sandbox
```

Altres ordres:

| Ordre | Què fa |
|---|---|
| `npm run typecheck` | Comprova els tipus de TypeScript |
| `npm run lint` | Revisa el codi amb ESLint |
| `npm run format` | Formata el codi amb Prettier |
| `npm run build:linux` | Genera el `.deb` i l'AppImage a `dist/` |

## Autor i llicència

© 2026 Lluís Moreso Bosch. Llicència [MIT](https://choosealicense.com/licenses/mit/).

Desenvolupat amb l'ajuda de [Claude](https://claude.ai).
