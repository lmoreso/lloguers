# Guia: ODBC a Linux i combinació de correspondència amb el LibreOffice

Aquesta guia explica com fer servir les dades de la BD de Lloguers (SQLite) per generar cartes amb el LibreOffice Writer. Té tres parts:

1. Configurar l'ODBC a Linux (Debian, Ubuntu, Mint i derivats).
2. Combinar correspondència amb la vista `v_cartes_pendents` (connexió directa a la BD).
3. Combinar correspondència amb un full de càlcul (`.ods`).

> Alguns noms de menú poden variar una mica segons la versió del LibreOffice.

## 1. Configurar l'ODBC a Linux

L'ODBC té dues peces:

- un **gestor** (unixODBC), que llegeix la configuració;
- un **controlador** (driver) per a cada tipus de BD, en aquest cas SQLite.

### 1.1. Instal·lar els paquets

```bash
sudo apt update
sudo apt install unixodbc libsqliteodbc
```

- `unixodbc`: el gestor i l'eina de prova `isql`.
- `libsqliteodbc`: el controlador de SQLite. En instal·lar-se, es registra sol a `/etc/odbcinst.ini`.

Si no tens el LibreOffice Base (Ubuntu no l'instal·la per defecte):

```bash
sudo apt install libreoffice-base
```

### 1.2. Comprovar el controlador

```bash
odbcinst -q -d
```

Hi ha de sortir `[SQLite3]`. Si també surt `[SQLite]`, és el de la versió 2, que és antiga: no el facis servir.

### 1.3. Crear la font de dades (DSN)

Una DSN és un nom que apunta a una BD concreta. Crea o edita el fitxer `~/.odbc.ini` (només per al teu usuari):

```ini
[Lloguers]
Description = BD Lloguers
Driver      = SQLite3
Database    = /home/usuari/ruta/a/la/bd.sqlite
Timeout     = 5000
NoCreat     = 1
```

- `Database`: ruta **absoluta**, sense `~`.
- `NoCreat = 1`: si la ruta és incorrecta, dona error. Sense aquesta línia, el controlador crearia una BD buida i semblaria que tot funciona, però sense dades.
- No hi posis `JournalMode`: l'app treballa en mode WAL i no convé canviar-ho.

### 1.4. Provar la connexió

```bash
isql -v Lloguers
```

Si surt `Connected!`, prova una consulta:

```sql
SELECT COUNT(*) FROM v_cartes_pendents;
```

Per sortir, escriu `quit`.

### 1.5. Connectar-hi el LibreOffice Base

1. Obre el **LibreOffice Base**, tria **Connecta't a una base de dades existent → ODBC** i fes **Següent**.
2. Tria la DSN `Lloguers`.
3. En desar el fitxer `.odb`, marca **Sí, registra la base de dades**.

Les vistes surten a l'apartat **Taules**.

### 1.6. Problemes habituals

- **El LibreOffice no veu la DSN.** Si el LibreOffice és Snap o Flatpak, no veu l'ODBC del sistema. Comprova-ho amb `which libreoffice`: si la ruta és a `/snap/`, instal·la'l amb `apt`.
- **Connecta, però no hi ha taules.** La ruta de `Database` és incorrecta. Revisa-la i deixa `NoCreat = 1` posat.
- **BD bloquejada.** Amb WAL, llegir mentre l'app és oberta no dona problemes, però la BD ha de ser en un disc local (no en una carpeta de xarxa ni en una carpeta compartida de la VM).

> **Només lectura.** Des del LibreOffice, només llegeix. Les validacions de l'app es fan al seu codi, i el LibreOffice se les saltaria.

## 2. Combinar correspondència amb la vista

### 2.1. Preparar la plantilla

1. Obre la plantilla de la carta al Writer.
2. Obre **Visualitza → Fonts de dades** (`Ctrl+Maj+F4`) i, al panell, ves a **Lloguers → Taules → `v_cartes_pendents`**.

Si la base de dades no hi surt, registra-la des de **Eines → Opcions → LibreOffice Base → Bases de dades → Nou…**.

### 2.2. Inserir els camps

Hi ha dues maneres de fer-ho:

- **Arrossegar**: arrossega la **capçalera de la columna** fins al lloc de la carta. Hi quedarà un camp gris, per exemple `<inquilins_noms>`.
- **Amb el menú**: fes **Insereix → Camp → Més camps…** (`Ctrl+F2`), ves a la pestanya **Base de dades**, tria **Camp de combinació de correspondència** i, a la dreta, `Lloguers → v_cartes_pendents → camp`. Després fes **Insereix**. El diàleg es pot quedar obert mentre poses tots els camps.

**Quins camps fer servir.** A la carta, fes servir els camps **`..._text`**. Tenen les dates en format `DD/MM/AAAA` i els imports amb punt de milers i coma decimal. Els camps crus (sense `_text`) serveixen per ordenar o calcular. El símbol `€` s'escriu a la plantilla, després del camp.

### 2.3. Provar i generar

- **Previsualitzar**: al panell de fonts de dades, selecciona una fila i prem el botó **Dades als camps**.
- **Generar**: fes **Fitxer → Imprimeix**. Quan el Writer et pregunti si vols imprimir una carta model, respon **Sí**. Pots enviar-les a la impressora o desar-les en un fitxer, sigui un de sol o un per carta. També ho pots fer amb l'assistent: **Eines → Assistent de combinació de correspondència**.
- **Canviar l'origen de dades**: amb **Edita → Intercanvia la base de dades**.

La vista només conté les cartes que encara no s'han enviat. Quan s'envien, s'ha de posar la data d'enviament a l'app perquè deixin de sortir.

---

## 3. Combinar correspondència amb un full de càlcul

Va bé quan les dades no són a la BD o quan vols revisar-les o filtrar-les a mà abans de fer les cartes. No cal l'ODBC.

### 3.1. Preparar el full

- La **primera fila** ha de tenir els noms dels camps (sense espais és més còmode: `nom`, `adreca`, `import_text`...).
- Una fila per carta, sense files buides al mig.
- Si vols que les dates i els imports surtin com al full, posa-hi el **format de cel·la** que toqui. També els pots desar com a text: el Writer, de vegades, mostra les dates com a números.
- Desa el fitxer en format `.ods`.

**Treure les dades de l'app a un full.** Hi ha dues maneres:

- **Des de l'app**: les pantalles **Contractes** i **Cartes de revisió** tenen un botó per **exportar** totes les dades dels registres visibles. Si primer apliques els filtres, només s'exporten les files que veus a la pantalla. El botó deixa triar el format:
  - **`.ods`** (recomanat): es pot fer servir directament per combinar.
  - **`.xlsx`**: també funciona directament.
  - **`.csv`**: obre'l amb el Calc i desa'l com a `.ods`. També el pots connectar al Base com a fitxer de **Text**, però com a `.ods` és més senzill.
- **Des del LibreOffice**: al Writer o al Calc, obre el panell **Fonts de dades** (`Ctrl+Maj+F4`) i arrossega la vista `v_cartes_pendents` fins a una cel·la del Calc. Cal tenir configurat l'ODBC de l'apartat 1.

### 3.2. Registrar el full com a font de dades

1. Obre el **LibreOffice Base** i tria **Connecta't a una base de dades existent → Full de càlcul**.
2. Tria el fitxer `.ods` (o `.xlsx`).
3. En desar el fitxer `.odb`, marca **Sí, registra la base de dades**.

Cada full del document `.ods` apareix com una taula. També ho pots fer des de l'assistent de combinació, en el pas on tries la llista d'adreces.

### 3.3. Inserir els camps i generar

Es fa igual que a l'apartat 2: tria el full a **Fonts de dades**, arrossega els camps o insereix-los amb `Ctrl+F2`, i genera les cartes amb **Fitxer → Imprimeix**.

> Si modifiques el `.ods` mentre el Writer és obert, desa'l i, al panell de fonts de dades, prem **Actualitza** perquè agafi els canvis.

---

## Resum ràpid

**Amb la vista (ODBC)**

- **Requisits**: `unixodbc`, `libsqliteodbc` i la DSN a `~/.odbc.ini`.
- **Connexió al Base**: ODBC → `Lloguers`.
- **Dades**: sempre al dia.
- **Camps a la carta**: els `..._text`.
- **Generar**: Fitxer → Imprimeix.

**Amb un full de càlcul**

- **Requisits**: un fitxer `.ods` amb capçaleres. Es pot exportar des de Contractes o Cartes de revisió en `.ods`, `.xlsx` o `.csv`.
- **Connexió al Base**: Full de càlcul → `.ods`.
- **Dades**: és una còpia; cal tornar-la a exportar quan canviïn.
- **Camps a la carta**: els que tingui el full.
- **Generar**: Fitxer → Imprimeix.
