## Pantalla de Contractes
Aquesta pantalla mostra els contractes de tots els immobles, una fila per contracte.
- Els immobles surten en el mateix ordre que a la pantalla **Immobles**.
- Dins de cada immoble, els contractes van del més recent al més antic (per data d'inici).
- Si un immoble encara no té cap contracte informat, també es mostra, però sense dades de contracte (excepte a la vista *Només els vigents*).

### Vistes
El control de la part de dalt tria quins contractes de cada immoble es mostren:
- **Més recents + vigents** (és la vista per defecte): els contractes vigents i el més recent de cada immoble.
  - Si un immoble no té cap contracte vigent avui, es mostra el contracte més recent.
  - Si un immoble té un contracte vigent i un altre contracte amb data d'inici futura, apareix dues vegades: una fila per a cada contracte.
- **Només els més recents**: una sola fila per immoble, amb el contracte que té la data d'inici més recent, encara que sigui futur o ja hagi acabat.
- **Només els vigents**: només els contractes vigents. Els immobles que no en tenen cap (perquè tots han acabat o perquè no tenen contractes) no hi surten.
- **Tots**: tots els contractes de tots els immobles, també els ja acabats.

Un contracte és **vigent** si no té data de fi, o si la data de fi és d'avui o posterior. També hi compten els contractes que encara no han començat.

La vista triada es recorda mentre l'aplicació és oberta, encara que canviïs de pantalla. En tornar a obrir l'aplicació, es torna a la vista per defecte.

### Diferències amb la pantalla d'immobles
A la pantalla **Immobles** es mostra una sola fila per immoble, amb el contracte que té la data d'inici més recent, independentment de si està vigent o no. És el mateix que la vista *Només els més recents* d'aquesta pantalla.

### Què pots fer en aquesta pantalla?
- **Triar la vista** amb el control de la part de dalt.
- **Aplicar i treure filtres** per reduir el nombre de contractes que es mostren. Els filtres s'apliquen sobre la vista triada; el botó per netejar els filtres no canvia la vista.
- **Editar un contracte** amb el botó del llapis de la primera columna.
- **Accedir a diverses accions** mitjançant el botó dels tres punts (`...`) de l'última columna:
  - Editar el contracte.
  - Revisar el lloguer.
  - Consultar els documents del contracte.
  - Afegir un contracte nou.
  - Editar l'immoble.
  - Eliminar el contracte.
- **Exportar els contractes visibles** a la pantalla (segons la vista i els filtres), amb totes les dades dels contractes, dels inquilins i dels immobles. Pots triar el format d'exportació: CSV, OpenDocument o Excel.
