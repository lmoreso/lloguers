## Revisions del lloguer i cartes: resum per pantalles

Tres idees expliquen tot el que ve a continuació:

- Una **revisió** és cada vegada que puges (o baixes) el lloguer d'un contracte. Queda desada a l'historial del contracte.
- El **lloguer actual** del contracte només el canvien les revisions: no es pot escriure a mà al formulari.
- Una **carta és pendent** quan la revisió no té data d'enviament i l'increment és diferent de 0 €. Amb la data d'enviament informada, la carta es considera enviada.


### 1. Formulari del contracte

- A la dreta de *Lloguer actual* i *Última revisió* hi ha el botó **Revisions de lloguer**. Només hi és en un contracte ja desat, i porta a la pantalla de revisions d'aquell contracte. Si hi ha canvis sense desar, l'aplicació ho pregunta abans de sortir.
- *Lloguer actual* i *Última revisió* són de només lectura: es mouen quan es fa una revisió.
- Si el contracte té una carta pendent, la barra taronja de dalt ho avisa amb una línia.


### 2. Revisions d'un contracte (editable)

Aquesta pantalla té a dalt el lloguer actual, a sota el formulari de la revisió i, més avall, l'historial.

**El formulari**
- Escrius el **% aplicat** i l'aplicació calcula l'**increment calculat** (desactivat).
- L'**increment aplicat** surt igual al calculat, però el pots canviar a mà (per exemple, 22 € en lloc de 21,48 €). El % que has escrit es conserva. Si tornes a canviar el %, l'increment es recalcula.
- El **lloguer nou** és el lloguer anterior més l'increment aplicat (desactivat).
- El **dia d'efecte** no pot ser anterior a l'última revisió. La **data d'enviament** i el **comentari** són opcionals.

**Els botons**
- **Desar**, **Nova revisió**, **Eliminar**, **Exportar última revisió** i **Tornar**. *Nova revisió* i *Eliminar* només hi són quan edites una revisió ja desada.
- `Ctrl+S` desa i `Escape` torna. `Intro` no desa.

**Exportar última revisió**
- Obre un menú amb les mateixes dues opcions que el botó *Exportar* de la llista global, però sempre amb una sola fila: l'última revisió registrada del contracte (no la del formulari si no l'has desada).
- **Desar les dades en un fitxer…**: tries el format i on desar-lo.
- **Actualitzar les dades de les cartes**: substitueix tot el contingut del fitxer de les cartes (`~/Lloguers/cartes/revisions.<ext>`) per aquesta carta sola. Si hi tenies un lot preparat des de la llista global, es perd.
- Si el formulari té canvis sense desar, abans pregunta com en sortir: *Desar i continuar* desa i exporta la revisió desada; *Descartar* desfà els canvis i exporta l'última revisió registrada; *Cancel·lar* no fa res.
- El botó està desactivat si el contracte encara no té cap revisió registrada. Funciona també amb el contracte tancat.

**Quina revisió s'obre**
- Si l'última carta és pendent, s'obre aquella, perquè la completis o la corregeixis.
- Si l'última ja s'ha enviat (o no n'hi ha cap), s'obre una revisió nova.

**Regles que convé recordar**
- No es pot crear una revisió nova mentre l'última carta sigui pendent, ni en un contracte tancat.
- Només es pot modificar o eliminar l'última revisió. Les anteriors són historial.
- Eliminar una revisió restaura el lloguer i la data d'última revisió que el contracte tenia abans.
- Desar no toca la data d'enviament: la poses o l'esborres tu.
- Un increment de 0 € (lloguer congelat) es desa, però no porta carta i no bloqueja la revisió següent.
- Un increment negatiu és una baixada de lloguer; el lloguer nou no pot quedar negatiu.

**Adjuntar la carta (clip)**
- Al costat de la *Data d'enviament* hi ha un clip per guardar-hi la còpia de la carta. Només s'activa quan la revisió ja està desada i té una data d'enviament desada.
- *Afegir* obre el diàleg del sistema (un sol fitxer). Un cop adjuntada, el menú ofereix *Visualitzar* i *Eliminar*.
- La carta es lliga a la revisió per la data d'enviament. Si la canvies i deses, la carta la segueix. Si la buides, la carta es queda com a document del contracte, sense lligam. Dues revisions del mateix contracte amb la mateixa data d'enviament comparteixen la carta.

**L'historial**
- Surt l'última revisió primer, amb una columna *Carta* que mostra la data d'enviament, l'etiqueta *Pendent* o un guionet (increments de 0 €).
- Té una alçada màxima i barra de desplaçament. Només l'última té el llapis per carregar-la al formulari.

**Contracte tancat**
- La pantalla és de consulta: no es poden crear revisions noves, però es pot modificar o eliminar l'última.


### 3. Revisions de lloguer (la llista global, la de les cartes)

Es troba al menú de l'esquerra. És **només de consulta**: no s'hi modifica res.

Tot es tria a la caixa de **Filtres**. Al costat del títol de la caixa hi ha el recompte de les files que es veuen amb els filtres aplicats (per exemple, «Mostrant 3 de 12»). L'opció, el rang i el text es recorden mentre l'app és oberta: si vas a una altra pantalla i tornes, els trobes com els havies deixat. En tancar l'app, es torna a «Per fer» sense filtres.

**Les quatre opcions**

El selector de dalt segueix el circuit de la feina: **Per fer → Cartes pendents → Enviades**, i a més **Totes**. En entrar, surt **Per fer**.

- **Per fer**: els contractes als quals toca revisar el lloguer. Per a cada immoble, el contracte més recent, si és vigent (sense data de fi) i la revisió està a punt o ja ha passat. Segueix **el mateix criteri que l'avís de revisió** de les altres pantalles: fins a l'aniversari de l'última revisió falten, com a molt, els dies d'avís de revisió de *Configuració*, o ja ha passat. Hi surten:
  - la **propera revisió** (la data en què toca revisar de nou), amb l'etiqueta **Passada** (vermella) o **Pròxima** (taronja);
  - la **data d'inici** del contracte, com a referència;
  - l'**última revisió** registrada: dia d'efecte, %, increment aplicat i lloguer nou.

  Els contractes que **no s'han revisat mai** també hi surten: l'última revisió queda buida («—») i la data d'inici fa de referència. Les files van ordenades per la propera revisió, de la més antiga a la més nova (primer les passades).
- **Cartes pendents**: les revisions amb la carta per enviar (sense data d'enviament i amb un increment diferent de 0 €).
- **Enviades**: les revisions amb data d'enviament. La columna de la carta mostra la data d'enviament; les files van ordenades per aquesta data, la més recent primer.
- **Totes**: totes les revisions, també les enviades i les de 0 €.

A *Cartes pendents* i *Totes*, les files van ordenades pel dia d'efecte i, dins del mateix dia, pels cognoms i el nom del primer inquilí. A la columna del % surt el que has escrit; si no n'hi ha cap, surt el percentatge efectiu, en gris. La icona de la primera columna obre les revisions d'aquell contracte, que és on es modifica. Cap opció no escriu res a la base de dades. El botó **Exportar** de dalt obre un menú amb dues opcions, totes dues sobre les files que es veuen (a *Per fer* no hi és): **Desar les dades en un fitxer…** (tries el format i on desar-lo) i **Actualitzar les dades de les cartes** (vegeu més avall).

**Inquilins**

Escriu-hi un nom o un cognom (o un tros): es busca en el nom i els cognoms dels dos inquilins del contracte, sense distingir majúscules ni accents. Amb més d'una paraula, hi han de ser totes. Funciona a totes les opcions. La creueta de la dreta del camp esborra la cerca.

**Rang de dates**

- **Des de** i **Fins a** filtren pel **dia d'efecte** de la revisió; a *Per fer*, per la data de la **propera revisió**. Els dos dies hi són inclosos i cadascun és opcional.
- En triar **Enviades**, el rang passa a ser del primer dia del mes actual a l'últim del mes vinent. El pots canviar o netejar.
- **Aquest mes** i **Mes vinent** omplen el rang amb el primer i l'últim dia del mes. **Netejar el rang** el buida.
- Si *Fins a* és anterior a *Des de*, el camp ho marca en vermell i el rang no s'aplica fins que el corregeixis.

**Preparar recordatoris per lots**

Pots fer servir els filtres per preparar recordatoris (un correu, un missatge, una trucada) per lots. Per exemple:
- **Per fer** + **Mes vinent**: els contractes que caldrà revisar el mes que ve.
- **Enviades** amb **Des de** = avui: les revisions ja comunicades que encara no han entrat en vigor.

L'aplicació **no desa** que un recordatori s'hagi enviat: només desa la data d'enviament de la carta de cada revisió. Per això, porta tu el control dels lots (per exemple, anota el rang de dates que ja has avisat) per no enviar dues vegades el mateix recordatori.

**Actualitzar les dades de les cartes**

L'opció **Exportar → Actualitzar les dades de les cartes** desa les files que es veuen en un fitxer fix, `~/Lloguers/cartes/revisions.ods` (o `.xlsx` o `.csv`, segons el format triat a *Configuració → Cartes*), i substitueix el de l'exportació anterior. No demana res: en acabar, un missatge diu de quantes cartes s'han actualitzat les dades. Les columnes tenen noms fixos (els mateixos de la vista `v_revisions_lloguer`) i cada data i import porta també una versió de text acabada en `_text`, a punt per a la carta. Si canvies el format a *Configuració*, cal tornar a crear la font de dades del LibreOffice, perquè apunta al fitxer de l'altre format.

Si el fitxer és obert en una altra aplicació (per exemple, el Calc), l'app no el toca i avisa: tanca'l i torna-ho a provar. Si el Calc s'ha tancat malament i l'avís continua, esborra el fitxer ocult `.~lock.revisions.ods#` de la carpeta `cartes`.

**Preparar les cartes amb el LibreOffice**
- Les dades de les cartes estan en una vista de la base de dades, `v_cartes_pendents`, que el LibreOffice llegeix directament. Conté les cartes pendents, amb les dades de la revisió, dels dos inquilins i de l'immoble.
- Cada dada hi surt en dues versions: la **crua** (per ordenar o calcular) i una de **text**, que acaba en `_text`, ja amb el format de la carta (dates com `05/03/2025` i imports com `1.095,48`, sense el símbol de l'euro). Per a la carta, el més còmode és fer servir les versions `_text`.
- Hi ha també un camp amb els noms dels inquilins ja units (per exemple, «Anna Puig i Joan Mas»).
- La vista és només de lectura. Marcar una carta com a enviada es fa sempre a l'aplicació, i en fer-ho desapareix de la vista.
- La connexió del LibreOffice és directa i demana un controlador ODBC o JDBC per a SQLite, que s'ha de configurar al LibreOffice.


### 4. Documents del contracte

- Les cartes adjuntades surten a la llista de documents del contracte, amb el comentari «Carta de la revisió del…» i la data d'enviament a la columna de la data.
- Només s'hi poden visualitzar i eliminar. S'afegeixen des del clip de la revisió, no des d'aquí.


### 5. Llistes i avisos

- L'etiqueta **Carta pendent** surt a la llista de contractes d'un immoble i a la pantalla *Contractes*. També hi ha una línia a la barra taronja de l'edició del contracte, i compta per a l'etiqueta *Contractes amb avisos* de la llista d'Immobles.
- Surt també als contractes tancats. Desapareix quan la revisió té data d'enviament o quan s'elimina.


### El circuit, en cinc passos

1. L'avís de revisió (o l'opció **Per fer** de la llista global) t'indica que toca revisar el lloguer d'un contracte.
2. Obres el contracte, prems **Revisions de lloguer**, escrius el % (o l'increment) i deses. La carta queda pendent.
3. Consultes les cartes pendents a la llista global (opció **Cartes pendents**) i prepares la carta amb el LibreOffice.
4. Envies la carta.
5. Tornes a la revisió, hi poses la data d'enviament i deses. Si vols, hi adjuntes la còpia amb el clip.