## Pantalla de Contratos
Esta pantalla muestra los contratos de todos los inmuebles, una fila por contrato.
- Los inmuebles aparecen en el mismo orden que en la pantalla **Inmuebles**.
- Dentro de cada inmueble, los contratos van del más reciente al más antiguo (por fecha de inicio).
- Si un inmueble todavía no tiene ningún contrato registrado, también se muestra, pero sin datos de contrato (excepto en la vista *Solo los vigentes*).

### Vistas
El control de la parte superior elige qué contratos de cada inmueble se muestran:
- **Más recientes + vigentes** (es la vista por defecto): los contratos vigentes y el más reciente de cada inmueble.
  - Si un inmueble no tiene ningún contrato vigente hoy, se muestra el contrato más reciente.
  - Si un inmueble tiene un contrato vigente y otro contrato con fecha de inicio futura, aparece dos veces: una fila por cada contrato.
- **Solo los más recientes**: una sola fila por inmueble, con el contrato cuya fecha de inicio es más reciente, aunque sea futuro o ya haya terminado.
- **Solo los vigentes**: solo los contratos vigentes. Los inmuebles que no tienen ninguno (porque todos han terminado o porque no tienen contratos) no aparecen.
- **Todos**: todos los contratos de todos los inmuebles, también los ya terminados.

Un contrato es **vigente** si no tiene fecha de fin, o si la fecha de fin es de hoy o posterior. También cuentan los contratos que todavía no han empezado.

La vista elegida se recuerda mientras la aplicación está abierta, aunque cambies de pantalla. Al volver a abrir la aplicación, se vuelve a la vista por defecto.

### Diferencias con la pantalla de inmuebles
En la pantalla **Inmuebles** se muestra una sola fila por inmueble, con el contrato cuya fecha de inicio es más reciente, independientemente de si está vigente o no. Es lo mismo que la vista *Solo los más recientes* de esta pantalla.

### ¿Qué puedes hacer en esta pantalla?
- **Elegir la vista** con el control de la parte superior.
- **Aplicar y quitar filtros** para reducir el número de contratos que se muestran. Los filtros se aplican sobre la vista elegida; el botón para limpiar los filtros no cambia la vista.
- **Editar un contrato** mediante el botón del lápiz de la primera columna.
- **Acceder a varias acciones** mediante el botón de los tres puntos (`...`) de la última columna:
  - Editar el contrato.
  - Revisar el alquiler.
  - Consultar los documentos del contrato.
  - Añadir un contrato nuevo.
  - Editar el inmueble.
  - Eliminar el contrato.
- **Exportar los contratos visibles** en la pantalla (según la vista y los filtros), con todos los datos de los contratos, de los inquilinos y de los inmuebles. Puedes elegir el formato de exportación: CSV, OpenDocument o Excel.
