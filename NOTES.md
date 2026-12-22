# NOTES.md: context i decisions del projecte

> Aquestes decisions tenen **prioritat** sobre la guia genèrica d'Electron del projecte
> (`Guia Electron + React + Vite + TypeScript + SQLite`). Vegeu "Diferències amb la guia".
> L'estat del dia a dia (què s'ha fet, incidències, què toca) és a `PROGRES.md`. Quan els dos fitxers difereixin, mana aquest.

## Objectiu

Aplicació d'escriptori per gestionar lloguers (immobles, propietaris, inquilins, contractes i els seus documents), que substitueix una
base de dades de LibreOffice Base. Les dades d'`inmobles` i d'`inquilins` es van migrar a SQLite; `contractes` estava buida.

## Entorn

- Desenvolupament: VM Ubuntu Cinnamon 26.04 sobre amfitrió Ubuntu 24.04. Destí: la mateixa VM, el portàtil (Linux Mint) i l'amfitrió.
- Stack: Electron + React + Vite (electron-vite) + TypeScript + SQLite (`better-sqlite3`). Eines de BD: DB Browser for SQLite i CLI `sqlite3`.
- Idioma de referència de la interfície i dels noms de taules i columnes: **català** (excepte `inmobles`, que conserva el nom original
  de Base). La interfície també s'ofereix en castellà (vegeu "Multiidioma").
- VS Code amb cSpell desactivat per al projecte (`.vscode/settings.json`).
- **Scripts de la BD de proves** (Python, només per a una BD de **proves**, mai la real; per defecte només llisten i amb `--aplicar` fan una còpia abans): `nif_proves.py` (revisa i corregeix lletres de NIF/NIE) i `nif_broma.py` (substitueix tots els NIF per valors vàlids, únics i de broma: `11111111H`, `22222222J`...). Anteriors: `majuscules_noms.py`, `iban_falsos.py` i `propietaris_prova.py`. No formen part de l'app.

## Ubicació de les dades

Tot penja d'una sola carpeta, per facilitar les còpies de seguretat i la portabilitat:

```
~/Lloguers/
├── lloguers.sqlite
├── config.json                       ← idioma, format de les cartes i altres preferències (vegeu "Idioma triat")
├── documents/
│   ├── <id_contracte>/               ← documents dels contractes
│   │   └── <id_document>_<nom_segur>.<ext>
│   └── immobles/
│       └── <id_immoble>/             ← documents dels immobles
│           └── <id_document>_<nom_segur>.<ext>
└── cartes/                           ← l'escriu l'app (vegeu "Exportació i cartes")
    ├── revisions.<ext>               ← fet (fase 2)
    ├── contractes.<ext>              ← dades de les cartes de contractes
    ├── Lloguers_revisions.odb        ← el crea l'usuari al LibreOffice (un cop per màquina)
    └── Lloguers_contractes.odb
```

- La ruta base és `path.join(app.getPath('home'), 'Lloguers')` (amb **L majúscula**), definida un sol cop a `database.ts` (`DADES`, `docsDir`).
- A la BD, `ruta` guarda **només la ruta relativa**, sempre amb `/` (`documents/1/xxx.pdf`).
- Abans d'obrir o esborrar un fitxer, es comprova que la ruta resolta queda **dins de `documents/`** (`rutaDins`, a `src/main/fitxers.ts`).
- Esborrar un document, un contracte o un immoble esborra **també els fitxers del disc** (la BD només esborra les files).
- El nom al disc porta el prefix de l'`id` del document (sense col·lisions) i es neteja de caràcters reservats (`nomSegur`);
  `nom_original` es conserva a la BD tal com era.
- Obrir amb `shell.openPath()`; triar amb `dialog.showOpenDialog` **al Main** (el Renderer no envia mai rutes: només l'id, el tipus i el títol
  del diàleg, ja traduït); copiar amb `fs.copyFile`. Adjuntar és **tot o res**: si un fitxer falla, es desfan les files i s'esborren els ja copiats.

## Convencions de la BD

- `PRAGMA foreign_keys = ON` a **cada connexió**, i `journal_mode = WAL`. (La CLI `sqlite3` arrenca amb les claus foranes **desactivades**.)
- Dates com a text ISO `AAAA-MM-DD`, validades amb `CHECK (date(x) IS x)`. **`IS` i no `=`**: `date()` retorna `NULL` per a un text que no
  entén (`'2025-1-1'`, `'2025-13-45'`), i un `CHECK` només falla quan dona 0, no `NULL`.
- Booleans com a `INTEGER` 0/1 amb `CHECK (x IN (0,1))`. Imports i superfícies: `NUMERIC`, amb punt decimal.
- `afegit_el` i `ultima_mod` a **totes** les taules, en **UTC** (`datetime('now')`), mantinguts per triggers. A la interfície, convertir a hora local
  per mostrar-les.
- **L'app no veu els camps d'auditoria.** Els tipus TypeScript no els inclouen; els `SELECT` llisten les columnes explícitament (mai `SELECT *`); els
  `INSERT` i `UPDATE` no els toquen (si l'app escrivís `ultima_mod`, el trigger no s'activaria: només actua quan `NEW.ultima_mod IS OLD.ultima_mod`).
- Els triggers `AFTER INSERT` d'`afegit_el` fan un `UPDATE` intern que activa `ultima_mod`: és esperat (una fila nova queda amb `ultima_mod = afegit_el`).
- **Validacions que no són a la BD**: les columnes afegides amb `ADD COLUMN` no porten `CHECK`, i els tipus de document els valida el Main. El
  Renderer no és de fiar: cada regla es fa al formulari **i** al Main.
- **Migracions** (`PRAGMA user_version` i fitxers a `src/main/migrations/`, incrustats al codi amb `import.meta.glob(..., { query: '?raw', eager: true })`
  perquè funcionin empaquetats). Cada una s'aplica dins d'una transacció. **No s'edita mai una migració ja aplicada.** Una excepció feta una vegada:
  la `002` es va editar (`date(x) = x` → `IS`) abans que cap instal·lació real la fes servir; només s'havia aplicat a BD de desenvolupament, restaurades a la v1.
  - Una migració que **reconstrueix** una taula amb `AUTOINCREMENT` ha de conservar el comptador (`sqlite_sequence`), copiar les files amb els **mateixos
    `id`** (el nom del fitxer al disc en porta el prefix) i, si pot perdre dades, portar una **guarda** que l'aturi.
  - **No es reconstrueix `contractes`** (un `DROP TABLE` amb les claus foranes actives esborra, en cascada, els seus documents): s'hi afegeix amb `ADD COLUMN`.
  - Es proven **sempre sobre còpies**: la BD real copiada i una instal·lació des de zero (001 + ...), comparant recomptes i `id`.
  - La BD original (migrada de Base) es va marcar `user_version = 1` **sense executar** la 001. Se n'ha eliminat la línia `CREATE TABLE sqlite_sequence`
    (taula interna: crear-la fa fallar la migració).

| Migració | Contingut |
|---|---|
| `001_inicial` | `inmobles`, `inquilins`, `contractes`, `documents_contracte`, índexs i triggers (solapament i auditoria). |
| `002_contractes_documents` | Reconstrueix `contractes` i `documents_contracte` (buides): segon inquilí, lloguer actual, revisió, fiança i devolució; crea `tipus_document` (després eliminada). |
| `003_documents_immoble` | Afegeix `documents_immoble`. |
| `004_camps_immoble_documents` | Sis columnes noves a `inmobles`; reconstrueix `documents_immoble` (sense `CHECK` de tipus, comentari opcional). |
| `005_fianca_i_tipus_fixos` | Quatre columnes noves a `contractes`; reconstrueix `documents_contracte` (`tipus` de text); elimina `tipus_document`. |
| `006_revisions_lloguer` | Afegeix `revisions_lloguer` (historial de revisions del lloguer), el seu índex i trigger d'auditoria, i les vistes `v_revisions_lloguer` i `v_cartes_pendents`. Només afegeix objectes. |
| `007_propietaris` | **Propietaris i representants.** Només afegeix objectes: quatre `ALTER TABLE ... ADD COLUMN` (`inquilins.email`, `inquilins.iban`, `inmobles.superficie_llocs_comuns` i `inmobles.percentatge_finca`, **sense `CHECK`**), tres `CREATE TABLE` (`representants`, `propietaris` i `immoble_propietaris`), un índex i els triggers d'`ultima_mod`. No crea cap vista. `user_version = 7`. |
| `008_vistes_adreca_inquilins` | `DROP VIEW` + `CREATE VIEW` de `v_revisions_lloguer` i `v_cartes_pendents` (les vistes no tenen dades: és segur): arregla `immoble_adreca` (sortia `NULL` si faltava `num_via` o `pis`) i uneix els noms dels inquilins amb `' / '`. No toca propietaris. No s'edita la `006`. **Aplicada** (a la BD de desenvolupament i a la instal·lació de l'Ubuntu). Vegeu "Exportació i cartes". |
| `009_signant_tractament_domicili` | Només `ADD COLUMN`, sense `CHECK` ni `DEFAULT`: `tractament` (`TEXT`, `'sr'`, `'sra'` o `NULL`) a `inquilins`, `propietaris` i `representants`; `domicili` (`TEXT`, una línia) a `propietaris` i `representants` (**no** a inquilins); i a `contractes`, `signant_propietari` (`REFERENCES propietaris(id)`), `signant_representant` (`REFERENCES representants(id)`) i `representacio_text`, sense `ON DELETE` (un propietari o representant signant d'un contracte no es pot eliminar: `FK_VIOLADA`). Provada amb `ADD COLUMN ... REFERENCES` i `foreign_keys = ON`. Vegeu "Signants del contracte". |
| `010_municipi_iban_contracte` | Només `ADD COLUMN` (`TEXT`, sense `CHECK`, `DEFAULT` ni clau forana): `municipi` a `propietaris` i a `representants`, i `iban_arrendador` a `contractes` (l'IBAN on cobra l'arrendador, desat **com a text, còpia** de l'IBAN d'un propietari de l'immoble, normalitzat). Provada des de zero i sobre una còpia (recomptes, `id` i `sqlite_sequence` idèntics; `foreign_key_check` i `integrity_check` nets). |
| `011_propietari_representants` | **Un propietari, diversos representants.** Crea `propietari_representants` (vegeu "Esquema") amb el seu índex i el trigger `ultima_mod`; copia a la taula nova cada `propietaris.id_representant` no nul (`INSERT ... SELECT`) i després l'**`UPDATE propietaris SET id_representant = NULL`**, dins la mateixa transacció de la migració: així la FK vella no bloqueja mai l'eliminació d'un representant que ja no està assignat. La columna `propietaris.id_representant` **es queda a la BD, sempre a `NULL` i sense ús** (no es reconstrueix `propietaris`, que té claus foranes des d'altres taules). L'`UPDATE` fa saltar `propietaris_ultima_mod` dels propietaris que tenien representant (acceptable). Provada des de zero i sobre una BD amb dades a la 010 (recomptes i `id` idèntics, `user_version = 11`, `foreign_key_check` i `integrity_check` nets). |
| `012_comentaris_i_llindar_ocupacio` | Només `ADD COLUMN`: `comentari` (`TEXT`) a `inmobles`, `inquilins` i `representants`, i `inmobles.ced_hab_llindar_ocupacio` (`INTEGER`, nombre màxim de persones que admet la cèdula d'habitabilitat; la regla d'enter >= 1 és al Main i al formulari). |
| `013_comentari_propietari_i_relacio` | Només `ADD COLUMN TEXT`: `propietaris.comentari`, `propietari_representants.comentari` i `propietari_representants.representacio_text`. Les relacions existents queden amb `NULL`. |
| `014_num_referencia_contracte` | `ALTER TABLE contractes ADD COLUMN num_referencia TEXT` i `CREATE UNIQUE INDEX idx_contractes_num_referencia ON contractes (num_referencia)` (SQLite no deixa afegir una columna `UNIQUE`; l'índex únic admet diversos `NULL`, i el Main mai no desa una cadena buida: buit → `NULL`). No es reconstrueix `contractes`. |

## Esquema

| Taula | Descripció |
|---|---|
| `inmobles` | Adreça (`via`, `num_via`, `pis`, `porta`, `codi_postal`, `localitat`, `provincia`), `ref_catastral`, `superficie_m2`, `superficie_pati`; certificat energètic (`cert_en_reg`, `cert_en_class`, `cert_en_data`, `cert_en_caduc`); cèdula d'habitabilitat (`ced_hab_reg`, `ced_hab_data`, `ced_hab_caduc`, `ced_hab_superficie_util`); cadastre i compra (`val_cadastral_total`, `val_cadastral_constr`, `any_construccio`, `data_compra`, `valor_compra`); cadastre de la finca (migració 007: `superficie_llocs_comuns`, en m², i `percentatge_finca`, en %, **opcionals**; sense `CHECK`: les regles són al Main i al formulari). Les dates no porten `CHECK` (contenen dades reals i el selector de dates ja protegeix l'app). Migració 012: `comentari` i `ced_hab_llindar_ocupacio` (enter). |
| `inquilins` | `nom`, `cognoms`, `nif`, `telefon_1`, `email`, `iban` (aquests dos, de la migració 007, sense `CHECK`), `tractament` (migració 009) i els indicadors `ck_tel1_wassap` i `ck_tel1_bizum` (a l'app són `boolean`; la conversió 0/1/NULL és només a `inquilins.ts`). L'IBAN es desa **sense espais i en majúscules**. Cap camp és obligatori a la BD; el formulari exigeix nom o cognoms. `comentari` (migració 012). |
| `representants` | Persones que representen propietaris. `nom`, `cognoms`, `nif`, `telefon`, `email`, `iban`, `tractament` i `domicili` (migració 009), `municipi` (migració 010) (tots `TEXT`, sense `NOT NULL` ni `CHECK`; l'IBAN, sense espais i en majúscules), `afegit_el` (`NOT NULL DEFAULT (datetime('now'))`) i `ultima_mod`. Només té el trigger `representants_ultima_mod` (l'`afegit_el` el fa el `DEFAULT`). Sense índexs. `comentari` (migració 012). |
| `propietaris` | Persones propietàries d'immobles. `nom`, `cognoms`, `nif`, `telefon_1`, `ck_tel1_wassap` i `ck_tel1_bizum` (`INTEGER CHECK (x IN (0,1))`), `email`, `iban`, `tractament` i `domicili` (migració 009), `municipi` (migració 010), `id_representant` (**en desús des de la migració 011: sempre `NULL`, l'app no el llegeix ni l'escriu**; els representants són a `propietari_representants`), `afegit_el` i `ultima_mod` (`TEXT`, sense `NOT NULL` ni `DEFAULT`). Triggers `propietaris_afegit_el` (`AFTER INSERT`) i `propietaris_ultima_mod`. Sense índexs. `comentari` (migració 013); `id_representant` ja no s'usa (vegeu `propietari_representants`). |
| `immoble_propietaris` | Assignació d'un propietari a un immoble, amb el seu percentatge: `id`, `id_inmoble` (`NOT NULL`, `ON DELETE CASCADE`), `id_propietari` (`NOT NULL`, **sense** `CASCADE`), `percentatge` (`NUMERIC NOT NULL CHECK (percentatge > 0 AND percentatge <= 100)`), `afegit_el`, `ultima_mod`; `UNIQUE (id_inmoble, id_propietari)`; índex `idx_immoble_propietaris_propietari` (sobre `id_propietari`) i trigger `immoble_propietaris_ultima_mod`. Vegeu "Propietaris i representants". |
| `propietari_representants` | Representants d'un propietari (**un propietari en pot tenir diversos**; un representant en pot ser de diversos propietaris): `id`, `id_propietari` (`NOT NULL`, `ON DELETE CASCADE`), `id_representant` (`NOT NULL`, **sense** `ON DELETE`: un representant assignat a algun propietari no es pot eliminar, `FK_VIOLADA`), `afegit_el` (`DEFAULT`), `ultima_mod`; `UNIQUE (id_propietari, id_representant)`; índex `idx_propietari_representants_representant` i trigger `propietari_representants_ultima_mod`. Migració 011. Migració 013: `comentari` i `representacio_text` (text multilínia: el text del poder o la representació, que es proposa al contracte). |
| `contractes` | Vegeu "Contractes". FK a `inmobles` i a `inquilins` (dues vegades). |
| `documents_contracte` | `id_contracte` (`ON DELETE CASCADE`), `tipus` (text, validat pel Main), `nom_original`, `ruta`, `comentaris` (opcional), `data_document` (opcional, ISO). |
| `documents_immoble` | `id_inmoble` (`ON DELETE CASCADE`), `tipus` (text, validat pel Main), `nom_original`, `ruta`, `comentaris` (opcional), `data_document` (opcional, ISO). |
| `revisions_lloguer` | Una fila per revisió del lloguer d'un contracte (`ON DELETE CASCADE`). Vegeu "Revisions de lloguer". |
| `v_revisions_lloguer`, `v_cartes_pendents` | Vistes per a la pantalla de revisions i per a les cartes (LibreOffice). Vegeu "Revisions de lloguer". |

## Regles de negoci

- **Un immoble no pot tenir contractes amb períodes solapats.** Ho fan complir dos triggers (`contractes_no_solapar_ins` i `_upd`):
  `data_fi` buida = contracte **vigent** (es tracta com `9999-12-31`); el **dia final és inclusiu** (si un contracte acaba el 31-03, el següent
  comença l'01-04 com a molt d'hora); només intervenen `data_inici` i `data_fi` reals (`d_fi_prevista` no compta).
- Restriccions de dates: `data_fi >= data_inici` i `d_fi_prevista >= data_inici`.
- Un immoble o un inquilí **amb contractes no es pot eliminar** (`FK_VIOLADA`). Eliminar un immoble sense contractes esborra els seus documents.
- Un contracte nou **sense** `data_fi` solapa amb qualsevol d'un altre posterior del mateix immoble: per registrar un contracte antic, hi cal posar la
  data de fi des del primer moment.
- **Propietaris d'un immoble** (`immoble_propietaris`):
  - Una fila per parella immoble–propietari (`UNIQUE`: un propietari no pot sortir dos cops al mateix immoble). El percentatge de cada fila és > 0 i <= 100 (`CHECK`).
  - **Que els percentatges d'un immoble sumin exactament 100 no es pot expressar amb un `CHECK`** (cada fila no veu les altres): ho exigeixen el formulari i el Main. Si no sumen 100, no es desa.
  - Eliminar un immoble esborra els seus vincles (`ON DELETE CASCADE`). Un propietari amb immobles assignats **no es pot eliminar** (`FK_VIOLADA`: la clau forana cap a `propietaris` no porta `CASCADE`).
  - **Regles del Main** (`src/main/propietaris.ts`, `desarPropietarisImmoble`): cada percentatge > 0 i <= 100; un propietari no es repeteix dins l'immoble; la suma es comprova **en centèsimes** i ha de ser exactament 100 (10000). **Un immoble pot no tenir propietaris** (llista buida: no hi ha res a sumar) i **no hi ha màxim** de propietaris. Es desa tot en una **transacció**: s'esborren les files de l'immoble i es tornen a inserir.
  - **Errors**: el formulari mostra `immobles.validacio.suma100` ("Els percentatges han de sumar exactament 100 (ara sumen N)."). Si l'error arriba del Main, és un `Error` genèric: `traduirError` el converteix en `DESCONEGUT` ("S'ha produït un error inesperat."). No hi ha cap `CodiError` propi per a la suma.

## Immobles

- **Llista** (`/immobles`): `Id`, adreça, localitat, referència cadastral, superfície (amb `m²`), **Avisos** (caducitats del certificat i de la cèdula i
  l'etiqueta "Contractes amb avisos"), icona d'editar a la primera columna i un menú d'accions (**Contractes, Documents, Editar, Eliminar**).
- **Filtre per propietari** (caixa de filtres, `filtresImmobles.ts`, `FiltresImmobles.tsx`, `Immobles.tsx`): un `MultiSelect` que filtra per **id de propietari** i mostra els immobles de **qualsevol** dels triats. Al desplegable només surten els propietaris que tenen algun immoble, amb l'etiqueta «Nom Cognoms (NIF)»; la cerca no distingeix accents ni majúscules, admet les paraules en qualsevol ordre i també troba pel NIF. L'estat es recorda mentre l'app és oberta, com la resta de filtres; si un propietari triat ja no té immobles o s'ha eliminat, en tornar a la llista se'l treu sol. Immobles llegeix `propietaris.obtenir()` per tenir el NIF. S'hi arriba des de Propietaris (vegeu "Propietaris i representants"): la resta de filtres es buiden.
- **Camps nous (migració 012)**: **Comentari** (`Textarea` multilínia, a la pestanya «Adreça», sota l'adreça) i **Llindar d'ocupació (persones)** (`ced_hab_llindar_ocupacio`, nombre enter >= 1, opcional; a la secció de la cèdula d'habitabilitat, al costat de la superfície útil; la regla és a `validacionsImmoble.ts` amb `Number.isInteger`, sense expressions regulars, i al formulari; els decimals no es bloquegen mentre s'escriu, surt l'error en desar). El llindar **s'exporta** a les cartes de Contractes (`im_ced_hab_llindar`, tipus `numero`, no obligatòria) i a l'exportació d'usuari; el comentari **no s'exporta**.
- **Avisos de caducitat**: certificat i cèdula, a **60 dies** (`DIES_AVIS`) i també un cop caducats. El dia de caducitat el document encara és vigent.
- **"Contractes amb avisos"**: algun dels contractes que surten a la pantalla Contractes amb el filtre per defecte (els en curs i l'últim; abans, "Últims contractes") té algun avís. No compten els tancats antics:
  un "Devolució pendent" de fa anys avisaria per sempre. Surt a la llista i a la barra taronja de l'edició.
- **Edició** (`/immobles/nou` i `/immobles/:id`), en pantalla pròpia:
  - Títol "Editar immoble" amb el subtítol "Id N: adreça" (o "Nou immoble", sense subtítol), barra taronja d'avisos i **una sola fila de botons**:
    *Contractes*, *Documents*, *Immoble nou* i *Eliminar* a l'esquerra; *Tornar* i *Desar* a la dreta. Res a sota. El botó *Desar* queda enllaçat amb el
    formulari per l'atribut `form`.
  - **Quatre pestanyes** amb la capçalera sempre visible: **Adreça**, **Cadastre** (referència, superfície, superfície del pati, **superfície de llocs comuns i percentatge de la finca**, valors
    cadastrals, any de construcció, data i valor de compra), **Certificat i cèdula** (Certificat energètic; Cèdula d'habitabilitat amb la superfície útil) i **Propietaris**. Els camps nous de la finca es fan amb `CampNumeric` (`superficie` i `percentatge`).
  - **Propietaris** (pestanya pròpia, amb un `Fieldset` "Propietaris"): llista editable (propietari i percentatge). `FitxaImmoble` carrega `propietaris.obtenir()` i `propietaris.deImmoble(id)`. **Es desen amb el botó *Desar* de l'immoble**: primer es desa l'immoble i després es crida `desarDeImmoble`, però només si la pestanya ha canviat, o si l'immoble és nou i té propietaris. Si la validació falla, el formulari salta a la pestanya Propietaris. Regles i errors, a "Regles de negoci".
  - **Desar es queda a la pantalla** (refresca subtítol i avisos); un immoble nou passa a `/immobles/:id`. Si la validació falla, el formulari canvia a la
    pestanya del primer camp amb error.
  - **Canvis sense desar** (`form.isDirty()`): *Tornar* i els botons que canvien de pantalla pregunten (`CanvisSenseDesar`: Desar i continuar / Descartar /
    Cancel·lar). **No cobreix el menú lateral ni `Ctrl+R`**: `HashRouter` no té `useBlocker` (caldria un router de dades). **Ctrl+S** desa, **Intro no desa** i **Escape** fa el
    mateix que Tornar (cap dels dos actua amb una finestra o un desplegable visible: `hiHaCapaOberta`).
  - **Validacions** (formulari i Main, `validacionsImmoble.ts`), cada regla entre dos camps només si hi són els dos: superfície útil <= superfície; valor
    cadastral de la construcció <= total; data de compra >= 1 de gener de l'any de construcció; any entre 1800 i l'any actual; imports >= 0. Camps de la finca (opcionals): `superficie_llocs_comuns` ha de ser un nombre finit >= 0 (sense màxim) i `percentatge_finca` un nombre finit entre 0 i 100, **tots dos inclosos**. El formulari aplica els mateixos límits (clau `immobles.validacio.percentatgeFinca`).
- **Documents d'immoble** (`/immobles/:id/documents`):
  - Tipus (llista fixa al codi, `TIPUS_DOCUMENT_IMMOBLE`): `certificat_energetic`, `cedula_habitabilitat`, `fitxa_cadastral`, `fotos`, `altres`.
  - **Documents únics** (`TIPUS_UNICS_IMMOBLE`: certificat, cèdula i fitxa cadastral): un sol document per immoble, garantit **només per l'app**. Es
    gestionen des de l'edició, amb un **clip** al costat del títol de la seva secció: sense document, *Afegir*; amb document, *Visualitzar*, *Editar* i
    *Eliminar*. *Afegir* i *Editar* demanen només el comentari (opcional) i, a la fitxa cadastral, la data; la data d'un certificat o d'una cèdula és la de
    la secció de l'immoble (no es copia). Es desen a l'instant, sense passar per Desar; en un immoble nou, el clip és desactivat. El diàleg del sistema només
    deixa triar un fitxer.
  - **Pantalla de documents**: títol, adreça i una fila *Afegir* (esquerra) / *Tornar* (dreta, porta a l'edició). Llista per ordre d'adjuntat amb menú
    *Visualitzar*, *Editar* i *Eliminar*; els tres tipus únics només *Visualitzar* i *Eliminar*. *Afegir* i *Editar* ofereixen només **Fotos i Altres**.
  - **Adjuntar**: tipus, data i comentari comuns; **el comentari és opcional**. Una fila per fitxer, ordenats pel nom (ordre numèric: `x2` abans de `x10`);
    amb més d'un, el comentari es numera (`1. Sala`; sense comentari, `1.`; amb zero davant a partir de 10).

## Propietaris i representants

- **Model**: un immoble pot tenir **diversos propietaris** (o cap), cadascun amb el seu percentatge (la suma és 100). Les dades personals dels propietaris són com les dels inquilins (telèfon, WhatsApp, Bizum), amb email i IBAN. Un propietari pot tenir **un o més representants** (taula `propietari_representants`, migració 011; abans només n'hi havia un, a `propietaris.id_representant`, ara en desús). Els representants **només** es lliguen als propietaris: no tenen cap relació amb inquilins ni amb immobles.
- **Tractament, domicili i municipi** (migracions 009 i 010): `propietaris` i `representants` porten `tractament` (selector opcional als formularis, que mostra **En / Na** en català i **Don / Doña** en castellà; el valor desat és `sr`/`sra`), `domicili` (una línia de text lliure, que s'ha d'escriure tal com ha de llegir-se després de "amb domicili a") i `municipi` (una línia, opcional; a la fitxa del propietari, al costat del domicili, i al modal del representant, darrere del domicili); `inquilins` només porta `tractament` (el seu domicili és l'immoble llogat). Es validen al Main (`esTractament`, a `src/shared/dadesPersona.ts`; un valor invàlid surt com a `DESCONEGUT`) i es desen buits com a `NULL`.
- **Dades personals compartides** (`src/shared/dadesPersona.ts`, les fan servir el Main i el Renderer): `emailValid`, `ibanValid`, `normalitzaIban` (l'IBAN es desa **sense espais i en majúscules**) i `formatIban` (per mostrar-lo amb grups). Les validacions es fan al formulari **i** al Main, com sempre.
- **Camps obligatoris** (al desar, formulari **i** Main; un valor només d'espais compta com a buit; la BD no els exigeix, sense `NOT NULL`): **Inquilí**: nom, cognoms i NIF. **Propietari**: nom, cognoms, NIF, domicili, municipi i IBAN. **Representant**: nom, cognoms, NIF, domicili i municipi. Continuen opcionals: telèfons, WhatsApp, Bizum, email, tractament i l'IBAN d'inquilins i representants. La llista de camps obligatoris de cada entitat és una **font única** a `dadesPersona.ts`; el Main llança `Error('<camp> obligatori')` (arriba com a `DESCONEGUT`, perquè el formulari ja l'atura) i el formulari mostra l'asterisc i `comu.obligatori`. **Registres antics**: poden tenir nuls a la BD i es continuen llegint, llistant i exportant sense errors, però **en desar donen error** fins que estan complets; *Eliminar* no valida. El NIF informat continua validat amb `nifAcceptat` (inclosa l'excepció de l'invàlid no tocat); un NIF buit ja no és vàlid. S'han esborrat la regla «cal nom o cognoms» i les claus `*.validacio.nomOCognoms`.
- **`nomComplet(persona)`** (`dadesPersona.ts`): l'única funció que ajunta nom i cognoms (retalla cada part, omet les buides, les separa amb un espai, torna `''`; mai «null» ni «undefined»). `nomICognoms`, `nomPersona` (`textContracte.ts`), `nomFitxer`, `nomInquili` i els llocs que ho feien en línia hi deleguen (`|| t('…senseNom')` per als registres antics). Un segon inquilí existent sense nom ni cognoms ara surt com «Anna Serra i (sense nom)» a les llistes i a `inquilins_noms` dels dos modes d'exportació (abans es perdia: el defecte conegut de `nomsInquilins1i2`, que passa a `nomsInquilins(primer, segon | null)`). No es toquen la clau d'ordenació de `contractes.ts` ni les vistes de les migracions 006 i 008.
- **NIF / NIE / CIF** (`normalitzaNif`, `nifValid`, `nifAcceptat`, a `dadesPersona.ts`; funcions pures, sense `Intl` ni `\d`): **cap camp de tipus**, el format del valor ja diu si és NIF, NIE o CIF. `normalitzaNif` treu espais, punts, guions i barres i passa a majúscules. `nifValid`: **NIF** = 8 xifres + lletra (`"TRWAGMYFPDXBNJZSQVHLCKE"[num % 23]`); **NIE** = X/Y/Z + 7 xifres + lletra (X→0, Y→1, Z→2 davant del número); **CIF** = lletra inicial de `ABCDEFGHJNPQRSUVW` + 7 xifres + control (lletra per a P, Q, R, S, N, W; xifra per a A, B, E, H; qualsevol de les dues per a la resta). Qualsevol altra cosa (K/L/M, passaports...) és **invàlida**. `nifAcceptat(nif, desat)` és la regla única del formulari i del Main: cert si el NIF normalitzat és igual al desat (**excepció de les dades antigues**, com amb el signant i l'IBAN del contracte) o si és vàlid. El NIF és opcional (buit, o fet només de separadors, es desa com a `NULL`); si s'informa, **es desa sempre normalitzat** (un NIF antic invàlid sense tocar també es reescriu normalitzat). Al Main, `preparar(d, nifDesat)` llegeix el desat dins la mateixa transacció (a Inquilins i Representants l'`UPDATE` ara va en una); l'error és un `Error` normal (arriba com a `DESCONEGUT`, perquè el formulari ja l'atura). Les tres fitxes (Inquilí, Propietari, Representant) mostren l'error de validació i un **avís groc** no bloquejant sota el camp quan el NIF desat és invàlid i no s'ha tocat. Textos a `comu` (una sola còpia per a les tres fitxes). Verificat amb un script fora del repositori sobre el codi real.
- **API** (als dos fitxers del preload, `index.ts` i `index.d.ts`):
  - Bloc `propietaris`: `obtenir()`, `obtenirUn(id)`, `crear(dades)`, `actualitzar(id, dades)`, `eliminar(id)`, `deImmoble(idInmoble)` (els propietaris d'un immoble, amb el percentatge), `nomsPerImmoble()` (els noms dels propietaris de cada immoble, per a la llista d'immobles) i `desarDeImmoble(idInmoble, files)`.
  - Bloc `representants`: `obtenir()`, `obtenirUn(id)`, `crear(dades)`, `actualitzar(id, dades)`, `eliminar(id)`, `dePropietari(idPropietari)` (els ids dels seus representants, en l'ordre desat) i `perPropietari()` (totes les parelles `{ id_propietari, id_representant }`, tipus `RepresentantPropietari`, per a la llista de propietaris).
  - `propietaris.crear(dades, representants)` i `propietaris.actualitzar(id, dades, representants)` reben com a segon paràmetre la llista d'ids de representants (`number[]`).
- **Pantalles i rutes** (`lloguers.tsx`): **Propietaris** a `/propietaris` (llista, `Propietaris.tsx`) i `/propietaris/nou` i `/propietaris/:id` (alta i edició en pantalla pròpia, `FitxaPropietari.tsx`). **Representants** a `/representants` (llista, `Representants.tsx`) i `/representants/nou` i `/representants/:id` (alta i edició en pantalla pròpia, `FitxaRepresentant.tsx`, amb el patró de `FitxaInquili`: *Tornar* a la dreta del títol, *Desar* i *Eliminar* a sota, Ctrl+S desa, **Intro no desa**, Escape torna, diàleg de canvis sense desar; el modal `FormulariRepresentant` s'ha eliminat). Cap pantalla porta a la fitxa d'un representant, tret de la llista; no hi ha icona d'editar al desplegable del signant ni a la fitxa del propietari (es podria afegir). Totes dues surten al menú lateral (`menu.propietaris` i `menu.representants`), darrere d'Inquilins. L'assignació de propietaris a un immoble es fa des de l'edició de l'immoble (vegeu "Immobles").
- **Navegació des de Propietaris cap a Immobles** (`utils/navegarPropietari.ts`, que fan servir la llista i la fitxa): l'opció depèn dels immobles del propietari: **0** → «Nou immoble» (`/immobles/nou`); **1** → «Editar immoble» (la fitxa d'aquell immoble); **2 o més** → «Anar a Immobles» (la llista, filtrada només per aquest propietari; la resta de filtres es buiden). **Llista de Propietaris**: columna nova «Immobles» (nombre, a la dreta); la paperera s'ha convertit en un **menú d'accions** (`…`) amb **Editar**, l'opció d'Immobles de la taula i **Eliminar** (en vermell, amb la confirmació de sempre); la icona d'editar de la primera columna es manté. **Fitxa del propietari**: menú **«Anar a»** a l'esquerra de *Tornar* (com a la fitxa de Contractes) amb l'opció d'Immobles i «Llista de propietaris»; totes dues passen per `anarAmbGuarda` (canvis sense desar: pregunta) i, en un propietari nou, l'opció d'Immobles és desactivada. Claus noves: `propietaris.accions.anarImmobles` i `propietaris.llista` (la resta es reutilitza); esborrada `immobles.filtres.cercaPropietaris`. Manuals `llistaImmobles.md` (ca i es) actualitzats. *Idea per més endavant*: en crear un immoble nou des d'un propietari, que el propietari ja surti posat.
- **Representants d'un propietari** (migració 011; la llista s'ha redissenyat a la 013, vegeu «Fitxa en pestanyes» a sota): a la fitxa del propietari, un `Fieldset` «Representants» amb una **llista editable** (patró de la pestanya de propietaris de l'immoble, sense percentatge): cada fila és un `Select` cercable i obligatori (els representants del catàleg, amb el NIF; els ja triats en altres files no hi surten) i una paperera. *Afegir representant* queda desactivat quan ja hi ha tantes files com representants al catàleg. Textos per a catàleg buit i per a propietari sense representants; fila buida i representant repetit són errors de formulari (el Main torna a validar-ho: enters, sense repetits, existents). Es desa amb el botó *Desar* de la fitxa, dins **la mateixa transacció** que el propietari (també en crear: si un representant no existeix, el propietari no es crea). L'ordre de la llista es desa i es mostra tal qual; només es reescriu si la llista ha canviat (mateixos ids en el mateix ordre = no es toca res, i `afegit_el` es conserva). Després de desar, la fitxa torna a llegir `representants.dePropietari`. `form.isDirty()` ja compta la llista (cap canvi a `anarAmbGuarda`). La columna «Representants» de la llista de Propietaris mostra tots els noms separats per comes.
- **Fitxa en pestanyes (bloc B, migració 013)**: la fitxa del propietari té dues pestanyes (patró de la fitxa d'Immobles; la pestanya activa viu a la part exterior i, en crear, es torna a la primera). **«Dades personals»**: el `Fieldset` de dades i, a sota, **«Comentari»** (`Textarea` multilínia, `comu.comentari`). **«Representants»**: **un `Fieldset` per representant** (llegenda: el nom del triat, o «Representant N»), amb el `Select` cercable i obligatori, **Comentari** i **Text de representació** (tots dos `Textarea` multilínia, `autosize`, `minRows` 3–4, opcionals; retallats, buit → `NULL`) i la paperera. Els errors surten **sota el `Select` de la fila que falla**; si l'error és a la pestanya no visible, en desar es salta a la pestanya amb error (`pestanyaDelPrimerError`). Canviar el representant d'una fila **conserva** els textos; treure una fila i desar n'elimina els textos, sense confirmació. API: `representants.dePropietari(id)` torna `RelacioRepresentant[]` (`{ id_representant, comentari, representacio_text }`, en l'ordre desat) i `propietaris.crear/actualitzar(..., representants)` reben aquesta estructura; només es reescriu la llista si canvia algun id, l'ordre o un dels dos textos. Els comentaris i els textos de relació **no s'exporten**.
- **Text de representació proposat al contracte**: `candidatsSignant` dona, per a cada representant candidat, els textos de les seves relacions amb els propietaris **d'aquell immoble** (en l'ordre dels propietaris; omet els buits; `RepresentantSignant.textosRepresentacio`). La regla viu a `textContracte.ts` (`textRepresentacioProposat(signant, nombrePropietaris, idioma)`; el Main no la repeteix): signant **propietari** i immoble amb més d'un propietari → «en nom propi i en representació de» (castellà: «en nombre propio y en representación de»); signant **representant** → els textos de relació, **un per línia, en l'ordre dels propietaris, sense repetits**; representant sense cap text de relació → **camp buit** (el text per defecte és només per al propietari); propietari únic → buit. `representacioEnCanviarSignant` rep el signant sencer: en canviar de signant, si el camp és buit **o és exactament el que es va proposar per a l'anterior** (no tocat), se substitueix pel proposat per al nou; si l'usuari l'ha modificat, es manté. Només actua en canviar de signant (obrir un contracte antic no hi escriu res). `representacioObligatoria` no canvia. L'exportació de cartes continua fent servir només `textRepresentacioPerDefecte` (cap valor de reserva a partir de la relació).
- **Eliminar**: un representant assignat a algun propietari, o signant d'un contracte, no es pot eliminar (`FK_VIOLADA`, missatge genèric); un propietari eliminat s'emporta les seves files (`CASCADE`). **Signant**: `candidatsSignant` passa per `propietari_representants`: tots els representants de cada propietari de l'immoble, cadascun una vegada i amb els noms que representa (ordre: percentatge del propietari, `ip.id`, `pr.id`).
- **Verificat** amb 54 proves del `propietaris.ts`, `representants.ts` i `contractes.ts` reals (BD en memòria, migracions 001–011) i un script per comprovar la migració sobre una còpia de la BD real (`copia.js`, al scratchpad de Claude Code, fora del repositori).

## Inquilins

- **Llista** (`/inquilins`, amb `PantallaTaula`: capçalera fixa): nom, cognoms, NIF, telèfon, WhatsApp, Bizum, **email i IBAN**; icona d'editar a la primera columna i d'eliminar a l'última, amb `Tooltip`; eliminació amb confirmació. L'ordre el fa el Main amb `localeCompare('ca')` (SQLite ordena en binari).
- **Alta i edició en pantalla pròpia** (`FitxaInquili.tsx`, `/inquilins/nou` i `/inquilins/:id`): substitueix el modal `FormulariInquili`, que s'ha eliminat. El botó *Tornar* és a la dreta del títol.
- **Des del contracte**: la icona "Editar l'inquilí" del formulari de contracte porta a `/inquilins/:id` (amb `anarAmbGuarda`: pregunta abans de sortir si hi ha canvis sense desar). El formulari de contracte ja no refresca la llista d'inquilins en tornar (l'antic `onInquilinsCanvi` s'ha eliminat).
- **Validació** (formulari i Main, `inquilins.ts` amb `dadesPersona.ts`): nom, cognoms i NIF obligatoris (vegeu «Camps obligatoris», a Propietaris i representants); l'email i l'IBAN, si s'informen, han de ser vàlids; el NIF/NIE/CIF ha de ser vàlid (amb l'excepció de les dades antigues; vegeu «Dades personals compartides»). L'IBAN i el NIF es desen normalitzats. **Comentari** (migració 012): `Textarea` multilínia en un `Fieldset` propi sota «Dades personals»; el mateix a Representants.
- Un inquilí amb contractes no es pot eliminar (`FK_VIOLADA`).

## Contractes

### Model

- Un contracte lliga un **immoble** amb un **inquilí** i un segon inquilí opcional. Un immoble té molts contractes al llarg del temps, mai solapats.
- **No hi ha pròrroga**: el contracte continua vigent passada la `d_fi_prevista`. Quan acaba de debò, es **tanca** (`data_fi`) i, si cal, es crea un
  contracte nou pel mateix inquilí, que es gestiona com un altre (fiança nova, sense relació amb l'anterior). El tancat conserva la devolució de la fiança.
- Les dades de fiança i de devolució són a `contractes`; els fitxers, a `documents_contracte`. El contracte **no** guarda l'`id` de cap document.

### Columnes de `contractes`

| Grup | Columnes |
|---|---|
| Bàsiques | `id_inmoble`, `data_inici`, `data_fi` (buida = vigent), `motiu_fi`, `id_inquili`, `id_inquili_2` (opcional), `d_fi_prevista`, `comentaris` |
| Lloguer | `lloguer_inicial`, `lloguer_actual`, `data_ultima_revisio` (obligatòria, ISO, `>= data_inici`) |
| Fiança (ingrés) | `fianca_import` (la **fiança INCASOL**), `fianca_adicional` (`NOT NULL DEFAULT 0`), `fianca_nc` (registre INCASOL, p. ex. `NC 0230241403599`), `fianca_data_model2`, `fianca_data_ingres`, `fianca_data_notificacio`, `fianca_num_registre` (el de la notificació), `fianca_comentari` (incidències amb l'INCASOL) |
| Signant (migracions 009 i 010) | `signant_propietari` (FK a `propietaris`), `signant_representant` (FK a `representants`), `representacio_text` (text lliure) i `iban_arrendador` (IBAN on cobra l'arrendador, text, còpia). Vegeu "Signants del contracte". |
| Referència (migració 014) | `num_referencia` (text, **únic**, opcional; només majúscules A–Z i xifres, sense espais, **màxim 20 caràcters**; buit = `NULL`) |
| Devolució | `devolucio_nc`, `devolucio_data_sollicitud`, `devolucio_data_cobrament` (abonament de l'INCASOL), `devolucio_import` (import a retornar a l'inquilí), `devolucio_motiu` (**justificació** de l'import) |

`motiu_fi` pren un valor de `MOTIUS_FI`: `no_renovacio`, `voluntaria`, `nou_contracte`, `altres` (nom visible traduït a `contractes.motiusFi.*`).

### Regles

**A la BD** (`CHECK`): `id_inquili_2 <> id_inquili`; `fianca_nc` i `fianca_data_model2` o les dues o cap; `fianca_num_registre` i `fianca_data_notificacio` o les
dues o cap; les dades de devolució (dates, import i motiu) només amb el contracte tancat; dates ISO.

**Al Main i al formulari** (`preparar`, a `contractes.ts`):
- `devolucio_nc` i `devolucio_data_sollicitud` s'informen **junts**; `devolucio_nc` i `motiu_fi` només amb el contracte tancat.
- L'abonament no pot ser anterior a la sol·licitud, ni la sol·licitud a la data de fi (només es compara si les dues dates tenen format ISO).
- Imports, lloguers i fiança addicional >= 0 (la fiança addicional, si no arriba, és 0). `motiu_fi` ha de ser de la llista.
- **Justificació obligatòria** si l'import a retornar és inferior a `fianca_import + fianca_adicional`.

### Lloguer actual i revisions

- `lloguer_actual` i `data_ultima_revisio` són la dada viva que fa servir tota l'app (i l'avís de revisió). **Només les canvien les revisions** (vegeu "Revisions de
  lloguer"): en desar el contracte des del formulari, el Main **ignora** els valors que arribin per a aquests dos camps.
- En **crear**, el Main fixa `lloguer_actual = lloguer_inicial` i `data_ultima_revisio = data_inici` (ignora el que arribi). Un trigger no pot fer-ho: la
  columna `NOT NULL` fallaria abans.
- En **actualitzar**, `id_inmoble` s'ignora (l'immoble no es pot canviar). L'única excepció és l'**arrossegament**: mentre el contracte no s'ha revisat mai
  (`data_ultima_revisio = data_inici`) **i no té cap fila a `revisions_lloguer`**, el lloguer actual i la data segueixen el lloguer inicial i la data d'inici. La
  comprovació de les revisions evita que una revisió amb el dia d'efecte igual al d'inici es confongui amb "mai revisat".
- Els contractes revisats **abans** que existís l'historial no tenen files a `revisions_lloguer`: la primera revisió nova en captura el lloguer i la data actuals, i
  eliminar-la els restaura.

### Formulari (`/immobles/:id/contractes/nou` i `/immobles/:id/contractes/:idContracte`)

- L'immoble és fix (no es pot canviar ni en crear ni en editar). Títol "Nou contracte" / "Editar contracte" i l'adreça com a subtítol. Si hi ha avisos (només en
  editar), una **barra taronja** sota el subtítol, una línia per avís.
- **Una sola fila de botons**: *Desar* (`IconCheck`), *Documents*, *Afegir* i *Eliminar* a l'esquerra (els tres últims, en editar); *Tornar*
  (`IconCornerUpLeft`) a la dreta. Res a sota. **Ctrl+S** desa; **Intro no desa**; **Escape** = Tornar. Tornar i els botons que canvien de pantalla pregunten si
  hi ha canvis sense desar. Cap tecla actua si hi ha una finestra o un desplegable **visible** (`hiHaCapaOberta`, `utils/teclat.ts`: els desplegables de Mantine
  poden quedar muntats i amagats). *Eliminar* no pregunta pels canvis.
- **Desar es queda a la pantalla**; un contracte nou passa a l'edició. Si la validació falla, canvia a la pestanya del primer camp amb error.
- **Pestanya Dades**:
  - *Signant (part arrendadora)* i *Cobrament*: vegeu "Signants del contracte". Són a una **pestanya pròpia**, "Dades pel contracte" (en castellà "Datos para el contrato"); el nom intern de la pestanya continua sent `signants`.
  - *Dades del contracte*: immoble (de només lectura), inquilins (desplegables cercables, amb la icona "Editar l'inquilí" que porta a la fitxa de l'inquilí), *Inici* (amb el clip del document *Contracte*), *Fi prevista* i comentari.
    **Número de referència** (migració 014): primera línia de «Dades del contracte», a l'esquerra, i l'immoble a la dreta. Les majúscules es posen mentre s'escriu; els extrems es retallen en desar. Un caràcter no permès, un espai interior o més de 20 caràcters donen error sota el camp; un duplicat també (`REFERENCIA_DUPLICADA`, error propi de `CodiError`; el camp es marca i es canvia a la pestanya «Dades»; l'error s'esborra en modificar-lo). Regles a `src/shared/referenciaContracte.ts` (funcions pures; la transformació a majúscules només toca `a–z`, perquè `toUpperCase()` convertiria `ß` en `SS`; sense expressions regulars). Al Main, `preparar` retalla, passa a majúscules, valida i comprova la unicitat dins la transacció (excloent el mateix contracte; si hi ha també solapament, surt primer l'error de la referència); `errors.ts` també tradueix `SQLITE_CONSTRAINT_UNIQUE` si és el de `contractes.num_referencia`. Opcional (els contractes antics no en tenen). No és a la llista de Contractes ni als filtres (possible millora: cercar per referència).
  - *Lloguer*: primera fila *Lloguer inicial*, *Fiança INCASOL* i *Fiança addicional*; segona fila (en editar) *Lloguer actual* i *Última revisió* (de només lectura) i
    el botó *Revisions de lloguer* a la dreta: porta a la pantalla de revisions del contracte (preguntant abans si hi ha canvis sense desar), també amb el contracte tancat.
  - *Tancament*: *Data de fi* (**sempre editable**, també en un contracte nou), *Motiu de fi*, *Import a retornar* i *Justificació de l'import a retornar*
    (multilínia). Els tres últims, **desactivats** mentre no hi ha data de fi. En posar la data de fi per primer cop, l'import a retornar surt amb la **suma de les dues
    fiances**. Esborrar la data de fi buida els camps de tancament i de devolució i els desactiva. La justificació és obligatòria si l'import és inferior a la suma.
- **Pestanya Fiança INCASOL**: *Ingrés de la fiança* (NC, data del model 2, data de l'ingrés, núm. de registre i data de la notificació), *Devolució de la fiança*
  (NC, data de sol·licitud i data d'abonament, desactivats sense data de fi) i *Comentari*. Un camp desactivat es distingeix amb el fons gris de Mantine.
- **Notificacions en desar**: si un contracte obert passa a tancat i té fiança, avís groc "queda pendent gestionar la devolució"; si és obert, té *Fiança INCASOL* > 0 i
  no té data d'ingrés, avís groc "cal gestionar l'ingrés a l'INCASOL" (a cada desat mentre sigui pendent).
- Un contracte tancat demana confirmació abans d'editar-lo (des de la llista).

### Signants del contracte

**Fet (pas 2 del circuit)**
- **Un sol signant** per la part arrendadora, **opcional**: o un **propietari** de l'immoble o un **representant** d'un d'aquests propietaris (`contractes.signant_propietari` / `signant_representant`, mai tots dos; la regla és al Main i al formulari, la BD no té `CHECK`). `representacio_text` és text lliure multilínia.
- **Candidats** (`candidatsSignant(idInmoble, idContracte)`, al Main; canal IPC `contractes.candidatsSignant`, als dos preload): els propietaris de l'immoble (el de més percentatge primer), els representants d'aquests propietaris (cadascun una vegada, amb els noms que representa) i `nombrePropietaris`. Si el signant desat ja no és candidat, també hi surt, marcat `candidat: false`. La mateixa funció omple el desplegable i valida en desar.
- **Desplegable** cercable i netejable, amb grups "Propietaris" i "Representants" (valor `p:<id>` o `r:<id>`, i per això no se'n poden triar dos). Els representants surten com "Pere Soler (representa: Anna Puig, Joan Puig)" (en castellà, "representa a:"). Si l'immoble no té propietaris, "L'immoble no té propietaris".
- **Text de representació**: obligatori quan qui signa no és ell sol tota la part arrendadora (`representacioObligatoria`, a `src/shared/signant.ts`, la fan servir Main i formulari): signa un **representant**, o signa un **propietari** i l'immoble en té **més d'un**. Si el signant és l'únic propietari, és opcional. **Sense signant, el camp és desactivat i buit** (esborrar el signant el buida). Un text sense signant és un error al Main.
- **Contractes antics**: **si el signant no ha canviat respecte del desat, no es bloqueja per cap regla** (ni candidat, ni text obligatori), al formulari i al Main: la propietat d'un immoble pot canviar després, i no ha d'impedir editar un contracte antic. L'asterisc i l'**avís groc** (un text sota el desplegable: "El signant ja no és propietari ni representant d'un propietari d'aquest immoble.") continuen avisant. L'avís groc **no** passa per `avisosContracte` (no afecta llistes, etiqueta d'Immobles ni barra taronja). Canviar el signant, o tornar-lo a posar després de treure'l, aplica la regla completa. En crear, el signant buit és vàlid.
- **Desar** el signant i la validació van dins d'una transacció (també en crear). Un propietari o representant que és signant no es pot eliminar (`FK_VIOLADA`, amb el missatge genèric "L'operació no és possible perquè hi ha dades relacionades."; millorar-lo és pendent).
- **Verificat** amb 28 proves del `contractes.ts` real sobre una BD en memòria amb les migracions 001–009.
- Els tres camps nous són a `CAMPS` (surten també a les llistes, sense canvi visible).

**Fet (pas 3a: migració 010, municipi, IBAN, tractament)**
- **Municipi** a propietaris i representants (vegeu "Propietaris i representants").
- **IBAN de l'arrendador** (`iban_arrendador`), en un `Fieldset` propi **"Cobrament"** sota el del signant, a la pestanya "Dades pel contracte". Desplegable cercable i netejable, **opcional**, amb **una opció per IBAN**: els titulars (si dos propietaris comparteixen compte, surten tots dos) i l'IBAN formatejat (`formatIban`), per exemple "Anna Puig, Joan Puig: ES91 2100…". Només propietaris de l'immoble amb IBAN (no representants). Es desa **com a text**, normalitzat, **còpia** de l'IBAN triat; l'IBAN no està lligat al signant (pot ser el de qualsevol propietari). Si cap propietari en té, el desplegable diu "Cap propietari de l'immoble té IBAN".
- **Regles** (formulari i Main, `preparar`): si s'informa, ha de ser un IBAN vàlid (`ibanValid`); si és nou o ha canviat, ha de coincidir amb l'IBAN d'un propietari de l'immoble desat. **Mateixa excepció que el signant**: si no ha canviat respecte del desat, no es bloqueja, encara que el propietari hagi canviat d'IBAN. Llavors el valor desat surt a la llista marcat "no coincideix amb cap propietari actual", amb un **avís groc** sota el desplegable (fora de `avisosContracte`). Tornar a l'IBAN antic després de canviar-lo és un canvi i aplica la regla completa.
- **Dades**: `candidatsSignant` retorna també `ibans: { iban, titulars, candidat }[]` (el mateix canal IPC; no se n'ha creat cap de nou). `iban_arrendador` és a `CAMPS` i al tipus `Contracte`.
- **Selector de tractament**: les etiquetes de `comu.tractaments.sr` i `.sra` són **En / Na** (ca) i **Don / Doña** (es); el valor desat continua sent `sr`/`sra`.
- **Verificat** amb 20 proves del Main (BD en memòria, migracions 001–010), a més de les 28 del pas 2.

**Fet (pas 3b: part dels arrendataris)**
- `textArrendataris(inquilins, idioma)` a `src/shared/textContracte.ts` (funció pura, sense `Intl` ni expressions regulars; la fan servir Main i Renderer). `PersonaArrendataria` és `Pick<Inquili, 'nom' | 'cognoms' | 'nif' | 'tractament'>`. Els textos són a una taula `Record<Idioma, ...>` (no a ca.json/es.json), de manera que afegir un idioma o un tractament obliga a completar-la.
- **Format** (apòstrof tipogràfic ’): català `<tractament> <NOM COGNOMS>, major d’edat, amb document d’identitat número <nif>`; castellà `<tractament> <NOMBRE APELLIDOS>, mayor de edad, con documento de identidad número <nif>`. Es fa servir "document d'identitat", genèric (DNI, NIE...), i no "Document Nacional d'Identitat".
- **Tractament**: català `sr` → *En*, `sra` → *Na*, sense tractament → *En/Na*; castellà *Don*, *Doña*, *Don/Doña*. **No s'apostrofa mai** (`En ANNA`, `Na EULALIA`). Qualsevol valor desconegut es tracta com a sense tractament.
- **Unió**: dues persones `A, i B` (castellà `A, y B`); tres o més `A, B, i C`; cap, `''`. Només es retallen els extrems de nom, cognoms i NIF (els espais interiors i les majúscules queden com a la BD); un camp d'espais compta com a buit; sense NIF s'omet la part del document; una persona sense nom ni cognoms s'ignora.
- Exemple (català, dos inquilins sense tractament): `En/Na EDGAR FUENTES DE LA ROSA, major d’edat, amb document d’identitat número 41625996K, i En/Na NATALIA TENA PARRA, major d’edat, amb document d’identitat número 79272396K`.
- El text **segueix l'idioma de l'app**. **Verificat** amb 26 proves de text exacte. Encara no la crida ningú: es farà servir a l'exportació per a cartes (cop 2).

**Fet (exportació de Contractes, en dos cops)**
- **Cop 1**: l'exportació d'usuari de Contractes (*Desar les dades en un fitxer…*) porta els camps nous: tractament dels inquilins, signant (tipus i nom), text de representació, IBAN de l'arrendador, una columna "Inquilins" i els propietaris (1–4, 5 columnes cadascun).
- **Cop 2a**: el **mode cartes** de Contractes a la llista (menú *Exportar* amb dues opcions, fitxer fix `~/Lloguers/cartes/contractes.<ext>`, `TIPUS_CARTES = ['revisions','contractes']`), amb **dues files per contracte** (`arrendador` i `arrendatari`) i els propietaris numerats **fins a 4**. Detall (columnes reals) a "Exportació i cartes → Contractes".
- **Cop 2b**: menú **Exportar contracte** a la fitxa del contracte (vegeu "Exportació i cartes → Contractes").
- **Avís de signant**: si l'immoble té **més d'un propietari** i el contracte **no té signant** (`faltaSignant`): **actualització**: ara no se salta cap contracte: a l'exportació **massiva** s'exporta amb el primer propietari com a signant i surt una notificació groga amb el recompte; a la **fitxa d'un contracte** es demana confirmació (amb el nom del primer propietari) i, si es continua, s'exporta amb ell com a signant (vegeu «Fet (refinament de l'exportació per a cartes)»). Amb un sol propietari no cal signant. La llista Contractes mostra l'etiqueta **«Falta signant»**. Només al mode cartes (*Desar les dades en un fitxer…* no canvia).
- **Plantilles**: l'usuari fa servir **diverses plantilles** segons la part arrendadora (propietari sol, representant, diversos propietaris...). L'app **no** construeix els paràgrafs de l'arrendador; només el de la part arrendatària (`arrendataris_text`).

**Fet (refinament de l'exportació per a cartes)**
- **Signant sempre ple** (només mode cartes): si el contracte no té signant, les columnes `signant_tipus` i `sig_*` s'omplen amb el **primer propietari** (el de més percentatge, el mateix que `prop1_*`); `signant_tipus` val «Propietari». Sense cap propietari, queden buides (i surt la marca de «falta info»). `FilaExportContracte.signantPerDefecte` només el posa a cert `DadesCartesContractes`; el mode usuari no canvia.
- **Ja no se salta cap contracte** en l'exportació massiva (desapareixen `saltarSenseSignant`, el camp `saltats` i les claus `contractesSaltats_*`). Els contractes amb més d'un propietari i sense signant (els de l'etiqueta «Falta signant») s'exporten amb el primer propietari, i en acabar surt una **notificació groga** que no es tanca sola, d'una línia: «N contractes exportats amb el primer propietari com a signant» (`exportacio.contractesSignantPerDefecte_one`/`_other`; el recompte només compta aquests, no els d'un sol propietari). A la **fitxa**, el diàleg de confirmació es manté amb el text nou: «…S'exportarà com a signant el primer propietari, {{nom}}. Vols continuar?» (`contractes.avisSignantExportacio`).
- **Columnes obligatòries** (`DefColumna.obligatoria?: boolean | ((fila) => boolean)`; constant `FALTA_INFO = '***FALTA INFO***'` a `formatExportacio.ts`, igual en català i castellà, sense i18n): al mode cartes, si el valor és `null`, buit o només espais, es posa la marca; a les columnes `data`/`moneda`/`decimal` va **només a `<nom>_text`** i la crua queda buida. Obligatòries: `immoble_adreca`, `im_codi_postal`, `im_localitat`, `im_ref_catastral`, `im_superficie_m2`, `im_superficie_util`, `im_cert_en_class`, `im_cert_en_data`, `im_ced_hab_reg`, `im_ced_hab_data`, `inq1_nom_complet`, `inq1_nif`, `arrendataris_text`, `ct_data_inici`, `ct_lloguer_ini`, `signant_tipus`, `sig_nom_complet`, `sig_nif`, `sig_domicili`, `sig_municipi`, `iban_arrendador`, `prop1_nom_complet`, `prop1_nif`, `prop1_domicili`, `prop1_municipi`; i `inq2_nom_complet` i `inq2_nif` **només si hi ha segon inquilí**. **No** ho són: telèfons, tractaments, `im_provincia`, `ct_data_fi`, `ct_fianca_adicional`, `inquilins_noms`, propietaris 2–4, `representacio_text`, `im_ced_hab_llindar`, `ct_num_referencia`, `destinatari` i `nom_fitxer`. **Excepció amb zero** (`DefColumna.zeroSiNul`): `ct_fianca_import_text` i `im_superficie_pati_text`, si són nuls, valen `0,00` (la crua no canvia); un `0` real entra pel camí normal. Cap canvi al mode usuari.
- **Text de representació per defecte del propietari**: vegeu «Text de representació proposat al contracte» (a Propietaris i representants). A l'exportació de cartes, `representacio_text` surt amb el text per defecte si el signant (real o el primer propietari per defecte) és un propietari, l'immoble en té més d'un i el text de la BD és buit; si hi ha text, es respecta. En canviar de propietari a representant sense tocar el text per defecte, s'esborra.
- **Paràgraf dels arrendataris en 6 camps** (per poder posar els noms en negreta al Writer): `arr1_tractament` («En » / «Na » / «En/Na »; castellà «Don » / «Doña » / «Don/Doña »; **amb un espai al final**), `arr1_nom`, `arr1_document` (`, major d’edat, amb document d’identitat número <nif>,`, amb coma final; castellà `, mayor de edad, con documento de identidad número <nif>,`), `arr2_tractament` (` i Na `, castellà ` y Doña `, amb espais als dos extrems), `arr2_nom`, `arr2_document`; els tres de l'`arr2` són **buits** si no hi ha segon inquilí. Sense NIF, el número porta `FALTA_INFO`. `arr1_*` obligatòries. Van just després d'`arrendataris_text`, que **no ha canviat**. Funcions pures `partsArrendatari` a `textContracte.ts` (comparteixen peces amb `textArrendataris`). Concatenats, donen «Na Dolores Muñoz Garcia, major d’edat, amb document d’identitat número 99999999R, i Na Marta Pons Ballus, major d’edat, amb document d’identitat número 77777777R,». **Espais als extrems**: l'ODS els codifica com `<text:s/>` i l'XLSX porta `xml:space="preserve"` (verificat rellegint); al **CSV de les cartes**, els valors amb un espai al principi o al final van **entre cometes** (paràmetre opcional de `contingutCsv` que només passa `cartes.ts`; el CSV d'usuari no canvia). Això es va comprovar escrivint i rellegint, **no** al Writer. A la plantilla, els camps `arr1_nom` i `arr2_nom` es posen en negreta; la frase de l'immoble que s'hi lliga és «amb domicili a l’immoble objecte del present contracte d’arrendament, que és el seu habitatge habitual».
- **Columnes noves** al mode cartes: `im_ced_hab_llindar` (tipus `numero`, sense `_text`) i `ct_num_referencia` (tipus `text`, just abans de `ct_data_inici`), a més de les sis `arr*`. Amb elles, el mode cartes passa de 68 a **76 columnes** (càlcul, no verificat executant el codi). Al mode usuari: columnes «Llindar d'ocupació» (a les de la cèdula) i «Número de referència» (entre «Segon inquilí (opcional) 2 - ID» i «Inici»).

### Documents del contracte

- **Tipus fixos al codi** (`TIPUS_DOCUMENT_CONTRACTE`): `contracte`, `annex`, `fianca_model2`, `fianca_notificacio`, `fianca_model3`, `rebut`, `altres`, `documents_inquili`.
  El nom visible surt de `documents.tipus.<tipus>`. **No hi ha taula de tipus, ni classes, ni sembrat.**
- **Documents únics** (`TIPUS_UNICS_CONTRACTE`: contracte, model 2, notificació, model 3 i rebut), amb un **clip** al costat de la data de la seva secció del formulari: *Inici*,
  *Data del model 2*, *Data de l'ingrés* (rebut), *Data de la notificació* i *Data de sol·licitud* (model 3). Un sol document per contracte, garantit només per l'app. Sense document, *Afegir*
  obre **directament** el diàleg del sistema (un sol fitxer, sense comentari); amb document, *Visualitzar* i *Eliminar* (no hi ha *Editar*: per canviar el fitxer, s'elimina i
  se'n torna a adjuntar un). Es desen a l'instant, sense passar per Desar, i refresquen la barra d'avisos. En un contracte nou, els clips són desactivats. La **data**
  no es desa: es mostra la de la secció del contracte.
- **Tipus lliures** (`TIPUS_LLIURES_CONTRACTE`: els que no són únics: annex, altres i **documents de l'inquilí**, que són dades sensibles i es guarden amb el contracte), només des de la
  pantalla de documents.
- **Pantalla de documents** (`/immobles/:id/contractes/:idContracte/documents`): títol, subtítol (adreça i data d'inici), barra d'avisos de documents que falten i una fila
  *Afegir* (esquerra) / *Tornar* (dreta, porta al formulari). Llista per ordre d'adjuntat, amb menú *Visualitzar*, *Editar* i *Eliminar* (els quatre tipus únics, sense *Editar*).
  *Afegir* i *Editar* ofereixen només els tipus lliures.
- **Adjuntar**: el comentari és **opcional**; amb diversos fitxers, una fila per fitxer ordenats pel nom (ordre numèric), amb el comentari numerat (`1. Sala`; sense
  comentari, `1.`; amb zero davant a partir de 10). Els tipus únics només deixen triar un fitxer.

### Avisos

| Avís | Quan | Només per a |
|---|---|---|
| Fi prevista | A **90 dies** de `d_fi_prevista` (`DIES_AVIS_FI`), i també un cop passada (sense pròrroga, és l'única senyal) | contractes vigents |
| Revisió de lloguer | A **30 dies** (`DIES_AVIS_REVISIO`) de l'aniversari de l'última revisió (`data_ultima_revisio` + 1 any), i també un cop passat | contractes vigents |
| Ingrés pendent | *Fiança INCASOL* > 0 i sense data d'ingrés | contractes vigents |
| Carta pendent | Una revisió del lloguer sense data d'enviament i amb un increment diferent de 0 € | tots (també els tancats) |
| Falten documents | Una data (model 2, notificació o sol·licitud de devolució) sense el document del seu tipus; o la data de l'ingrés, sense data de notificació, sense el rebut | tots |
| Devolució pendent | Contracte tancat amb model 2, notificació o sol·licitud i **sense data d'abonament** | contractes tancats |

Es calculen a `utils/avisosContracte.ts` (les mateixes funcions per a les llistes, la pantalla Contractes, la barra de l'edició i l'etiqueta d'Immobles; el criteri "a punt o caducat" de la revisió és una sola funció, `estatRevisio(c, config)`, que fan servir `avisos()` i la pantalla de Revisions) i es comparen sempre
només els dies, en hora local. Risc assumit: un contracte antic amb la fiança ja retornada però no anotada avisa fins que s'hi posa l'abonament. Els indicadors de
documents (`te_doc_model2`, `te_doc_notificacio`, `te_doc_model3`, `te_doc_rebut`) els calcula el Main amb un `EXISTS` sobre `documents_contracte`, i `carta_pendent`
amb un `EXISTS` sobre `revisions_lloguer`.

### Llistes

- **Llista d'un immoble** (`/immobles/:id/contractes`, s'hi entra des d'Immobles): l'últim primer (`data_inici` descendent), amb els dos inquilins (`JOIN` al Main), estat
  *Vigent* / *Tancat*, dates, lloguer actual, avisos apilats i un menú d'accions. Títol i, a sota, *Afegir* (esquerra) i *Tornar* (dreta), amb icona. Icona d'editar a la primera columna.
- **Menú d'accions** (també a la pantalla Contractes): **Documents, Editar i Eliminar**, igual per a vigents i tancats. Tancar un contracte, la devolució de la fiança i la revisió del
  lloguer es fan des del formulari. Eliminar demana confirmació i avisa que s'esborren la fiança i els documents adjunts (fitxers inclosos).
- **Contractes** (abans "Últims contractes"; ruta `/ultims-contractes`, que no ha canviat; entrada **"Contractes"** al menú lateral): **tots els contractes**, una fila per contracte i amb l'adreça repetida si un immoble en té dos. Ordre: per immoble (l'ordre de la consulta d'immobles del Main: localitat, via, número, pis i porta, **en ordre binari** d'SQLite, sense `localeCompare`; la pantalla no el torna a ordenar) i, dins de cada immoble, `data_inici` descendent (el més recent primer; en empat, `id` descendent). Tots els filtres són a una caixa de filtres (`FiltresUltimsContractes`), amb un selector de quatre opcions:
  - **Més recents + vigents** (**per defecte** el primer cop que s'entra): el que feia la pantalla "Últims contractes". És la **unió** de dos conjunts: els contractes **en curs** i **el més recent** de cada immoble, encara que estigui tancat. Així: un vigent amb un d'antic, només el vigent; un tancat a futur amb un de posterior, els dos; tots acabats, només l'últim.
  - **Només els més recents**: un sol contracte per immoble, el primer de la llista (`data_inici` més alta; en empat, l'`id` més alt). Pot ser un contracte **futur**.
  - **Només els vigents**: els contractes en curs.
  - **Tots**.
  - **Criteris** (`utils/filtresUltimsContractes.ts`, `filesDeLaVista`):
    - **En curs** (variable `enCurs`): `data_fi` buida **o** `data_fi >= avui`. Només mira `data_fi`: no mira `data_inici` (un contracte que encara no ha començat també hi entra) ni `d_fi_prevista`. La comparació és de text ISO, amb "avui" en hora local (`dayjs().format('YYYY-MM-DD')`).
    - **El més recent**: el primer de cada immoble, segons l'ordre que dona el Main (`ORDER BY data_inici DESC, id DESC`).
  - **Immobles sense contracte**: surten (una fila amb "Immoble sense contractes informats", la icona *+* per afegir-ne un i les accions sense contracte) a **Més recents + vigents**, **Només els més recents** i **Tots**; **no** surten a **Només els vigents**. Els filtres de la caixa també hi actuen: l'estat té l'opció "Sense contracte"; amb text al filtre d'inquilins, o amb algun dels interruptors activat, aquestes files no passen mai.
  - **Diferència amb el filtre Estat de la caixa** (`estatsDeLaFila`): allà *Vigent* vol dir només `data_fi` buida, i qualsevol contracte amb data de fi és *Tancat*, encara que sigui futura; *Futur* vol dir `data_inici > avui`. Per tant, un contracte tancat a futur surt a "Només els vigents", però el filtre d'estat el classifica com a *Tancat*.
  - Només dos estats visibles (un tancat a futur surt com a *Tancat*, amb la data de fi a la columna). L'adreça porta a la llista de contractes de l'immoble.
  - La pantalla llegeix les dades amb `window.api.contractes.tots()` (immobles amb **tots** els seus contractes, el més recent primer: `data_inici` descendent i `id` descendent) i filtra al Renderer; canviar d'opció no torna a llegir la BD. **`contractes.ultims()` no s'ha canviat**: continuen fent-lo servir la llista d'Immobles i l'edició d'immoble.
  - El filtre triat es **recorda mentre l'app és oberta** (memòria de mòdul, `utils/filtresUltimsContractes.ts`); es perd en tancar l'app. L'exportació exporta el que es veu.

### Revisions de lloguer

- **Taula `revisions_lloguer`** (migració 006): una fila per revisió. `id_contracte` (`ON DELETE CASCADE`), `data_efecte`, `lloguer_anterior` i `data_revisio_anterior`
  (els valors que tenia el contracte abans: es desen perquè, en eliminar la revisió, es pugui restaurar exactament el que hi havia), `percentatge` (**el que ha introduït
  l'usuari**; pot ser `NULL`), `increment_aplicat` (pot ser diferent del calculat a partir del %; pot ser negatiu: una baixada), `lloguer_nou`, `data_enviament` (**buida =
  carta pendent**) i `comentari`. `CHECK`s: dates estrictes (`IS`), `lloguer_anterior >= 0`, `lloguer_nou >= 0` i `round(lloguer_nou - lloguer_anterior - increment_aplicat, 2) = 0`.
- **Regles** (al Main, `revisions.ts`, cada operació en una transacció):
  - **Crear**: captura `lloguer_actual` i `data_ultima_revisio` del contracte, calcula el lloguer nou en cèntims i actualitza el contracte (`lloguer_actual` i
    `data_ultima_revisio` = dia d'efecte). **No es pot crear** si l'última revisió és una carta pendent, ni en un contracte tancat; el dia d'efecte no pot ser anterior a l'última revisió.
  - **Carta pendent**: sense `data_enviament` i amb increment diferent de 0. Un **lloguer congelat** (0 €) es pot registrar, però no és pendent: no surt a la vista de pendents,
    ni al filtre, ni a l'avís, i no impedeix crear la revisió següent.
  - **Només l'última revisió d'un contracte** es pot modificar o eliminar; les anteriors són historial. **Modificar**: el contracte en segueix l'import i el dia d'efecte; es pot
    modificar encara que ja s'hagi enviat. `data_enviament` és **un camp més**: desar no la toca (l'usuari l'omple o la buida quan li interessa). **Eliminar**: restaura
    `lloguer_actual` i `data_ultima_revisio` del contracte amb els valors `anterior` desats.
  - El % desat és l'introduït; el **% efectiu** (increment / lloguer anterior) el calcula la vista.
- **Pantalla del contracte** (`/immobles/:id/contractes/:idContracte/revisions`, editable; s'hi arriba amb el botó *Revisions de lloguer* del formulari): títol, subtítol, lloguer actual
  i data de la revisió. *Tornar* i el menú *Anar a* són **a la dreta, al nivell del títol** (com a totes les pantalles). Sota, una fila d'accions: *Desar*, *Nova revisió* i *Eliminar* (aquests dos només quan es mostra una revisió desada) i *Exportar última revisió*; res a sota. **Ctrl+S** desa, **Intro no desa**, **Escape** = Tornar,
  amb la protecció de canvis sense desar. Formulari: *Lloguer anterior* (desactivat), **% aplicat**, *Increment calculat* (desactivat), **Increment aplicat** (editable: en canviar el %, es
  posa igual al calculat, i després es pot modificar a mà), *Lloguer nou* (desactivat), *Dia d'efecte* (per defecte, l'aniversari de l'última revisió), *Data d'enviament* i *Comentari*.
  S'obre amb l'última revisió si és pendent; si no, amb una de nova. **Amb el contracte tancat és de consulta**: no es creen revisions noves, però l'última es pot modificar o eliminar.
  Sota, l'**historial** (l'última primer, amb alçada màxima, scroll i capçalera fixa; el llapis només a l'última).
  - **Exportar última revisió** (`RevisionsContracte.tsx`): menú desplegable (mateix estil que el *Exportar* de la llista global) que **sempre exporta una sola fila: l'última revisió registrada del contracte** (`data_efecte` més alta; en empat, l'`id_revisio` més alt). Dues opcions: *Desar les dades en un fitxer…* (modal de format i diàleg del sistema, mode usuari) i *Actualitzar les dades de les cartes* (directa, mode cartes; **substitueix el contingut de `revisions.<ext>`**, que pot tenir un lot anterior, per aquesta carta sola). Les dades es llegeixen en triar l'opció, amb `window.api.revisions.llistat(false)` filtrat per contracte al Renderer (mateixes columnes que la llista global; no hi ha cap canal nou al Main). **Desactivat** (amb tooltip) si el contracte no té cap revisió registrada; una revisió nova sense desar no compta com a registrada. Funciona també amb el contracte tancat.
  - **Canvis sense desar** en triar qualsevol de les dues opcions: mateix diàleg que *Tornar* (`CanvisSenseDesar`, criteri `form.isDirty()`; una revisió nova sense tocar no compta). *Desar i continuar* desa, recarrega i exporta la revisió ja desada (si desar falla, no s'exporta res); *Descartar* fa `form.reset()` i exporta l'última revisió registrada; *Cancel·lar* no fa res. L'estat del modal d'exportació i les dues funcions d'exportació viuen al pare (`RevisionsContracte`), perquè en desar el formulari es torna a muntar i el modal es perdria. Si cancel·les el diàleg del sistema, surt la notificació taronja d'exportació cancel·lada (com a la llista global). Després de *Desar i continuar* surten dues notificacions seguides.
- **Pantalla global** (`/revisions`, entrada pròpia al menú lateral, **només de consulta**; fitxer `Revisions.tsx`). Representa el circuit de la feina **Per fer → Cartes pendents → Enviades**, més "Totes". Tot és a una **caixa de filtres** (`FiltresRevisions`: `Fieldset` amb la llegenda `t('comu.filtres')` i, a continuació, el recompte "Mostrant N de M"):
  - **Selector d'estat** (substitueix l'antic interruptor "Només pendents"), **per defecte "Per fer"**:
    - **Per fer**: per a cada immoble, el contracte més recent (`data_inici` descendent, en empat `id` descendent) **si és vigent** i compleix el criteri de l'avís de revisió (`estatRevisio(c, config) !== null`: a `config.diesAvisRevisioLloguer` dies o menys de l'aniversari de `data_ultima_revisio`, o ja passat). Mostra la **data prevista** de la propera revisió (l'aniversari) amb l'etiqueta **Passada / Pròxima** (claus `contractes.avisos.estatCaducitat.revisio.*`) i l'**última revisió registrada** (dia d'efecte, %, increment aplicat, lloguer nou). Un contracte **mai revisat** també hi surt: l'última revisió és "—" i la referència és la data d'inici. Ordre: data prevista ascendent (primer les passades), i en empat, cognoms i nom (`localeCompare('ca')`). La icona de la primera columna porta a la pantalla de revisions del contracte. **No escriu a la BD**: en registrar una revisió, `data_ultima_revisio` es mou un any i el contracte surt sol de la llista.
    - **Cartes pendents**: sense `data_enviament` i amb increment diferent de 0 (el que feia l'interruptor activat).
    - **Enviades**: revisions amb `data_enviament`, ordenades per **data d'enviament descendent**; la capçalera de la columna de la carta passa a "Data d'enviament".
    - **Totes**: totes les revisions registrades (enviades, pendents i les de 0 €).
  - **Filtre de text per inquilí** (a totes les opcions): cerca als dos inquilins, nom i cognoms, sense distingir majúscules ni accents (`conteTotesLesParaules`, `utils/text.ts`).
  - **Rang de dates** (a totes les opcions): dos `CampData`, "Des de" i "Fins a", tots dos **inclosos** i opcionals (buits per defecte). Filtra **sempre per la data d'efecte** (a "Per fer", per la data prevista). Accessos directes **Aquest mes** i **Mes vinent**, i un botó per netejar el rang. Un rang invers (Des de > Fins a) mostra l'error al camp "Fins a" i **no s'aplica**.
  - **Recompte**: files visibles / files de l'opció abans del text i del rang.
  - **Estat recordat** mentre l'app és oberta (opció, rang i text; memòria de mòdul a `utils/filtresRevisions.ts`); canviar d'opció fa scroll a dalt.
  - **Dades i filtratge**: la pantalla llegeix una sola vegada `window.api.revisions.llistat(false)` (totes les revisions, ja ordenades pel Main: efecte descendent i, després, cognoms i nom del primer inquilí amb `localeCompare('ca')`, perquè SQLite ordena en binari) i `window.api.contractes.tots()`, i filtra tot al **Renderer**. El Main, l'IPC, el preload i les vistes **no s'han tocat**.
  - **Exportació**: un botó *Exportar* amb menú (vegeu "Exportació i cartes"); exporta les files visibles a Cartes pendents, Enviades i Totes. Surt sempre (fora de "Per fer" i mentre carrega) i, sense cap fila visible, les dues opcions són desactivades. A "Per fer" no hi ha botó (són contractes, no revisions).
  - **Teclat**: aquesta pantalla no té gestor de Ctrl+S ni d'Escape (és de consulta); Escape dins del calendari només el tanca.
  - **Recordatoris de revisió**: l'app **no desa** si un recordatori s'ha enviat. Es preparen per lots amb els filtres (p. ex. "Per fer" + "Mes vinent", o "Enviades" + "Des de" = avui); el manual d'ajuda ho explica (vegeu "Manuals d'ajuda").
- **Vistes per a les cartes** (LibreOffice): `v_revisions_lloguer` porta totes les revisions amb les dades dels dos inquilins (el segon, en blanc si no n'hi ha), les bàsiques de l'immoble
  i les del contracte. Cada dada va **en dues versions**: la crua (per ordenar o calcular) i una de text (`..._text`: dates `DD/MM/AAAA`, imports amb punt de milers i coma, sense el símbol
  `€`). Hi ha `inquilins_noms` ("Anna Puig i Joan Mas") i el % introduït i l'efectiu. `v_cartes_pendents` és la mateixa filtrada: **sense data d'enviament i sense increments de 0 €**.
  El seu `ORDER BY` és binari: el LibreOffice ordena pel seu compte. La connexió directa a la vista per **ODBC queda aparcada** (filtrar des de l'app és complicat): les cartes es fan
  **amb un fitxer exportat** (vegeu "Exportació i cartes"). Les vistes es mantenen: els seus noms de columna són la referència dels noms fixos de l'exportació.
- **Avís "Carta pendent"**: etiqueta a les llistes i a la pantalla Contractes, línia a la barra d'avisos de l'edició del contracte, i compta per a "Contractes amb avisos" d'Immobles.
  Surt també als contractes tancats.

## Exportació i cartes

**Estat**: **fases 1 i 2 fetes per a Revisions** (base de l'exportació, fitxer fix, menú *Exportar*, format a Configuració, `FITXER_BLOQUEJAT`), a la llista global i a la pantalla d'un contracte. **Fase 3 feta per a Contractes** (llista, mode cartes amb dues files per contracte, i menú *Exportar contracte* a la fitxa; publicada a la 1.0.18). Guia d'usuari (configuració del LibreOffice i combinació de
correspondència): `src/renderer/src/ajudes/ca/` (còpia al projecte: `claude/Guia ODBC i combinació de correspondència.md`).

### Situació actual

A la llista global de Revisions i a la pantalla d'un contracte, *Exportar* és un menú amb dues opcions (vegeu "Interfície"). L'opció *Desar les dades en un fitxer…* obre un modal per triar el format (`.ods`, `.xlsx` o `.csv`) i després el diàleg del sistema per triar ruta i nom; exporta les dades dels registres visibles amb títols de columna **traduïts** (`DadesExportacioRevisions`, que rep `RevisioLlistat[]` i `t` i retorna `ColumnaIFilesExport`). **A la llista de Contractes** i a la fitxa del contracte hi ha el mateix menú (vegeu "Contractes", més avall).

Error corregit a l'exportació d'Immobles i Contractes (`exportImmoblesIContractes.ts`): l'estat de caducitat de la **revisió** es traduïa amb la clau de la **fi** de contracte (`...estatCaducitat.fi...`); ara fa servir `...estatCaducitat.revisio...`.

### Com es fan les cartes (flux fet per a Revisions)

1. L'usuari filtra la llista (o és a l'edició d'un registre) i tria **Exportar → Actualitzar les dades de les cartes**.
2. El Main escriu el fitxer a una **ruta i un nom fixos** (`~/Lloguers/cartes/revisions.<ext>`), sobreescrivint l'anterior, amb **columnes de nom fix**.
3. L'usuari obre la plantilla (`.ott`) al Writer. La plantilla apunta a una font de dades registrada (`Lloguers_revisions`, un `.odb` a `cartes/`) que llegeix aquest fitxer;
   el Writer el torna a llegir **cada cop que s'obre la plantilla** (provat).

L'app **no** crea ni registra els `.odb` (el registre és al perfil del LibreOffice): ho fa l'usuari un cop per màquina, amb **el mateix nom registrat** a totes (pas descrit a la guia).
Les plantilles guarden el **nom registrat**, no la ruta del fitxer.

### Implementació (fases 1 i 2)

- `src/shared/formatExportacio.ts` (pur, sense `Intl` ni `\d`; el fan servir Main i Renderer): `textData` (`DD/MM/AAAA`; `''` si és nul o no té forma ISO), `textMoneda` (treballa en cèntims; punt de milers **també a partir del milió**; no posa el `-` si el resultat és 0), `textDecimal` i `netejarNomFitxer`. Difereix de la vista en dos detalls acceptats: `-0,001` dona `0,00` (la vista, `-0,00`) i el segon punt de milers.
- `src/renderer/src/utils/exportacio.ts`: `TipusColumna` (surt de `TipusColumnaExportacio` sense `boolean`), `DefColumna<T>`, `construirExportacio` i `comprovarNoms` (`console.assert` només en desenvolupament). Les claus d'i18n dels títols són validades pel `typecheck`.
- `src/renderer/src/utils/exportCartesRevisio.ts`: `COLUMNES_REVISIONS` (les 30 columnes de l'usuari i, al mode cartes, 41 amb els `_text`, `inquili_nom_complet`, `inquili2_nom_complet` i `nom_fitxer`), `DadesExportacioRevisions` (mode usuari, idèntic a l'anterior: verificat en català i en castellà) i `DadesCartesRevisions` (mode cartes). `inquilins_noms` té dues definicions (usuari amb la conjunció traduïda; cartes amb el valor de la vista, `' / '`). Els títols `Id.Rev.`, `Id.Contr.` i `Id. <immoble>` continuen literals al codi (pendent d'i18n). Els 30 noms fixos i tots els `_text` generats existeixen com a columnes de `v_revisions_lloguer` (comprovat sobre una BD en memòria amb les migracions 001–008).
- `src/main/fullCalcul.ts` (sense Electron): `contingutCsv` (BOM, `;` i escapat) i `bufferFullCalcul` (ODS/XLSX amb les conversions de dates i formats de cel·la), compartits per l'exportació d'usuari (full `Dades`) i per les cartes. `src/main/cartes.ts` (sense Electron): `escriureFitxerCartes(carpeta, tipus, format, dades)` valida les dades, crea la carpeta, comprova el bloqueig, escriu un temporal ocult i el canvia de nom (si falla, l'esborra) i retorna `{ files }`. `src/main/ipc/cartes.ts`: handler `cartes:actualitzar`, que rep només el `tipus` (llista blanca `TIPUS_CARTES = ['revisions']`, a `tipus.ts`) i les dades; la carpeta és `~/Lloguers/cartes` i el format, el de la configuració.
- `nomSegur` (`src/main/fitxers.ts`) crida `netejarNomFitxer`: la regla de neteja ja no està duplicada (`path` només s'hi fa servir per separar nom i extensió).
- **Verificat** amb un script fora del repositori (64 comprovacions): els tres formats escrits i rellegits, cap temporal, bloqueig simulat i carpeta sense permís (el fitxer anterior queda intacte), entrades invàlides, `nomSegur` antic contra nou, i la configuració.

### Definició única de columnes

Un sol array per entitat, genèric, que serveix per als dos modes:

```ts
type TipusColumna = 'numero' | 'decimal' | 'moneda' | 'data' | 'text'

interface DefColumna<T> {
  titol?: string | ((t: TFunction) => string) // clau i18n, o funció per als títols compostos; sense titol → no surt al mode usuari
  nom?: string                                // nom fix; sense nom → no surt al mode cartes
  nomText?: string                            // només si el _text no es diu <nom>_text (increment_aplicat → increment_text)
  tipus: TipusColumna
  valor: keyof T | ((fila: T) => ValorCela)  // camp (comprovat per TypeScript) o càlcul (p. ex. inquilins_noms)
}

function construirExportacio<T>(defs: DefColumna<T>[], dades: T[], mode: 'usuari' | 'cartes', t: TFunction): ColumnaIFilesExport
```

- L'array és una constant del mòdul (`COLUMNES_REVISIONS`; després `COLUMNES_CONTRACTES`): guarda **claus** d'i18n, no textos traduïts. `DadesExportacioRevisions` queda com
  una crida a `construirExportacio`.
- **Mode usuari**: les columnes amb `titol`, traduïdes, **sense** columnes `_text`. Format i ruta: modal + diàleg del sistema (com ara).
- **Mode cartes**: les columnes amb `nom`. Cada columna de tipus `data`, `moneda` o `decimal` genera, **just després**, `<nom>_text` amb el valor formatat. `numero` (els `id`) i
  `text` no en generen. Els `_text` **no es defineixen** a l'array: els genera la regla.
- **Format dels `_text`**: fix, **independent de l'idioma de l'app** i idèntic al de les vistes (dates `DD/MM/AAAA`, imports `1.234,56` sense `€`, percentatges amb coma). Valor
  nul → `''`.
- **Noms fixos = noms de columna de `v_revisions_lloguer`** (sense els `_text`, que surten de la regla). Així una plantilla pot canviar entre fitxer i vista (Intercanvia la base de
  dades) sense refer els camps. Les columnes que no són a la vista (NIF, telèfon...) segueixen la mateixa convenció.
- **Comprovació en desenvolupament** (`console.assert`): noms `^[a-z][a-z0-9_]*$`, sense repetits, i cap `<nom>_text` igual a un altre nom (el Base reanomenaria la
  columna i la plantilla la perdria).

### Fitxer de les cartes

- **Ruta**: la decideix el **Main** (el Renderer no envia rutes): `~/Lloguers/cartes/<tipus>.<ext>`, amb `<tipus>` = `revisions` (després `contractes`). El Renderer envia les
  dades i el tipus. El Main crea la carpeta si no hi és i sobreescriu el fitxer.
- **Nom del full**: fix, igual que el tipus (`revisions`). El Base el mostra com a nom de taula: si canvia, la plantilla perd l'enllaç.
- **Format**: el de la **Configuració** (`config.json`, camp `formatCartes`, per defecte `ods`; opcions `FORMATS_EXPORTACIO` = `ods`, `xlsx`, `csv`). A Configuració, un `Fieldset` *Cartes* amb el selector i un avís: si es canvia, cal tornar a crear les
  fonts de dades del LibreOffice (l'`.odb` apunta al fitxer de l'altre format). El `.csv` es registra al Base com a connexió **Text** (apartat propi a la guia, pendent).
- **Fitxer bloquejat** (fet): `CodiError` `FITXER_BLOQUEJAT` (text a `errors.FITXER_BLOQUEJAT`). Es dona si existeix el fitxer `.~lock.<tipus>.<ext>#` a la carpeta, o si `writeFile` o `rename` fallen amb `EBUSY`, `EPERM` o `EACCES` (la conversió és **només dins de `cartes.ts`**: `traduirError` no mapeja `EACCES` de manera global, perquè un error de permisos en adjuntar un document no digui "obert en una altra aplicació"). **Risc**: a Linux el Calc no bloqueja el fitxer de debò; l'únic indici és el `.~lock`, i si el Calc es tanca malament pot quedar orfe: l'actualització fallarà fins que s'esborri a mà (explicat al manual). Un `.~lock` de l'`.ods` no impedeix escriure l'`.xlsx`.

### Interfície

- Un sol botó **Exportar** amb un **menú desplegable** (no dos botons: és la mateixa família d'accions, ocupa el mateix espai i admet opcions futures com "Obrir la carta…" quan
  hi hagi gestió de plantilles). Cada opció porta una línia d'ajuda en gris:
  1. **Desar les dades en un fitxer…** — *Tries el format i on desar-lo.* (Modal de format + diàleg del sistema; els punts suspensius indiquen que s'obre un diàleg.)
  2. **Actualitzar les dades de les cartes** — *Substitueix les dades de l'exportació anterior.* (Directa, sense diàleg.) La línia d'ajuda **no** esmenta el Writer.
- On: **fet** a la llista global de **Revisions** (files visibles) i a la pantalla de revisions d'un contracte (*Exportar última revisió*, una sola fila). **Contractes**: vegeu més avall. A la llista global de Revisions, el botó surt sempre (fora de "Per fer") i, sense files visibles, les dues opcions són desactivades.
- Opció 2: desactivada si no hi ha cap fila visible. En acabar, notificació amb el recompte: *"Dades de 12 cartes actualitzades."* (o *"... d'1 carta ..."*).
- **No** hi ha botó propi per obrir el Writer ni gestió de plantilles (de moment, confús); l'usuari obre la plantilla pel seu compte.

### Comparació amb `v_revisions_lloguer` (fet)

- Els 30 camps de l'exportació actual **ja es diuen igual** que a la vista (`id_revisio`, `data_efecte`, `inquili_nom`, `immoble_via`, `inquilins_noms`...): el `nom` fix de cada
  columna és el mateix camp de `RevisioLlistat`.
- **Única excepció de `_text`**: a la vista, el text de `increment_aplicat` es diu **`increment_text`** (no `increment_aplicat_text`). `DefColumna` porta un camp opcional
  **`nomText?: string`** per sobreescriure el nom generat; només el fa servir aquesta columna.
- Columnes `_text` (les mateixes que la vista): `data_efecte`, `lloguer_anterior`, `increment_aplicat` (→ `increment_text`), `lloguer_nou`, `percentatge`, `percentatge_efectiu`,
  `data_enviament`, `contracte_data_inici`. Els `id` i els camps de text no en porten.
- **Al mode cartes s'afegeixen** (sense `titol`): `inquili_nom_complet` i `inquili2_nom_complet` (nom i cognoms; el del segon, buit si no n'hi ha), útils per a l'encapçalament de la
  carta. No s'exporten `inquili_id`, `inquili2_id`, ni els indicadors de WhatsApp i Bizum.
- **Regles de format** (les de la vista, reproduïdes en una funció pròpia, **no** amb `Intl`: `ca-ES` i `es-ES` no posen el punt de milers en números de quatre xifres, `1234,56`):
  - `data`: `DD/MM/AAAA`.
  - `moneda`: signe `-` si és negatiu, punt de milers, coma i **2 decimals**, sense `€` (`1.234,56`, `-12,50`). Diferència acceptada: la vista no posa el segon punt a partir del
    milió (`1234.567,89`); la funció sí.
  - `decimal` (percentatges): **2 decimals** amb coma, **sense** punt de milers (`2,35`, `-1,50`).
  - Nul → `''`.
- **Error a la vista**: `immoble_adreca` concatena amb `||`, i en SQLite qualsevol part `NULL` (`num_via`, `pis`) fa `NULL` tota l'adreça. `RevisioLlistat` la llegeix de la vista,
  així que surt buida a la pantalla de revisions i a l'exportació. **Solució** (decidida, esborrany fet): migració `008_vistes_adreca_inquilins` (aplicada, vegeu la taula de migracions) que fa `DROP VIEW` + `CREATE VIEW` de `v_revisions_lloguer` i
  `v_cartes_pendents` (les vistes no tenen dades: és segur) amb cada part opcional dins d'un `CASE`/`coalesce`, com ja es fa amb `porta`, i el mateix format que `utils/adreca`.
  No s'edita la `006`. La mateixa migració canvia `inquilins_noms` perquè uneixi els dos noms amb `' / '` (en lloc de `' i '`).
- **`inquilins_noms`**: la vista uneix els noms amb `' i '` fix; l'exportació d'usuari fa servir `nomsInquilins1i2`, amb la conjunció **traduïda**. Es resol amb dues definicions a
  l'array (sense camps nous a `DefColumna`), mentre la conjunció de l'app sigui traduïda: una amb només `titol` i el càlcul traduït (mode usuari) i una altra amb només `nom: 'inquilins_noms'` i el valor de la vista (mode cartes,
  `' / '` fix des de la `008`). Proposat: que `nomsInquilins1i2` també faci servir `' / '`; llavors n'hi ha prou amb una sola definició. (Defecte conegut de `nomsInquilins1i2`: només afegeix el segon inquilí si `inquili2_nom !== null`; l'usuari ha decidit no tractar-lo.)
- **`nom_fitxer`** (nou, només mode cartes, tipus `text`): nom per als documents que genera la combinació (el Writer el pot fer servir com a nom de fitxer de cada carta).
  Format: `revisions_<nom i cognoms del primer inquilí>_<data_efecte AAAA-MM-DD>`, p. ex. `revisions_Anna Puig Soler_2026-12-01`. El prefix és fix (no es tradueix). Es neteja
  amb la mateixa regla que `nomSegur` (cal moure-la a `src/shared/` perquè el Renderer la pugui fer servir). Sense nom ni cognoms: `revisions_<id_revisio>_<data>`. Fàcil de
  canviar si cal: el separador és la constant `SEPARADOR_NOM_FITXER = '_'`.

### Contractes (cartes i exportació)

**Fitxers**: `src/renderer/src/utils/exportImmoblesIContractes.ts` (`COLUMNES_CONTRACTES: DefColumna<FilaExportContracte>[]`, `DadesExportacioContractes` per al mode usuari, `DadesCartesContractes(contractes, immobles, propietaris, t, idioma)` (retorna també `ambSignantPerDefecte`) per al mode cartes), `utils/avisosContracte.ts` (`faltaSignant`), `pantalles/UltimsContractes.tsx` (menú de la llista) i `pantalles/FitxaContracte.tsx` (menú de la fitxa). Els noms de les columnes són els que va posar l'usuari (commit `7f0b1c8`): prefixos `im_`, `inq1_`/`inq2_`, `ct_`, `sig_`, `prop<n>_`.

**Mode cartes: 68 columnes** (58 amb `nom` + 10 `_text` generats; verificat executant el codi). `DefColumna.valor` és `(fila, t) => …`. Ordre:
- `destinatari` (1a columna; valor traduït: `arrendador` / `arrendatari`, en castellà `arrendatario`; **el nom de la columna no es tradueix**), `nom_fitxer`, `immoble_adreca`.
- Immoble: `im_codi_postal`, `im_localitat`, `im_provincia`, `im_ref_catastral`, `im_superficie_m2`*, `im_superficie_util`*, `im_superficie_pati`*, `im_cert_en_class`, `im_cert_en_data`*, `im_ced_hab_reg`, `im_ced_hab_data`*.
- Inquilins: `inq1_tractament`, `inq1_nom_complet`, `inq1_nif`, `inq1_telefon`, `inq2_tractament`, `inq2_nom_complet` (buit sense segon inquilí), `inq2_nif`, `inq2_telefon`, `inquilins_noms` (conjunció traduïda) i `arrendataris_text` (`textArrendataris(…, idioma)`, vegeu "Fet (pas 3b)").
- Contracte: `ct_data_inici`*, `ct_data_fi`*, `ct_lloguer_ini`*, `ct_fianca_import`*, `ct_fianca_adicional`*.
- Signant (tipus text): `signant_tipus` («Propietari» / «Representant», traduït), `sig_nom_complet`, `sig_nif`, `sig_tractament` (traduït), `sig_domicili`, `sig_municipi` (6 columnes). Els valors venen de les subconsultes `signant_*` de `COLUMNES_LLISTAT` (`contractes.ts`): dades del propietari si signa un propietari, si no, les del representant.
- Després: `representacio_text`, `iban_arrendador` (`formatIban`), `nombre_propietaris` (total, encara que no en surtin tots; es calcula amb el mapa de propietaris del Renderer).
- Propietaris: `prop1_…` a `prop4_…` (`MAX_PROPIETARIS = 4`, el de més percentatge primer; si n'hi ha més, la resta no surten), cadascun amb `prop<n>_tractament` (traduït), `prop<n>_nom_complet`, `prop<n>_nif`, `prop<n>_domicili`, `prop<n>_municipi`; les que sobren, buides.
- (* = genera `<nom>_text`: `data`, `moneda` i `decimal`; cap columna de Contractes fa servir `nomText`.)

**Només mode usuari** (`nom` comentat a `COLUMNES_CONTRACTES`; l'usuari ho va decidir i el codi no diu per què): `immoble_id`, `immoble_via`, `immoble_num_via`, `immoble_pis`, `immoble_porta` (al mode cartes hi ha `immoble_adreca`); `immoble_superficie_llocs_comuns`, `immoble_percentatge_finca`, `immoble_cert_en_reg`, `immoble_cert_en_caduc`, `immoble_ced_hab_caduc`, `immoble_val_cadastral_*`, `immoble_any_construccio`, `immoble_data_compra`, `immoble_valor_compra`; `inquili_nom`, `inquili_cognoms`, `inquili2_nom`, `inquili2_cognoms` (al mode cartes, `inq*_nom_complet`); `id_contracte`, `id_inquili`, `id_inquili_2`, `ct_motiu_fi`, `d_fi_prevista`, `lloguer_actual`, `data_ultima_revisio`, tota la fiança i devolució (`fianca_*`, `devolucio_*`), `comentaris`, `caducitat_fi`, `caducitat_revisio`. `id_inmoble` no ha tingut mai `nom`. **`im_superficie_util` està definida dues vegades** (una per a cada mode: la de cartes sense `titol`, la d'usuari sense `nom`); és coherent.

**`nom_fitxer`** (`nomFitxer`): `contractes_<id_contracte>_<nom i cognoms del primer inquilí>_<data_inici AAAA-MM-DD>_<destinatari traduït>`, p. ex. `contractes_9_EDGAR FUENTES_2024-01-01_arrendatari`. És **únic per fila** (id + destinatari), de manera que el Writer no sobreescriu documents. Cada part passa per `netejarNomFitxer`; màxim `LLARGADA_NOM_FITXER = 120` i **només es talla el nom de l'inquilí** (l'id, la data i el destinatari no es tallen mai). Sense nom ni cognoms, la part s'omet. Separador `SEPARADOR_NOM_FITXER = '_'`. *(El `nom_fitxer` de Revisions, en canvi, pot repetir-se per al mateix inquilí i dia en contractes diferents; vegeu Pendents.)*

**Dues files per contracte**: `arrendador` primer i `arrendatari` després (`DESTINATARIS`). Els immobles sense contracte no generen files. Les dues files són idèntiques tret de `destinatari` i `nom_fitxer`.

**Signant absent** (`faltaSignant`, `avisosContracte.ts`; abans «salt per signant», ara només serveix per a l'etiqueta, el diàleg de la fitxa i el recompte de la notificació): cert si `nombre_propietaris > 1` (comptat pel Main amb `COUNT(*)` a `immoble_propietaris`, **també en contractes tancats**: la regla no mira `data_fi`) i el contracte no té ni `signant_propietari` ni `signant_representant`.
- **Llista Contractes** (`UltimsContractes.tsx`): notificació verda amb `contractesActualitzats` si s'ha exportat algun contracte, i la notificació groga de «contractes exportats amb el primer propietari com a signant» (vegeu «Fet (refinament de l'exportació per a cartes)», a Signants del contracte). Ja no se salta cap contracte.
- **Etiqueta «Falta signant»**: `Badge` taronja (`contractes.avisos.faltaSignant`) a `components/AvisosContracte.tsx`, que fan servir la llista Contractes i la llista de contractes de cada immoble. La regla també compta a `teAvisos` (filtre «amb avisos» d'Immobles i `FitxaImmoble`). **La barra taronja de la fitxa del contracte no la mostra** (no és a les línies de `FitxaContracte`).

**Menú «Exportar contracte» a la fitxa** (`FitxaContracte.tsx`, a la dreta d'*Eliminar*; el **cop 2b**):
- Desactivat en un contracte nou sense desar. Dues opcions: *Desar les dades en un fitxer…* (una sola fila) i *Actualitzar les dades de les cartes* (les **dues files** d'aquest contracte, que **substitueixen** tot el `contractes.<ext>`).
- Si `faltaSignant`, abans d'exportar surt un diàleg de confirmació amb el nom del primer propietari (*Continuar* / *Cancel·lar*); si es continua, s'exporta amb ell com a signant.
- **Canvis sense desar**: diàleg *Desar i continuar* / *Descartar* / *Cancel·lar*. L'estat i les funcions d'exportació són al pare `FitxaContracte`; el formulari exposa `anarAmbGuarda(accio, quedarSe = false)` (`FormulariContracte.tsx`), que comparteixen *Tornar*, *Anar a*, *Documents*, *Afegir* i l'exportació. `quedarSe` és cert quan, després de desar, es continua a la mateixa pantalla.
- Claus noves: `contractes.exportar`, `contractes.exportarSenseDesar`, `contractes.avisSignantExportacio`, `comu.continuar`; `exportacio.destinataris.arrendador|arrendatari`, `exportacio.contractesActualitzats_one|_other`, `exportacio.contractesSignantPerDefecte_one|_other` (substitueixen `contractesSaltats_*`; abans ja havien desaparegut `contracteSaltat` i `contractesSaltatsMes`), `contractes.avisos.faltaSignant`, `contractes.exportacio.propietari` («Propietari {{n}}», per als títols del mode usuari).
- **Verificat** amb un script fora del repositori (172 comprovacions, sobre el codi real: 7 casos de signant, 0 a 4 propietaris, contracte tancat sense signant), `typecheck` i `lint` nets.

### Pendent

- **Plantilles del Writer**: no consta que el canvi de noms de columna (`immoble_*` → `im_*`, `signant_*` → `sig_*`, `propietari*` → `prop*`, `inquili*` → `inq*`) s'hagi aplicat a totes les plantilles; les plantilles de Contractes han de fer servir els noms de dalt.
- Dates a l'ODS: comprovades a mà amb el Calc (també en obrir un `.csv`): surten bé. El format `dd/mmmm/yyyy` que veu `xlsx` en rellegir-lo no afecta com es mostren.

## Convencions de l'app

- **Main i Renderer**: tota la lògica de BD i fitxers és al **Main**; React només crida per IPC (`window.api.*`), amb els tipus a `src/preload/index.d.ts`. Cada bloc nou de l'API
  s'afegeix als **dos** fitxers del preload (`index.ts` i `index.d.ts`) i **dins de `api`**, no dins d'un altre bloc (si s'oblida, el `typecheck` falla només a l'`.d.ts`: la consola de
  les DevTools no comprova tipus). Blocs actuals: `inmobles`, `inquilins`, `propietaris`, `representants`, `config`, `contractes`, `documents`, `documentsImmoble`, `revisions`, `exportacio`, `cartes` (`actualitzar(tipus, dades)`) i `app` (versió i obrir enllaços).
- **Resposta dels handlers**: `Resultat<T> = { ok: true; dades: T } | { ok: false; error: CodiError }`. `CodiError`: `CONTRACTE_SOLAPAT`, `FK_VIOLADA`, `CHECK_VIOLAT`,
  `FITXER_NO_TROBAT`, `FITXER_BLOQUEJAT`, `DESCONEGUT`. El Main converteix les excepcions de `better-sqlite3` (`SQLITE_CONSTRAINT_TRIGGER`, `_FOREIGNKEY`, `_CHECK`) amb `traduirError`, mai retorna
  el text de SQLite; el Renderer ho tradueix amb `t('errors.<CODI>')` i `esOk(resposta)` (`utils/resultat.ts`) notifica l'error traduït i retorna `false` si ha fallat.
  `executar` i `executarAsync` (diàlegs i obrir fitxers) embolcallen les operacions.
- **Tipus compartits** a `src/shared/tipus.ts` (el Renderer no importa de `src/main/`, que carrega `better-sqlite3` i `electron`); `src/shared/**/*` és als `include` de
  `tsconfig.node.json` i `tsconfig.web.json`. Cap tipus inclou els camps d'auditoria. Les funcions compartides de dades personals són a `src/shared/dadesPersona.ts`.
- **Formularis**: el formulari es munta **després** de carregar les dades (valors inicials sense `reset`), amb una `key` diferent per a "nou" i "edició". Els formularis són
  una pantalla pròpia amb ruta (`/x/nou`, `/x/:id`); els molt curts s'havien fet en un modal que es munta només mentre és obert (així eren Inquilins i Representants, que ara també són pantalla pròpia). Els camps de text buits es desen com a `NULL`: al Renderer amb `buitANull` (`utils/formulari`); el Main no el té, i cada mòdul fa servir la seva funció `text()` (retalla els espais i converteix el text buit en `NULL`).
- **ESLint `react-hooks/set-state-in-effect`**: no es pot cridar dins d'un `useEffect` una funció que fa `setState`. Es llegeix amb `.then()` dins mateix de l'efecte, amb un
  indicador `cancelat`, i es recarrega amb un comptador (`versio`) a les dependències.
- **Pantalles noves: cap botó a sota.** Les accions van a la capçalera, al costat del títol (si la llista o el formulari és gran, els botons de sota es perden). Pendent d'unificar
  aquest criteri a la resta (vegeu "Pendents").
- **Icones**: `@tabler/icons-react`. Editar i eliminar a Inquilins i als documents d'un contracte, icona sola amb `Tooltip` i `aria-label` traduïts, **una columna per icona**;
  la resta d'accions, un **menú d'accions** d'una sola icona amb icona i text. Les accions principals (Afegir) són botons amb icona. Els avisos es mostren apilats (`Stack`).
- **Components i utilitats compartits** (a `src/renderer/src/`): `CampData` (data amb entrada manual, `DD/MM/AAAA`; arregla un error que girava el dia i el mes, rebutja les dates inexistents com `30/02` i fa servir l'idioma actiu per al calendari),
  `CampNumeric` (`NumberInput` amb punt de milers, coma decimal i el sufix del seu tipus: `import` `€`, `superficie` `m²`, `percentatge` `%`; també `quantitat`, `unitats`, `dies`, `mesos` i `anys`), `CanvisSenseDesar`, `AccionsContracte`, `AvisosContracte`, `PantallaTaula` (llistes amb capçalera fixa), `FiltresUltimsContractes` i `FiltresRevisions` (caixes de filtres: `Fieldset` amb la llegenda i el recompte "Mostrant N de M");
  `utils/`: `adreca`, `dates` (`formatData`), `formats` (`formatM2`), `formulari` (`buitANull`, `aNumero`, `aNumeroForm`), `inquilins` (`nomInquili`), `caducitat`,
  `avisosContracte` (inclou `estatRevisio`), `avisosImmoble`, `teclat`, `useEditarContracte`, `resultat`, `text` (cerca sense majúscules ni accents: `conteTotesLesParaules`), `filtresUltimsContractes` i `filtresRevisions` (tipus dels filtres, funcions de filtratge i memòria de mòdul de l'últim estat triat).
- **Quant a**: icona, versió (la del `package.json`, via el Main), descripció, autor, llicència i repositori, tecnologies i la menció a Claude, amb enllaços que s'obren al navegador
  del sistema. L'obertura passa pel Main (`app:obrirEnllac`), que **només accepta `https`**; el `setWindowOpenHandler` de la finestra també.
- **Manuals d'ajuda**: un fitxer Markdown per pantalla, a `src/renderer/src/ajudes/ca/` i `src/renderer/src/ajudes/es/` (p. ex. `ultimsContractes.md`, `llistaImmobles.md`, `revisionsLloguer.md`; **no n'hi ha** per a Inquilins, Propietaris, Representants ni el formulari de contracte). Quan es canvia una pantalla, s'actualitzen els dos idiomes. Els noms de fitxer no es canvien encara que la pantalla canviï de nom (`ultimsContractes.md` descriu la pantalla Contractes).
- **Caixes de filtres**: `Fieldset` amb la llegenda en negreta i el recompte en gris a continuació ("Mostrant N de M"), i l'estat del filtre recordat en una variable de mòdul mentre l'app és oberta. `FiltresRevisions` fa servir `t('comu.filtres')` per a la llegenda; les altres caixes encara tenen el literal `" Filtres - "` (vegeu "Pendents").
- **Icona de l'aplicació**: `build/icon.png` (paquet), `resources/icon.png` (finestra) i `src/renderer/src/assets/icon.png` (Quant a) han de ser **iguals**. `build/icon.icns` i
  `build/icon.ico` són encara els de la plantilla (només es fan servir a macOS i Windows).
- `App.tsx` només tria entre pantalles (`ProvesMantine` o `lloguers.tsx`); no s'hi escriu lògica. La pantalla principal és `src/renderer/src/lloguers.tsx`.

## Llibreria d'UI

- **Mantine 9.7.1** (decisió definitiva, escollida per davant de Fluent UI v9 i MUI: formularis, dates, modals i notificacions integrats i gratuïts, i bon tipat TypeScript).
  Paquets: `core`, `hooks`, `form`, `dates` (amb `dayjs`), `notifications` i `modals`, **tots a la mateixa versió**. Complements: `react-router-dom` (amb **`HashRouter`**:
  l'app empaquetada es carrega des de `file://`) i `@tabler/icons-react`.
- Seguir sempre la documentació de la **versió instal·lada** (les versions majors han canviat coses; evitar tutorials antics). La documentació consultable arriba fins a la v8:
  cal vigilar el `typecheck` en cada component nou.
- **Dates**: a la BD, text ISO `AAAA-MM-DD`; `DatePickerInput` i `DateInput` treballen directament amb aquest text, així que **no cal convertir** entre `Date` i text. Mai usar
  `toISOString()` (passa per UTC i pot desplaçar el dia); per a "avui" o càlculs, dayjs en hora local: `dayjs().format('YYYY-MM-DD')`. `minDate` accepta text ISO.
- **Números**: els formularis fan servir `CampNumeric` (el valor és un número, o `''` si és buit) i `aNumeroForm` per llegir-lo. Es desen amb punt decimal i `NULL` si són buits.
- **Menú de l'esquerra**: Immobles, **Contractes**, Revisions de lloguer, Inquilins, **Propietaris, Representants**, Configuració i Quant a. La llista d'un immoble (`/immobles/:id/contractes`) no té entrada pròpia: s'hi entra des d'Immobles; l'entrada **Contractes** del menú és la llista global (tots els contractes, amb filtres).
- **Tecles**: a Immobles, Contractes i a la pantalla de revisions d'un contracte (no a la llista global de Revisions, que no en té), **Ctrl+S** desa, **Intro no desa** i **Escape** torna (amb protecció de canvis). Cap dels dos actua si hi ha una finestra o un
  desplegable visible (`hiHaCapaOberta`, `utils/teclat.ts`).

## Multiidioma (i18n)

La interfície és en català i castellà, i es poden afegir més idiomes sense tocar la lògica. L'idioma es tria el primer cop que s'obre l'app i es guarda a `~/Lloguers/config.json`.

### Principis

- **Només es tradueix la interfície**, no la BD. Taules i columnes es queden en català.
- **Idioma de referència**: català (`ca`). `ca.json` dona el tipat de les claus; `es.json` ha de tenir les mateixes.
- **Llibreria**: `i18next` + `react-i18next`, només al Renderer. El Main no té traduccions.
- **Llista d'idiomes**: una sola constant, `IDIOMES`, a `src/shared/tipus.ts` (`['ca', 'es'] as const`); el tipus `Idioma` se'n deriva, i tant el Main (per validar) com el Renderer
  (per als selectors) la fan servir.
- **Nom de cada idioma**: cada JSON porta `idiomaNom` amb el nom de l'idioma **en el seu propi idioma** ("Català", "Castellano"); els selectors el llegeixen del recurs de cada idioma
  (`i18n.getFixedT(codi)('idiomaNom')`), no de l'idioma actiu.
- **Valors enumerats de la BD** (tipus de document, motius de fi): són **claus internes**; a la pantalla es mostren amb `t('documents.tipus.<tipus>')`,
  `t('documentsImmoble.tipus.<tipus>')` o `t('contractes.motiusFi.<motiu>')`.
- **Exportació per a cartes**: els noms de columna i el format dels `_text` **no es tradueixen** (vegeu "Exportació i cartes").

### Afegir un text nou

Sempre en tres passos: (1) la clau a `ca.json`, (2) la mateixa clau a `es.json`, (3) `t('camí.de.la.clau')` al component. Mai escriure textos a mà dins d'un component. Només `ca.json`
es valida: si falta una clau a `es.json`, no hi ha error i es veu el text en català. Comprovació de claus iguals (necessita `jq`; **sense `jq` diu `claus iguals` sempre**), des de
`src/renderer/src/i18n/`:

```bash
diff <(jq -r 'paths(scalars) | join(".")' ca.json | sort) <(jq -r 'paths(scalars) | join(".")' es.json | sort) && echo "claus iguals"
```

Les claus dels errors (`errors.<CODI>`) han de coincidir amb els valors de `CodiError`.

**Claus sense ús**: s'han revisat i esborrat de `ca.json` i `es.json` (les que quedaven de les finestres de tancar, revisar lloguer i devolució, textos de títols d'exportació, etc.). Al `typecheck` només el valida `ca.json` i només per a claus **literals**: abans d'esborrar res cal tenir en compte les claus **dinàmiques**, construïdes amb una plantilla, que una cerca de text no veu: `contractes.avisos.<clau>.<estat>`, `contractes.avisos.estatCaducitat.<clau>.<estat>`, `documents.tipus.<tipus>`, `documentsImmoble.tipus.<tipus>`, `contractes.motiusFi.<motiu>`, `immobles.caducitats.<clau>` i `.<estat>`, `errors.<CODI>`, `menu.*` (passades per variable) i els plurals `_one`/`_other`. Etiquetes: `contractes.avisos.estatCaducitat.revisio.*` diu "Passada" / "Pròxima" (columnes i exportació); `contractes.avisos.revisio.*` diu "Revisió pendent" / "Revisió pròxima" (badges d'avisos).

### Afegir un idioma nou

1. Crear el JSON (copiant `ca.json`, amb `idiomaNom` i tots els textos traduïts). 2. Afegir-lo als `resources` d'`i18n/index.ts`. 3. Afegir el codi a `IDIOMES`.
4. Afegir el locale de dayjs a `main.tsx` (`import 'dayjs/locale/xx'`), per als calendaris.

### Idioma triat i primer arrencament

**On es guarda**: `~/Lloguers/config.json`, a la carpeta de la BD (així entra a les còpies de seguretat). Format: un objecte amb diversos camps (`idioma`, `formatExportacio`, `formatCartes`, `posicioMenu`, `diesAvisRevisioLloguer`...). `normalitzarConfig` (`src/main/normalitzarConfig.ts`, sense Electron) valida cada camp i fa servir el valor per defecte si falta o és invàlid (`formatCartes`: `ods`); `desarConfig` barreja el que rep amb la configuració actual i desa la configuració sencera, de manera que desar l'idioma no esborra els altres camps ni a l'inrevés. Només el **Main** el llegeix i l'escriu, per IPC
(`config:obtenir`, `config:desar`); valida l'idioma amb `IDIOMES` abans d'escriure.

**Què fa l'app en arrencar**, abans de pintar res:

1. El Renderer (a `main.tsx`) demana la configuració amb `config:obtenir`.
2. El Main respon `{ idioma, confirmat }`: si `config.json` existeix i és vàlid, `confirmat = true` i l'idioma del fitxer; si no, `confirmat = false` i l'idioma per defecte
   (la part d'idioma de `app.getLocale()`, p. ex. `es-ES` → `es`, si és a `IDIOMES`; si no, `ca`). **El Main no escriu res.**
3. Si `confirmat = false`, el Renderer mostra la **pantalla de selecció d'idioma**: una llista de botons, cadascun amb el seu `idiomaNom`, amb el per defecte preseleccionat; el títol i
   el botó de confirmar surten en l'idioma ressaltat (canvia en memòria; no es desa res fins a confirmar). Només en confirmar es crida `config:desar`.
4. Amb l'idioma definitiu, el Renderer fa `i18n.changeLanguage` i pinta l'app.

**Registre a la consola** (mentre es depura): el Main escriu a la terminal l'idioma que detecta, si l'app el té, si `config.json` existia i era vàlid, i el resultat; el Renderer, a les
DevTools, si mostra la pantalla i què tria l'usuari. **Per provar-ho**: esborrar `config.json` a mà reprodueix el primer arrencament (la detecció de l'idioma del sistema no es pot
provar canviant el SO).

### Dates i números, textos del Main

A la BD, ISO `AAAA-MM-DD`; es formaten només a la interfície segons el locale actiu (dayjs o `Intl`); `DatesAmbIdioma` (embolcalla `DatesProvider`) segueix l'idioma actiu. Els diàlegs
natius (`dialog.showOpenDialog`) reben els títols **ja traduïts** del Renderer.

## Distribució

- `electron-builder.yml`: `appId: com.lmoreso.lloguers`, `productName: Lloguers`, `linux.target` = `AppImage` + `deb` (`snap` fora: necessita `snapcraft`), `npmRebuild: false` i
  **`asarUnpack: '{resources/**,node_modules/better-sqlite3/**}'`, que ha de ser un sol text** (la validació rebutja una llista). No hi ha bloc `publish` (no hi ha actualitzacions automàtiques).
- `better-sqlite3` 13 porta els binaris a `prebuilds/<plataforma>.node`; només ens cal `linux-x64` (excloure la resta és opcional, per reduir la mida).
- `chrome-sandbox` necessita `chown root:root` i `chmod 4755` (a `node_modules/electron/dist/` i, en proves amb `build:unpack`, a `dist/linux-unpacked/`).
- L'app empaquetada i `npm run dev` **comparteixen `~/Lloguers/`**. Les proves d'empaquetat amb dades reals es fan a l'amfitrió, **amb una còpia de seguretat de la BD abans**
  (les migracions s'apliquen soles en la primera arrencada). Les proves amb un `HOME` fals (`HOME=/tmp/provahome ./dist/linux-unpacked/lloguers`) simulen una instal·lació des de zero.
- La versió és la del `package.json` (`app.getVersion()`).

## Diferències amb la guia

1. La guia desa la BD a `app.getPath('userData')`; aquí s'usa `~/Lloguers/`.
2. La guia crea les taules amb `db.exec` dins de `database.ts`; aquí s'apliquen migracions SQL.
3. La guia només té una taula `clients` d'exemple; l'esquema real és el descrit a dalt.
4. Error a l'`App.tsx` de la guia: `</tr</thead>` ha de ser `</tr></thead>`.
5. La guia declara `window.api` a un `electron.d.ts` a l'arrel; aquí es declara a `src/preload/index.d.ts`, que la plantilla ja inclou a `tsconfig.web.json`.
6. La guia és antiga: Electron **39** (diu 33), Vite **7** (diu 5), i la configuració de distribució no va a `package.json` sinó a `electron-builder.yml`.

## Estat

**Fet**: base (projecte, BD amb migracions, tipus compartits); backend de tots els blocs (immobles, propietaris, inquilins, configuració, contractes, documents, documents d'immoble i revisions);
base de la UI (Mantine, i18n, router, utilitats); Inquilins (amb email i IBAN, en pantalla pròpia); **Propietaris i Representants** (pantalles pròpies i entrada al menú), **propietaris dels immobles** (pestanya amb llista editable i percentatges que sumen 100) i camps de cadastre de la finca; Immobles (llista, edició en pestanyes, avisos, camps nous, documents únics i pantalla de documents); Contractes (formulari
reorganitzat amb fiança INCASOL i devolució, documents amb clips i pantalla pròpia, avisos, llista global de Contractes amb quatre filtres); **revisions de lloguer** (historial, pantalla del contracte, pantalla
global amb el circuit Per fer / Cartes pendents / Enviades / Totes, filtres per rang de dates i inquilí, vistes per a les cartes i avís); **camps obligatoris de les persones** (inquilí, propietari, representant); **comentaris** (immobles, inquilins, propietaris, representants i relacions propietari-representant), **llindar d'ocupació** de la cèdula, **número de referència** únic del contracte, **text de representació** per relació i proposat al contracte; **refinament de les cartes de Contractes** (signant per defecte, columnes obligatòries amb `FALTA_INFO`, paràgraf dels arrendataris en 6 camps); **validació del NIF/NIE/CIF** (tres fitxes, amb l'excepció de les dades antigues); **navegació de Propietaris a Immobles** (menú d'accions, menú «Anar a», filtre de propietaris com a `MultiSelect`); **representants en pantalla pròpia i diversos per propietari** (`FitxaRepresentant`, migració 011); **signants del contracte** (migració 009, `tractament` i `domicili` a les persones, signant i text de representació al formulari del contracte); neteja de les traduccions sense ús; idioma al primer arrencament; publicació empaquetada (`.deb`, icona, Quant a); exportació per a cartes de **Revisions** (fases 1 i 2: definició única de columnes, fitxer fix a `~/Lloguers/cartes/`, format a Configuració, menú *Exportar* a la llista global i a la pantalla d'un contracte, `FITXER_BLOQUEJAT`); exportació de **Contractes** (usuari i cartes, dues files per contracte, menú a la llista i a la fitxa del contracte, etiqueta «Falta signant»); correcció de la lectura de `diesAvisRevisioLloguer` (la clau es llegia amb accent i el valor desat no es llegia mai) i de l'esborrat de `posicioMenu`.

**Pendents** (decidits, no fets). Els noms "fase 1/2/3" de l'exportació ja són fets; la "correcció de contractes" és una altra cosa:

- **Revisar la UI**: la navegació entre pantalles, el botó "Descartar" del diàleg de canvis sense desar (resulta confús) i el criteri "cap botó a sota" als formularis que encara en tenen.
- **Correcció de contractes** (abans anomenada "fase 3"; no analitzada en detall; convé un resum funcional abans de programar): corregir l'immoble d'un contracte mal assignat (entrada al menú d'accions, amb desplegable;
  els documents no es mouen perquè van per `id_contracte`; el trigger de solapament ja valida el nou immoble) i canvi de signants (annex; ara només s'edita `id_inquili` / `id_inquili_2` i no es
  guarda qui hi havia abans). L'historial de revisions de lloguer ja és fet.
- **Configuració i Quant a**: Configuració només té el selector d'idioma; s'hi afegirà el **format de les cartes** (vegeu "Exportació i cartes"). Pantalla de tipus de documents: ja no cal (són fixos al codi).
- **Empaquetat**: publicat tot fins als documents i la fiança (passos fins al 26). Les **revisions de lloguer** (migració 006 i les seves pantalles) encara no s'han empaquetat. Abans
  d'instal·lar una versió amb migracions noves, còpia de seguretat de la BD. Versió **publicada ara: 1.0.20** (22/12/2026), que porta les migracions fins a la **014** (la 011 a la 014 s'hi apliquen soles a la primera arrencada de cada instal·lació); el `package.json` passa a la **1.0.21** just després de publicar. La 1.0.18 va portar les migracions fins a la 010. El codi porta les migracions 001–014 (carregades amb `import.meta.glob('./migrations/*.sql')`).
- **Migracions 011–014**: a la 1.0.20. La **011** crea una taula i **copia i buida** `propietaris.id_representant`, així que toca dades: abans de publicar, prova-la sobre una **còpia de la BD real** (script `copia.js` de Claude Code, que comprova `user_version`, ids i recomptes, la còpia dels representants, el pas a `NULL` i `foreign_key_check`/`integrity_check`), i fes còpia de seguretat de la BD abans d'instal·lar. Una app anterior a la 011 no veuria els representants dels propietaris. **Migracions 009 i 010**: aplicades a la 1.0.18 (només afegeixen columnes). Com sempre, còpia de seguretat de `~/Lloguers` abans (inclou el `-wal`, o fes-la amb `sqlite3 ... ".backup ..."`, perquè la BD treballa en mode WAL).
- **Circuit de signants**: vegeu "Signants del contracte" (passos 1, 2, 3a i 3b fets i provats, i l'exportació de Contractes feta; vegeu "Exportació i cartes → Contractes").
- **Exportació i cartes de Contractes**: fet (llista i fitxa); vegeu «Exportació i cartes → Contractes» i «Signants del contracte → refinament». La plantilla i les fonts de dades del LibreOffice les gestiona l'usuari.
- **Pendents nous (idees, no decidides)**: paràgraf per als **arrendadors** construït per l'app (ara es fa amb diverses plantilles); cercar i filtrar contractes per número de referència; enllaços a la fitxa del representant des del propietari o des del signant d'un contracte; en crear un immoble nou des d'un propietari, que el propietari ja surti posat; si algun propietari és una **societat** (CIF), els cognoms obligatoris obliguen a un cognom fictici (es podria relaxar quan el document és un CIF); actualitzar la línia de migracions de `CLAUDE.md` (diu «fins a la 010»); les plantilles del Writer s'han d'adaptar als camps nous (`arr*`, `im_ced_hab_llindar`, `ct_num_referencia`).
- **Millores de l'exportació de Contractes** (no fetes): la notificació de salts no diu quins contractes s'han saltat; la barra taronja de la fitxa no mostra «Falta signant»; el `nom_fitxer` de Revisions pot repetir-se (mateix inquilí i dia en contractes diferents) i es podria fer únic amb l'id, com a Contractes.
- **Títols literals** de l'exportació (`Id.Rev.`, `Id.Contr.`, `Id. <immoble>`): passar-los a i18n.
- **Missatge d'eliminació amb dades relacionades**: `FK_VIOLADA` diu el mateix si un propietari té immobles o si signa un contracte ("L'operació no és possible perquè hi ha dades relacionades."). Es pot afinar a la pantalla d'eliminar.
- **Guia d'ajuda**: apartat per registrar un `.csv` (connexió Text) quan el format de les cartes sigui `csv`.
- **Propietaris**: decidir si cal un límit de propietaris per immoble (ara no n'hi ha; la idea original era fins a 4) i si l'error de la suma 100 que arriba del Main ha de tenir un `CodiError` propi (ara surt com a `DESCONEGUT`).
- **Unificar les caixes de filtres**: passar la llegenda de la resta de caixes (Contractes, etc.) de `" Filtres - "` a `t('comu.filtres')`.
- **Revisions "Per fer"**: un contracte pot sortir-hi tot i tenir l'última carta sense enviar; en aquest cas la pantalla de revisions no deixa crear-ne una de nova fins que s'enviï (cas límit, no tractat). Possible canvi de text: "Passada" pot semblar "ja feta" (es llegeix a l'exportació i a les columnes).
- **Regles de `CLAUDE.md` que el codi incompleix** (detectades per Claude Code, **no corregides**; arreglar-les en una tasca de neteja o assumir-ho):
  - `\d` en expressions regulars (cal `[0-9]`): `esDataISO` a `src/main/validacionsImmoble.ts`, `esISO` a `src/main/contractes.ts` i el filtre de migracions de `src/main/database.ts` (`/^\d+_.*\.sql$/`).
- `traduirError` fa `console.error('Error de BD no reconegut:')` també per a errors que no són de BD (validacions del Main). Només cosmètic.

**Idees per a més endavant** (no decidides; l'usuari les demana si les vol):

- **Inquilins**: columna `Id` a la llista; no deixar marcar WhatsApp o Bizum sense telèfon; documents de l'inquilí (DNI, vida laboral, nòmina...), de moment només com a tipus
  de document del contracte.
- **Llista de contractes**: columna `Id`; poder navegar entre immobles des de la capçalera. **Llista d'immobles**: acció per editar directament l'últim contracte.
- **Contractes** (llista global): immobles sense contracte al final, ordenats per adreça; que *Tornar* des d'un immoble porti a aquesta llista.
- **Generals**: menú contextual (botó dret) als camps de dades (copiar, enganxar...); barra superior amb el nom de la pantalla; menú Sortir; submenús d'Immobles al menú lateral (Editar,
  Documents, Contractes); comptador de cartes pendents al menú lateral.
- **Configuració**: ruta i nom de la BD a escollir (fitxer de configuració a una carpeta estàndard del SO), poder treballar amb diverses BD i carregar sempre l'última; mantenir l'idioma a la carpeta de la BD.
- **Empaquetat**: suport per a Windows (i icones de macOS i Windows).
- **Recordatoris de revisió** (decidit **no fer-ho de moment**): guardar que el recordatori s'ha enviat. Proposta: una columna `data_recordatori_revisio` al contracte (només `ADD COLUMN`; compta com a enviat al cicle actual si és posterior a `data_ultima_revisio`, de manera que es reinicia sola en registrar la revisió), un filtre "Recordatori: pendent / enviat" a "Per fer", una icona per marcar-lo i una vista per al LibreOffice.
- **Cartes**: gestió de plantilles i opció *Exportar → Obrir la carta…* que actualitzi les dades i obri la plantilla; proposar marcar les revisions com a enviades després de generar les cartes.
