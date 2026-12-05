## Revisiones del alquiler y cartas: resumen por pantallas

Tres ideas explican todo lo que viene a continuación:

- Una **revisión** es cada vez que subes (o bajas) el alquiler de un contrato. Queda guardada en el historial del contrato.
- El **alquiler actual** del contrato solo cambia mediante las revisiones: no se puede escribir manualmente en el formulario.
- Una **carta está pendiente** cuando la revisión no tiene fecha de envío y el incremento es distinto de 0 €. Cuando se informa la fecha de envío, la carta se considera enviada.

### 1. Formulario del contrato

- A la derecha de *Alquiler actual* y *Última revisión* está el botón **Revisiones del alquiler**. Solo aparece en un contrato ya guardado y lleva a la pantalla de revisiones de ese contrato. Si hay cambios sin guardar, la aplicación pregunta antes de salir.
- *Alquiler actual* y *Última revisión* son de solo lectura: cambian cuando se realiza una revisión.
- Si el contrato tiene una carta pendiente, la barra naranja superior lo indica mediante una línea.

### 2. Revisiones de un contrato (editable)

Esta pantalla muestra arriba el alquiler actual, debajo el formulario de la revisión y, más abajo, el historial.

**El formulario**

- Escribes el **% aplicado** y la aplicación calcula el **incremento calculado** (desactivado).
- El **incremento aplicado** aparece inicialmente con el mismo valor que el calculado, pero puedes cambiarlo manualmente (por ejemplo, 22 € en lugar de 21,48 €). Se conserva el porcentaje que has escrito. Si vuelves a cambiar el porcentaje, el incremento se recalcula.
- El **nuevo alquiler** es el alquiler anterior más el incremento aplicado (desactivado).
- El **día de efecto** no puede ser anterior a la última revisión. La **fecha de envío** y el **comentario** son opcionales.

**Los botones**

- **Guardar**, **Nueva revisión**, **Eliminar**, **Exportar última revisión** y **Volver**. *Nueva revisión* y *Eliminar* solo aparecen cuando editas una revisión ya guardada.
- `Ctrl+S` guarda y `Escape` vuelve. `Intro` no guarda.

**Exportar última revisión**
- Abre un menú con las mismas dos opciones que el botón *Exportar* de la lista global, pero siempre con una sola fila: la última revisión registrada del contrato (no la del formulario si no la has guardado).
- **Guardar los datos en un archivo…**: eliges el formato y dónde guardarlo.
- **Actualizar los datos de las cartas**: sustituye todo el contenido del archivo de las cartas (`~/Lloguers/cartes/revisions.<ext>`) por esta carta sola. Si tenías un lote preparado desde la lista global, se pierde.
- Si el formulario tiene cambios sin guardar, antes pregunta como al salir: *Guardar y continuar* guarda y exporta la revisión guardada; *Descartar* deshace los cambios y exporta la última revisión registrada; *Cancelar* no hace nada.
- El botón está desactivado si el contrato todavía no tiene ninguna revisión registrada. Funciona también con el contrato cerrado.

**Qué revisión se abre**

- Si la última carta está pendiente, se abre esa revisión para que puedas completarla o corregirla.
- Si la última ya se ha enviado (o no hay ninguna), se abre una revisión nueva.

**Reglas que conviene recordar**

- No se puede crear una revisión nueva mientras la última carta esté pendiente, ni en un contrato cerrado.
- Solo se puede modificar o eliminar la última revisión. Las anteriores forman parte del historial.
- Al eliminar una revisión, se restauran el alquiler y la fecha de última revisión que tenía el contrato anteriormente.
- Guardar no modifica la fecha de envío: tú decides si la introduces o la borras.
- Un incremento de 0 € (alquiler congelado) se guarda, pero no genera carta ni bloquea la siguiente revisión.
- Un incremento negativo supone una bajada del alquiler; el nuevo alquiler no puede ser negativo.

**Adjuntar la carta (clip)**

- Junto a la *Fecha de envío* hay un clip para guardar una copia de la carta. Solo se activa cuando la revisión ya está guardada y tiene una fecha de envío guardada.
- *Añadir* abre el diálogo del sistema (un solo archivo). Una vez adjuntada, el menú ofrece *Visualizar* y *Eliminar*.
- La carta queda vinculada a la revisión por la fecha de envío. Si cambias la fecha y guardas, la carta la sigue automáticamente. Si la dejas vacía, la carta permanece como documento del contrato, pero sin vinculación. Dos revisiones del mismo contrato con la misma fecha de envío comparten la carta.

**El historial**

- Muestra primero la última revisión, con una columna *Carta* que indica la fecha de envío, la etiqueta *Pendiente* o un guion (incrementos de 0 €).
- Tiene una altura máxima y una barra de desplazamiento. Solo la última revisión tiene el icono del lápiz para cargarla en el formulario.

**Contrato cerrado**

- La pantalla es de consulta: no se pueden crear revisiones nuevas, pero sí modificar o eliminar la última.

### 3. Revisiones del alquiler (lista global de cartas)

Se encuentra en el menú de la izquierda. Es **solo de consulta**: no se modifica nada desde aquí.

Todo se elige en el recuadro de **Filtros**. Junto al título del recuadro aparece el recuento de las filas que se ven con los filtros aplicados (por ejemplo, «Mostrando 3 de 12»). La opción, el rango y el texto se recuerdan mientras la aplicación está abierta: si vas a otra pantalla y vuelves, los encuentras como los habías dejado. Al cerrar la aplicación, se vuelve a «Por hacer» sin filtros.

**Las cuatro opciones**

El selector de arriba sigue el circuito del trabajo: **Por hacer → Cartas pendientes → Enviadas**, y además **Todas**. Al entrar, aparece **Por hacer**.

- **Por hacer**: los contratos a los que toca revisar el alquiler. Para cada inmueble, el contrato más reciente, si está vigente (sin fecha de fin) y la revisión está próxima o ya ha pasado. Sigue **el mismo criterio que el aviso de revisión** de las demás pantallas: hasta el aniversario de la última revisión faltan, como mucho, los días de aviso de revisión de *Configuración*, o ya ha pasado. Aparecen:
  - la **próxima revisión** (la fecha en la que toca revisar de nuevo), con la etiqueta **Pasada** (roja) o **Próxima** (naranja);
  - la **fecha de inicio** del contrato, como referencia;
  - la **última revisión** registrada: día de efecto, %, incremento aplicado y alquiler nuevo.

  Los contratos que **nunca se han revisado** también aparecen: la última revisión queda vacía («—») y la fecha de inicio sirve de referencia. Las filas se ordenan por la próxima revisión, de la más antigua a la más reciente (primero las pasadas).
- **Cartas pendientes**: las revisiones con la carta por enviar (sin fecha de envío y con un incremento distinto de 0 €).
- **Enviadas**: las revisiones con fecha de envío. La columna de la carta muestra la fecha de envío; las filas se ordenan por esa fecha, la más reciente primero.
- **Todas**: todas las revisiones, incluidas las enviadas y las de 0 €.

En *Cartas pendientes* y *Todas*, las filas se ordenan por el día de efecto y, dentro del mismo día, por los apellidos y el nombre del primer inquilino. En la columna del porcentaje aparece el valor que has introducido; si no hay ninguno, aparece el porcentaje efectivo en gris. El icono de la primera columna abre las revisiones de ese contrato, que es donde se pueden modificar. Ninguna opción escribe nada en la base de datos. El botón **Exportar** de arriba abre un menú con dos opciones, ambas sobre las filas que se ven (en *Por hacer* no aparece): **Guardar los datos en un archivo…** (eliges el formato y dónde guardarlo) y **Actualizar los datos de las cartas** (ver más abajo).

**Inquilinos**

Escribe un nombre o un apellido (o un fragmento): se busca en el nombre y los apellidos de los dos inquilinos del contrato, sin distinguir mayúsculas ni acentos. Con más de una palabra, tienen que estar todas. Funciona en todas las opciones. La cruz a la derecha del campo borra la búsqueda.

**Rango de fechas**

- **Desde** y **Hasta** filtran por el **día de efecto** de la revisión; en *Por hacer*, por la fecha de la **próxima revisión**. Los dos días están incluidos y cada uno es opcional.
- Al elegir **Enviadas**, el rango pasa a ser del primer día del mes actual al último del mes que viene. Puedes cambiarlo o borrarlo.
- **Este mes** y **Mes que viene** rellenan el rango con el primer y el último día del mes. **Borrar el rango** lo vacía.
- Si *Hasta* es anterior a *Desde*, el campo lo marca en rojo y el rango no se aplica hasta que lo corrijas.

**Preparar recordatorios por lotes**

Puedes usar los filtros para preparar recordatorios (un correo, un mensaje, una llamada) por lotes. Por ejemplo:
- **Por hacer** + **Mes que viene**: los contratos que habrá que revisar el mes que viene.
- **Enviadas** con **Desde** = hoy: las revisiones ya comunicadas que todavía no han entrado en vigor.

La aplicación **no guarda** que un recordatorio se haya enviado: solo guarda la fecha de envío de la carta de cada revisión. Por eso, lleva tú el control de los lotes (por ejemplo, anota el rango de fechas que ya has avisado) para no enviar dos veces el mismo recordatorio.

**Actualizar los datos de las cartas**

La opción **Exportar → Actualizar los datos de las cartas** guarda las filas que se ven en un archivo fijo, `~/Lloguers/cartes/revisions.ods` (o `.xlsx` o `.csv`, según el formato elegido en *Configuración → Cartas*), y sustituye el de la exportación anterior. No pide nada: al terminar, un mensaje indica de cuántas cartas se han actualizado los datos. Las columnas tienen nombres fijos (los mismos de la vista `v_revisions_lloguer`) y cada fecha e importe lleva también una versión de texto acabada en `_text`, lista para la carta. Si cambias el formato en *Configuración*, hay que volver a crear el origen de datos de LibreOffice, porque apunta al archivo del otro formato.

Si el archivo está abierto en otra aplicación (por ejemplo, Calc), la aplicación no lo toca y avisa: ciérralo y vuelve a intentarlo. Si Calc se ha cerrado mal y el aviso continúa, borra el archivo oculto `.~lock.revisions.ods#` de la carpeta `cartes`.

**Preparar las cartas con LibreOffice**

- Los datos de las cartas están disponibles en una vista de la base de datos, `v_cartes_pendents`, que LibreOffice puede leer directamente. Contiene las cartas pendientes y los datos de la revisión, de los dos inquilinos y del inmueble.
- Cada dato aparece en dos versiones: la **original** (para ordenar o calcular) y otra de **texto**, cuyo nombre termina en `_text`, ya con el formato de la carta (fechas como `05/03/2025` e importes como `1.095,48`, sin el símbolo del euro). Para la carta, lo más cómodo es utilizar las versiones `_text`.
- También hay un campo con los nombres de los inquilinos ya unidos (por ejemplo, «Anna Puig y Joan Mas»).
- La vista es de solo lectura. Marcar una carta como enviada se hace siempre desde la aplicación; al hacerlo, desaparece de esta vista.
- La conexión de LibreOffice es directa y requiere un controlador ODBC o JDBC para SQLite, que debe configurarse en LibreOffice.

### 4. Documentos del contrato

- Las cartas adjuntadas aparecen en la lista de documentos del contrato, con el comentario «Carta de la revisión del…» y la fecha de envío en la columna de fecha.
- Desde aquí solo se pueden visualizar y eliminar. Se añaden desde el clip de la revisión, no desde esta pantalla.

### 5. Listas y avisos

- La etiqueta **Carta pendiente** aparece en la lista de contratos de un inmueble y en la pantalla *Contratos*. También se muestra una línea en la barra naranja de edición del contrato y cuenta para la etiqueta *Contratos con avisos* de la lista de inmuebles.
- También aparece en los contratos cerrados. Desaparece cuando la revisión tiene fecha de envío o cuando se elimina.

### El proceso, en cinco pasos

1. El aviso de revisión (o la opción **Por hacer** de la lista global) te indica que toca revisar el alquiler de un contrato.
2. Abres el contrato, pulsas **Revisiones del alquiler**, introduces el porcentaje (o el incremento) y guardas. La carta queda pendiente.
3. Consultas las cartas pendientes en la lista global (opción **Cartas pendientes**) y preparas la carta con LibreOffice.
4. Envías la carta.
5. Vuelves a la revisión, introduces la fecha de envío y guardas. Si quieres, adjuntas una copia con el clip.