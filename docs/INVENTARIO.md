# Inventario de GM-Activos

> Estado: **Fase 2 implementada**. El inventario es la fuente única de verdad de
> los equipos del canal y se comparte con Programmer y Requirements de GM Citytv.

## 1. Los 9 campos del equipo

| Campo | Implementación |
|---|---|
| Placa | `placa` + `placaClave` única. Se puede escanear con lector de código de barras. |
| Categoría | `categoriaId` → colección `EquipmentCategory`, CRUD en **Catalogs**. |
| Subcategoría | `subcategoriaId` → colección `EquipmentSubcategory`; opcional si la categoría no tiene subcategorías. |
| Estado | Persistido `Activo` / `Inactivo` + motivo `Mantenimiento`, `Protegido` o `Baja`. |
| Ubicación | `ubicacionId` → colección `EquipmentLocation`, CRUD en **Catalogs**. |
| Hoja de vida | `hojaDeVida` append-only, ordenada ascendentemente en la UI. |
| Imagen | **Genérica por categoría o subcategoría.** El equipo no guarda imagen propia; hereda la de su subcategoría o categoría. |
| Descripción | **Heredada de la subcategoría** (o de la categoría). El equipo no guarda descripción propia. |
| Observaciones | Lista con autor y fecha; CRUD desde la ficha. |
| Restricción | Tarjetas con autor y fecha, se agregan y se eliminan una por una. Se muestran al solicitar el equipo (GM Citytv) y al asignarlo (Assignments). |

### 1.1 Jerarquía de catálogos

```
Categoría
└── Subcategoría (opcional)
    └── Equipo
```

- Una subcategoría pertenece a una sola categoría.
- Si la categoría tiene subcategorías activas, el alta/edición del equipo exige
  elegir una.
- Si la categoría no tiene subcategorías, el equipo se crea solo con categoría.
- La **descripción técnica de una subcategoría es obligatoria** y se escribe una
  sola vez en Catalogs; todos sus equipos la heredan.
- En **New Equipment** las subcategorías se muestran como tarjetas con su imagen
  genérica. Al elegir una categoría aparece la opción **+ Agregar subcategoría**,
  que permite crearla con nombre, descripción e imagen sin salir del alta.
- Borrar una categoría con subcategorías o equipos está bloqueado; se desactiva.
- Borrar una subcategoría con equipos está bloqueado; se desactiva.

### 1.2 Imágenes genéricas

- Se sube **una imagen y una miniatura por categoría** y **una por subcategoría**.
- El equipo hereda en este orden: **subcategoría → categoría → placeholder**.
- No existe carga de imagen por equipo: se eliminó del formulario y del modelo.
- Cambiar la imagen de una categoría/subcategoría actualiza todos sus equipos por
  herencia y emite `equipment:changed`; no se escribe historial por equipo.
- La migración `npm run migrate:equipment-images` copia una imagen de referencia a
  la categoría (si no tenía) y elimina las imágenes guardadas en equipos.

### 1.3 Descripción técnica heredada

La descripción es una sola por subcategoría, igual que la imagen:

- Se edita en **Catalogs → Subcategorías** (campo obligatorio) y, si la categoría
  no tiene subcategorías, en **Catalogs → Categorías** (opcional).
- El alta y la edición del equipo ya no piden descripción: muestran la que
  heredará y avisan dónde se cambia.
- Precedencia al mostrarla: **subcategoría → categoría → texto legado del
  equipo**. El último nivel solo existe para que los registros anteriores sigan
  mostrando algo mientras se completa el catálogo.
- Cambiar la descripción de una subcategoría o categoría actualiza de inmediato a
  todos sus equipos (evento `equipment:changed`); no se escribe nada en cada
  equipo ni se agrega historial por equipo.
- El contrato de la API no cambia: `GET /api/equipment…` sigue devolviendo
  `descripcion`, ya resuelta, para GM Citytv (Programmer y Requirements).
- El buscador de inventario y el de disponibilidad encuentran equipos por el
  texto de la subcategoría o de la categoría, además de placa y textos propios.
- No hay migración destructiva: el campo `Equipment.descripcion` queda como
  legado y no se escribe desde la interfaz.

## 2. Estados

```
Activo   → Disponible | Asignado (reserva activa o Assignment/custodia)
Inactivo → Mantenimiento | Protegido | Baja | Novedad
```

- **Disponible** significa que el equipo está activo, sin custodia y sin una
  reserva que cubra la franja consultada.
- **Asignado** se deriva de una reserva o de una **Assignment activa**
  (`Equipment.custodiaActivaId`). La custodia es un bloqueo duro e independiente
  de la fecha: el equipo no puede reservarse en otro `Programmer`/`Requirement`
  hasta que un almacenista lo descargue.
- La API expone además `estadoOperativo` y `custodia` para que el inventario
  muestre **Activo / Asignado** con el trabajador y el código.
- Un equipo **Protegido** existe pero no se puede asignar hasta activarlo.
- Un equipo en **Mantenimiento** no se puede asignar.
- **Novedad** es el estado de un caso especial abierto desde una descarga; solo
  se cierra desde **Assignments → Cases** o resolviendo la novedad vinculada
  (indicando si el equipo vuelve a Disponible o pasa a Baja). La lista de casos se filtra por
  estado, tipo, origin, resultado y rango de fecha reportada, además de buscar
  en un campo específico (placa, trabajador, origin, descripción o notas).
- **Baja** es terminal y conserva todo el registro y su hoja de vida.
- No se puede inactivar un equipo con reservas o custodia activas: primero se
  liberan o se descargan.

## 3. Regla de los selectores de Programmer y Requirements

Los selectores muestran **solo equipos disponibles** para la fecha y hora del
evento. El backend devuelve además un resumen simple:

> 5 equipos totales · 2 inactivos · 3 disponibles
> (si hay reservas: “1 reservado en esta franja”)

El endpoint `GET /api/equipment/disponibilidad` devuelve únicamente equipos
disponibles por defecto. La pantalla de gestión **Inventory** sí muestra todos
los estados.

## 4. Endpoints principales

| Método | Ruta | Uso |
|---|---|---|
| GET | `/api/equipment` | Listado de gestión (todos los estados) |
| GET | `/api/equipment/verificar-placa?placa=…&excluirId=…` | Comprueba en vivo si la placa ya existe |
| GET | `/api/equipment/resumen` | Conteos para dashboard |
| GET | `/api/equipment/disponibilidad` | Solo disponibles + resumen por franja |
| GET | `/api/equipment/:id` | Ficha completa con hoja de vida |
| GET | `/api/equipment/:id/imagen?size=thumb\|full` | Imagen genérica heredada |
| POST/PUT | `/api/equipment` / `/:id` | Alta/edición (sin imagen de equipo) |
| PATCH | `/api/equipment/:id/estado` | Cambio de estado validado |
| POST/PUT/DELETE | `/api/equipment/:id/observaciones…` | CRUD observaciones |
| POST/PUT/DELETE | `/api/equipment/:id/restricciones…` | CRUD restricciones |
| POST/PATCH | `/api/equipment/:id/mantenimientos…` | Iniciar/finalizar mantenimiento |
| POST | `/api/equipment/:id/mantenimientos/:mid/pasos` | Registrar paso de bitácora (recalcula progreso) |
| PUT/DELETE | `/api/equipment/:id/mantenimientos/:mid/pasos/:pid` | Editar/eliminar paso e imágenes |
| GET/POST/PUT/DELETE | `/api/equipment/:id/mantenimientos/:mid/adjuntos…` | Adjuntos del mantenimiento |
| GET | `/api/equipment/:id/mantenimientos/:mid/adjuntos/:aid/archivo` | Archivo del adjunto (público) |
| PATCH | `/api/equipment/:id/mantenimientos/:mid/seguimiento` | Cerrar seguimiento |
| POST | `/api/equipment/:id/mantenimientos/:mid/seguimiento/notas` | Anotación de seguimiento |
| GET | `/api/equipment/seguimientos` | Seguimientos pendientes para Monitoring |
| CRUD | `/api/equipment-categories` | Categorías + imagen genérica |
| GET/DELETE | `/api/equipment-categories/:id/imagen` | Ver/quitar imagen de categoría |
| CRUD | `/api/equipment-subcategories` | Subcategorías + imagen genérica |
| GET/DELETE | `/api/equipment-subcategories/:id/imagen` | Ver/quitar imagen de subcategoría |
| CRUD | `/api/equipment-locations` | Ubicaciones |
| GET | `/api/equipment-assignments` | Reservas por requerimiento |
| PATCH | `/api/equipment-assignments/:id/liberar` | Liberación manual |
| GET/POST | `/api/assignments…` | Assignments: listado, elegibles, creación, aceptación, descarga y anulación |
| GET/POST/PATCH | `/api/equipment-incidents…` | Casos especiales de equipos |

## 5. Reservas

- Una reserva siempre es de una **placa concreta** y una **franja concreta**.
- Se crean al aprobar un `Programmer` o un `Requirement`.
- Se liberan al rechazar, reabrir por cambios logísticos o eliminar el origin.
  Quedan como `Liberada` con `motivoLiberacion`; una reserva que respalda una
  custodia vigente no se libera.
- El servicio de reservas es compartido y global: no se puede aprobar el mismo
  equipo dos veces en franjas que se crucen, sin importar el origen.
- Si falla una reserva múltiple, se liberan las creadas en esa operación.

## 5.1 Assignments y custodia

- Una Assignment asocia un trabajador de nómina a un origin y a una o varias
  placas reservadas de ese origin.
- Al crearla, cada equipo queda **Activo / Asignado** con
  `custodiaActivaId`; las reservas de otros orígenes y los selectores de
  disponibilidad lo rechazan.
- Antes de confirmar, el almacenista puede **Agregar equipos** no solicitados
  en el origin. Deben estar Activos y sin custodia; la línea queda marcada como
  **Equipo adicional** en el `Programmer`/`Requirement`, con historial y
  revisión incrementada.
- Si la Assignment ya fue aceptada, agregar equipos la reabre a **Pendiente** y
  reinicia la aceptación; se debe confirmar de nuevo.
- La carga se registra a nombre del almacenista o del trabajador con su cédula
  y PIN de 4 dígitos (inicial `0000`), junto con la revisión física. El PIN se
  configura desde la ficha del trabajador en GM Citytv. El cierre solo lo hace
  un almacenista y cierra toda la Assignment.
- Cierre sin novedad: se libera la reserva y el equipo vuelve a
  **Activo / Disponible**.
- Cierre con novedad: se crea una novedad en el grupo del trabajador y cada
  equipo afectado pasa a **Mantenimiento con seguimiento** o a un **caso
  especial** (`Inactivo/Novedad`). Ambos quedan no disponibles.
- Varios almacenistas pueden intervenir; la custodia guarda quién creó,
  confirmó, agregó equipos, cerró o anuló, con fecha y hora.
- Los **adicionales no inventariables** (insumos, materiales o consumibles) se
  registran aparte en `custodia.adicionales`. No son equipos, no consumen
  reservas, no se bloquean, no se devuelven y no generan mantenimiento.
- Un origin con custodia activa no se puede editar, rechazar, eliminar ni
  quitar el trabajador con custodia hasta descargar las Assignments.

## 5.2 Mantenimiento, adjuntos y seguimiento

- **Entrar o salir de mantenimiento solo ocurre por el proceso de Maintenance.**
  El cambio de estado genérico no permite `Inactivo:Mantenimiento`; el backend
  responde `409`. Un equipo nuevo solo puede crearse como Protegido.
- El **técnico** se toma de la sesión autenticada; el cliente no puede enviarlo
  ni editarlo.
- No se registran costo ni próximo mantenimiento. `costo` y `programadoPara`
  quedan como campos legados en Mongo, pero no se escriben ni se exponen.
- Cada mantenimiento registra:
  - **Progreso desde la bitácora:** cada paso guarda un avance acumulado
    manual de 0–100%. La barra de cada registro usa el % del último paso que
    tenga avance; sin pasos queda en 0% y al finalizar en 100%. Los pasos
    anteriores a este cambio (sin avance) mantienen el cálculo legado de 10%
    por paso con tope de 95%, y el progreso se recalcula también al leer para
    que esos mantenimientos no dependan de una nueva escritura.
  - **Bitácora de pasos** con texto, avance acumulado, autor, fecha y hora,
    numerados visualmente 1, 2, 3… Cualquier almacenista autorizado puede
    agregar pasos. La barra no se arrastra: solo se alimenta del avance de los
    pasos.
  - El listado de equipos expone `progresoMantenimiento` (0–100 o `null`) para
    pintar la barra de cada equipo sin cargar todo el detalle.
  - Cada paso se puede **editar o eliminar**; al eliminarlo también se borran
    sus imágenes.
  - Cada paso acepta hasta **5 imágenes** de máximo **4 MB**, con agregar,
    renombrar, reemplazar, previsualizar y eliminar. Se muestran como ramas del
    paso en la línea de tiempo.
  - **Iniciado por** y **finalizado por**, para permitir el relevo entre
    almacenistas.
- **Reingreso a mantenimiento:** un equipo solo puede volver a mantenimiento si
  el anterior terminó como `Disponible` (no aplica para `Baja`). Cada reingreso
  crea un registro nuevo con su propio `_id`, bitácora, seguimiento, adjuntos y
  progreso; el anterior queda `Finalizado` y conserva su bitácora dentro de la
  línea de tiempo. Solo puede existir un mantenimiento `En proceso` por equipo.
- Cada mantenimiento acepta hasta **5 adjuntos** de máximo **4 MB** (imágenes,
  PDF, Word, Excel, PowerPoint, TXT, CSV o ZIP). Se guardan en
  `EquipmentMaintenanceAttachment`, no dentro del documento del equipo.
- Los adjuntos se pueden agregar, renombrar, reemplazar, previsualizar,
  descargar y eliminar.
- El **seguimiento** es opcional, tiene fecha de inicio y estado `Pendiente`.
  Se cierra con una nota y deja de aparecer en Monitoring.
- Si el mantenimiento termina en `Baja`, el seguimiento se cierra
  automáticamente con la nota “Equipo dado de baja”.
- Los mantenimientos antiguos sin progreso, pasos, seguimiento ni adjuntos se
  siguen mostrando con valores por defecto.

### 5.3 Pantallas de Maintenance

- **Maintenance** (`/equipment/maintenance`): iniciar mantenimiento y listado de
  equipos en mantenimiento.
- **Activos** (`/equipment/maintenance/activos`): estado del equipo, del
  mantenimiento y del seguimiento; evidencias, bitácora, línea de tiempo y
  acciones de cierre. El listado de equipos en mantenimiento muestra la barra
  de progreso debajo de cada equipo, y al hacer clic en el equipo se expande o
  se oculta todo el detalle. Cada registro de la línea de tiempo muestra además
  su propia barra de progreso al final y se puede colapsar o expandir desde su
  punto o su encabezado. El encabezado muestra la fecha de inicio y la cantidad
  de pasos. La sección **Bitácora del mantenimiento en curso** corresponde solo
  al mantenimiento abierto; las bitácoras históricas quedan dentro de cada
  registro de la línea de tiempo.
- **Monitoring** (`/equipment/maintenance/monitoring`): seguimientos activos y
  anotaciones firmadas con autor, fecha y hora.

El listado de Maintenance abre cada equipo en
`/equipment/maintenance/activos?equipo=ID`.

### 5.4 Pausa justificada y estancamiento

Cada mantenimiento guarda `responsable { id, nombre, desde }` y `pausa { nota,
por, porId, el, renuevaEn }`.

- **Vencimiento**: `iniciadoEn + 5 días`; crítico a los 2 días siguientes.
- **Estancado**: 48 h sin paso ni pausa justificada. El serializado expone
  `operacionMantenimiento { venceEn, horasAbiertas, horasVencidas,
  horasSinAvance, severidad, estancado }`.
- **Pausa justificada** (`POST /api/equipment/:id/mantenimientos/:mid/pausa`):
  exige nota, registra autor y fecha, actualiza el responsable y renueva la
  ventana 48 h. No cierra el mantenimiento.
- **R3**: `OPS_UMBRAL_WIP` mantenimientos en proceso del mismo almacenista
  generan aviso (o 409 `WIP_MANTENIMIENTO` con `OPS_MODO_WIP=bloqueo`).
- **Cierre por relevo**: quien recibe el turno puede finalizar el mantenimiento
  aunque lo haya iniciado otro; el registro conserva ambos nombres.

En **Activos** cada mantenimiento en proceso muestra el badge de severidad, el
responsable y el botón **Justificar pausa**. En **Monitoring** el badge indica
el vencimiento del seguimiento.

## 6. Acceso

- **Almacenista**: único rol con acceso a GM-Activos (todo el sistema). Los roles
  gestores de GM Citytv son rechazados por el login. Ver las decisiones D-032 y
  D-045; una cuenta con la grafía heredada del rol se corrige con
  `npm run migrate:almacen-role` en GM-RestApi.
- Las lecturas de inventario son abiertas; las escrituras validan el usuario en
  la base de datos (`requireInventoryAccess`).
- Aprobar requerimientos y liberar reservas sigue siendo exclusivo de gestores
  (`requireGestor`) y ocurre en GM Citytv.
