# Assignments — carga, cierre y equipos adicionales

> Estado: **implementación base**. Una Assignment es la custodia de uno o más
> equipos entregados a un trabajador para un `Programmer` o un `Requirement`
> aprobado/agendado. Es distinta de una reserva (`EquipmentAssignment`): la
> reserva bloquea una franja; la custodia bloquea el equipo hasta el cierre.
>
> En la interfaz el cierre de la custodia se llama **Cerrar**. Las rutas y los
> campos internos conservan el nombre `descargar`/`descarga`.

## 1. Flujo operativo

1. El administrador de GM Citytv aprueba/agenda un `Programmer` o `Requirement`
   con personal y equipos. Al aprobar se crean las reservas.
2. En GM-Activos → **Assignments → New**, el almacenista elige el origin, el
   trabajador y los equipos reservados que aún no tienen custodia.
   **Assignments → Current** abre **sin filtro de fecha**, mostrando todas las
   custodias vigentes. El calendario y **Hoy** acotan por la fecha del evento y
   **Todos** quita el filtro. El selector de **Evento** muestra los eventos con
   Assignments de la fecha elegida o de todas las fechas si no hay filtro.
3. Al crear la Assignment, el equipo queda **Activo / Asignado** y bloqueado
   para cualquier otro `Programmer`/`Requirement`, sin importar la fecha.
4. Antes de confirmar la entrega, el almacenista puede **Agregar equipos** que
   el trabajador necesita y que no fueron solicitados en el origin. El selector
   filtra por búsqueda, **categoría**, **subcategoría**, **ubicación** y
   **disponibilidad** (disponibles, en custodia o reservados), igual que el
   inventario. La Assignment sigue **Pendiente** y el origin se actualiza con
   la línea marcada como **Equipo adicional** y su historial.
5. El trabajador revisa físicamente los equipos y la entrega se registra de una
   de estas formas:
   - **Almacenista:** el almacenista de la sesión confirma la recepción a su
     nombre.
   - **Cédula + PIN:** el almacenista captura la cédula del trabajador y su PIN
     de 4 dígitos. El PIN inicial de todos es `0000`.
   - **App móvil:** opción visible pero pendiente de vincularse; todavía no
     registra aceptaciones.
6. Si el trabajador ya había aceptado y necesita más equipos, **Agregar
   equipos** reabre la Assignment: vuelve a **Pendiente**, se reinicia la
   aceptación y se debe confirmar de nuevo con el almacenista o con cédula y
   PIN.
7. En el cierre, cada equipo se muestra con su imagen; un almacenista revisa
   todos los equipos y registra:
   - **Sin novedad:** el equipo vuelve a **Activo / Disponible**.
   - **Con novedad:** se crea la novedad y cada equipo afectado pasa a
     **Mantenimiento con seguimiento** o **Caso especial** (Novedad).
8. El cierre finaliza la Assignment completa. No hay cierre parcial.

## 2. Estados

```
Custodia:
  Pendiente --aceptar(almacenista | cédula + PIN)--> Activa
  Pendiente --agregar equipos--> Pendiente
  Activa    --agregar equipos--> Pendiente (reabre y reinicia aceptación)
  Pendiente --anular(motivo)--> Anulada
  Activa    --cerrar(...)----> Cerrada

Equipo:
  Activo + custodiaActivaId != null  -> Activo / Asignado
  Activo sin custodia/reserva        -> Activo / Disponible
  Inactivo + Mantenimiento           -> no disponible
  Inactivo + Novedad                 -> no disponible (caso especial)
```

`Equipment.estado` sigue siendo `Activo`/`Inactivo`. `Equipment.custodiaActivaId`
es el bloqueo persistente y la API expone `estadoOperativo` (`Asignado`,
`Disponible`, `Mantenimiento`, `Protegido`, `Baja`, `Novedad`).

## 3. Aceptación de la entrega

La aceptación ya no usa el código temporal `123`. Al confirmar la entrega, el
almacenista elige cómo se registra la recepción:

| Opción | Quién recibe | Datos que se piden |
|---|---|---|
| **Recibe el almacenista** (por defecto) | Usuario de la sesión | Ninguno |
| **Cédula + PIN** | Trabajador asignado a la Assignment | Cédula y PIN de 4 dígitos |
| **App móvil** | Trabajador desde su dispositivo | Pendiente de vincularse |

- El PIN se guarda en `Payroll.pin`, uno por trabajador, y **no** se expone en
  los listados de nómina. Los registros antiguos sin PIN usan `0000` como
  respaldo. Se configura desde **GM Citytv → Payroll → Manager**, en la ficha
  del trabajador, campo **PIN de equipos**; solo la ficha individual
  (`GET /api/payroll/:id`) lo devuelve para poder editarlo.
- La cédula se toma de `Payroll.cc` y se compara solo por dígitos: se toleran
  puntos, espacios y guiones.
- `aceptacion.registradaPor` guarda al receptor real: el almacenista o el
  trabajador. `aceptacion.capturadaPor` guarda al almacenista que digitó la
  aceptación. `aceptacion.cedulaVerificada` es solo un indicador de auditoría;
  la cédula y el PIN nunca se persisten en la Assignment.
- Con cédula o PIN incorrectos se acumulan intentos. Tras 5 fallos la
  verificación queda bloqueada y el almacenista puede reiniciarla desde el
  detalle. Los errores de formato o de nómina no consumen intentos.
- La opción **App móvil** aparece deshabilitada. El backend responde `409` si
  se intenta forzar una aceptación por app antes de implementar la
  autenticación de trabajadores.
- `GET /api/assignments/config` devuelve los métodos disponibles y el máximo de
  intentos, sin código ni PIN.
- Las aceptaciones antiguas conservan `metodo: "temporal"` y se muestran como
  registro histórico.

## 4. Endpoints

| Método | Ruta | Uso |
|---|---|---|
| GET | `/api/assignments` | Listado paginado + resumen; acepta `estado`, `origenTipo`, `evento`, `q`, `desde` y `hasta` (`YYYY-MM-DD`) |
| GET | `/api/assignments/eventos` | Eventos con Assignments para la fecha (`desde`, `hasta`) |
| GET | `/api/assignments/config` | Métodos de aceptación disponibles y máximo de intentos |
| GET | `/api/assignments/elegibles` | Origins aprobados/agendados |
| GET | `/api/assignments/elegibles/:origenTipo/:origenId` | Trabajadores y equipos del origin |
| GET | `/api/assignments/:id` | Detalle + historial |
| GET | `/api/assignments/:id/equipos-disponibles` | Equipos para agregar (`q`, `categoriaId`, `subcategoriaId`, `ubicacionId`, `limit`) |
| POST | `/api/assignments` | Crear Assignment pendiente |
| POST | `/api/assignments/:id/equipos` | Agregar equipos, registrar en el origin y reabrir si estaba activa |
| POST | `/api/assignments/:id/adicionales` | Registrar un adicional no inventariable (`descripcion` opcional, `cantidad`) |
| DELETE | `/api/assignments/:id/adicionales/:adicionalId` | Quitar un adicional mientras la Assignment siga pendiente o activa |
| POST | `/api/assignments/:id/aceptar` | Confirmar entrega con `metodo` `almacenista` o `cedula_pin`; para el segundo, `cedula` y `pin` |
| POST | `/api/assignments/:id/reintentar-verificacion` | Reiniciar intentos |
| POST | `/api/assignments/:id/descargar` | Cerrar con revisión física |
| POST | `/api/assignments/:id/anular` | Anular una pendiente |
| GET | `/api/equipment-incidents` | Casos especiales; acepta `estado`, `q`, `campo` (`placa`, `trabajador`, `origen`, `descripcion`, `notas`), `tipo`, `origenTipo`, `resultado`, `desde` y `hasta` sobre la fecha reportada |
| GET | `/api/equipment-incidents/:id` | Detalle del caso |
| POST | `/api/equipment-incidents/:id/notas` | Nota de seguimiento |
| PATCH | `/api/equipment-incidents/:id/cerrar` | Cerrar como Disponible/Baja y resolver la novedad vinculada si era el último caso |
| PUT | `/api/novelties/:id/resolve` | Resolver la novedad; con casos abiertos exige `solucion.resultadoEquipo` y los cierra |

Lecturas: `requireInventoryAccess`. Escrituras: `requireAlmacen` (solo almacén).

## 5. Reglas de integridad

- Un equipo con `custodiaActivaId` no se puede reservar en otro origin, aunque
  la franja no se cruce.
- Un origin con custodia activa no se puede editar, rechazar, eliminar ni
  quitar al trabajador con custodia.
- Un equipo con custodia no se puede inactivar ni pasar a mantenimiento.
- Solo se agregan equipos a una Assignment `Pendiente` o `Activa`. El equipo
  debe estar **Activo** y sin custodia. Una reserva activa del mismo origin se
  consume; una de otro origin rechaza la operación.
- El equipo adicional no crea una reserva nueva: la custodia ya lo bloquea.
  El `Programmer`/`Requirement` recibe la línea con la nota
  `Equipo adicional · Assignment <código>`, una entrada en su historial y un
  incremento de `Revision`/`revision`.
- Agregar equipos a una Assignment activa la reabre a `Pendiente`, reinicia la
  aceptación y exige confirmar de nuevo con el almacenista o con cédula y PIN.
- Una Assignment pendiente se anula mientras no tenga equipos entregados; una
  activa se cierra.
- El cierre libera la reserva del origin y el bloqueo del equipo.
- Una novedad crea un registro en las novedades del grupo del trabajador.
- El cierre con novedad vincula la novedad con cada caso especial creado
  (`novedadId`). La novedad y el caso se mantienen sincronizados:
  - Al resolver la novedad se exige `resultadoEquipo` (`Disponible` o `Baja`)
    cuando tiene casos abiertos; el backend cierra esos casos y actualiza el
    inventario. Una novedad puede agrupar varios casos de un mismo cierre; el
    resultado elegido se aplica a todos los casos abiertos vinculados.
  - Al cerrar el último caso especial desde **Cases**, la novedad vinculada se
    marca como **Solucionada** con el resultado aplicado.
- El mantenimiento con seguimiento aparece en Maintenance → Monitoring; el
  caso especial aparece en **Assignments → Cases**.
- Varios almacenistas pueden crear, confirmar, agregar equipos y cerrar; cada
  acción guarda nombre, id y fecha de la sesión.

### 5.1 Origin eliminado o editado en GM Citytv

Activos no mantiene una tabla espejo de `Programmer`/`Requirement`: los lee de
la base compartida y guarda referencias con instantáneas en la custodia, la
reserva y el caso.

- **Borrar con equipos entregados** (`EquipmentCustody` en `Pendiente` o
  `Activa`): se rechaza con `409` y `codigo: "ORIGEN_CON_CUSTODIA"`. La
  respuesta incluye las custodias que bloquean (`codigo`, `trabajadorNombre`).
- **Borrar sin equipos entregados**: se liberan las reservas activas
  (`Liberada`, con `motivoLiberacion`) y se conserva la custodia cerrada, el
  caso especial, el acta y el historial del equipo.
- **Editar un origin aprobado**: solo los cambios logísticos (fecha, horario,
  locación, personal o equipos) lo devuelven a `Pendiente` y liberan reservas.
  Los cambios de nombre, descripción, observación, solicitante, prioridad,
  programa o departamento conservan la aprobación y las reservas.
- **Editar un origin rechazado**: cualquier edición lo devuelve a `Pendiente`
  para una nueva revisión.
- **Respuesta de edición**: `impacto: { reabierta, reservasLiberadas }`. Las
  pantallas de GM Citytv lo usan para advertir si se perdió la aprobación.
- **Instantáneas**: la custodia cerrada y el acta conservan los datos del
  momento; no se reescriben. La reserva activa sí actualiza `origenCodigo` y
  `origenNombre` si el origin se corrige sin reabrirse.

La liberación de reservas no borra el registro: lo deja como `Liberada` para
explicar por qué el equipo estuvo comprometido. Una reserva que respalda una
custodia vigente nunca se libera.

### 5.2 Adicionales no inventariables

Una Assignment puede llevar insumos o materiales que **no pertenecen al
inventario** (baterías, cinta, telas, cables, cuarzos, etc.). Son una constancia
de entrega, no un equipo en custodia:

- Viven en `custodia.adicionales`, separados de `custodia.equipos`.
- `descripcion` es opcional (máximo 200 caracteres); `cantidad` es obligatoria,
  entera y entre 1 y 999.
- Se agregan **uno por uno** con `POST /api/assignments/:id/adicionales` y se
  quitan con `DELETE /api/assignments/:id/adicionales/:adicionalId`.
- Solo se permiten mientras la Assignment está `Pendiente` o `Activa` y no
  tiene un cierre en proceso. Después de `Cerrada` o `Anulada` son de lectura.
- Máximo 50 líneas por Assignment.
- **No** crean reservas, **no** bloquean equipos, **no** modifican
  disponibilidad, **no** se devuelven, **no** generan mantenimiento ni casos y
  **no** se registran en el `Programmer`/`Requirement`.
- Agregar o quitar un adicional de una Assignment ya aceptada no cambia la
  aceptación ni la reabre.
- Cada alta y cada retiro dejan un evento en el historial de la custodia.
- El serializador incluye `adicionales: [{ id, descripcion, cantidad,
  entregadoEn, entregadoPor, entregadoPorId }]`.
- Una Assignment puede cerrarse sin revisar los adicionales: no se devuelven.



- `GET /api/assignments?trabajadorId=...` y `GET /api/assignments/:id`.
- `POST /api/assignments/:id/aceptar` con `aceptacion.metodo = "app"` quedará
  reservado para cuando la app tenga autenticación de trabajadores; hoy el
  backend responde `409` y la UI muestra la opción deshabilitada.
- La aceptación actual por **cédula + PIN** ya valida al trabajador asignado
  contra `Payroll.cc` y `Payroll.pin`. Al agregar equipos a una Assignment
  activa, la aceptación vuelve a `Pendiente` y se debe confirmar otra vez.
- Eventos de socket `assignment:changed` y `equipment-incident:changed` con
  `trabajadorId`.
- El push (FCM/APNs) y el registro de dispositivos se integrarán en la app; no
  se implementan en esta fase.

## 7. WhatsApp

No se implementa en esta fase. Es técnicamente posible con Meta WhatsApp Cloud
API (oficial, requiere número/plantilla/token/costo) o con WhatsApp Web/Baileys
(no oficial, riesgo de bloqueo). La decisión actual es usar la app móvil con
push. Cuando se retome, se agregará la configuración del número remitente y el
proveedor sin cambiar el contrato de la Assignment.

## 8. Relevo de turno, vencimientos y cierre por relevo

La Assignment ahora forma parte del control operativo de **Operaciones** (ver
[`OPERACIONES.md`](OPERACIONES.md)).

- **Responsable actual**: `responsable { id, nombre, desde }`. Nace con quien crea
  la custodia y se transfiere al recibir un acta de turno.
- **Antigüedad y vencimiento**: `operacion { venceEn, horasAbiertas,
  horasVencidas, severidad }` se calcula al leer. Una custodia Activa vence al
  final del día del evento + 12 h (Pendiente: + 2 h); sin fecha de evento,
  Activa a las 48 h y Pendiente a las 24 h desde `creadaEn`.
- **Relevos**: `relevos[]` guarda de quién a quién, el acta y la fecha. El
  historial agrega una entrada `relevo`.
- **Cierre por relevo**: cualquier almacenista puede cerrar una custodia. Si no
  es el responsable actual, `descarga.porRelevo = true` y el historial conserva
  creador, responsable y firmante.
- **R1**: un trabajador con una custodia vencida no recibe equipos nuevos hasta
  cerrarla. Responde `409` con `codigo: "CIERRES_PENDIENTES"` y `bloqueo.items`.
  Un supervisor puede autorizar la excepción con
  `autorizacion: { usuario, password, motivo }`.
- **R2**: la carga alta del almacenista nunca bloquea; `/api/assignments`
  devuelve `avisoCarga` al crear y el tablero sugiere entregar el turno.
- **R6**: con `OPS_MODO_RECEPCION=bloqueo`, un acta sin recibir impide crear
  Assignments después de la gracia configurada.

El listado expone `responsable`, `relevos`, `operacion` y `descarga.porRelevo`, y
la pantalla agrega las columnas **Responsable** y **Antigüedad**, los filtros
**Míos / Sin responsable / Vencidas** y el botón **Cerrar por relevo**.

## 9. Aviso en tiempo real de aprobación

![Aviso de aprobación](capturas/aviso-aprobacion.png)

Cuando GM Citytv aprueba un `Programmer` o un `Requirement`, el almacenista debe
enterarse de inmediato para empezar a alistar los equipos. El aviso es global:

- El backend emite `programmer:changed` / `requirements:changed` con
  `{ action: "decided", id, estado }`.
- `RequerimientoAprobadoWatcher` (montado en el shell, una sola vez) escucha
  ambos eventos y reacciona solo si el estado queda en **Aprobada** o
  **Agendado**.
- Consulta `GET /assignments/elegibles/:tipo/:id` y muestra un modal encima de
  cualquier página con código, nombre, estado, fecha, horario, personal y un
  mini listado de los equipos solicitados con su imagen, placa y descripción.
- **Preparar entrega** abre `/assignments/new` con el origen preseleccionado
  (`?origenTipo=…&origenId=…`); **Ahora no** lo descarta. Los avisos se acumulan
  en una cola (máximo 4) y se muestran de a uno.
- Deduplicación de 90 s para que el evento y el sondeo no generen dos modales.
- Red de seguridad: sondeo cada 2 minutos de los orígenes elegibles. Al abrir la
  aplicación se siembra la lista sin avisar, para no inundar la pantalla; si el
  socket estuvo caído, el siguiente sondeo recupera las aprobaciones nuevas.

Archivos: `src/Components/Operaciones/RequerimientoAprobadoWatcher.jsx`,
`RequerimientoAprobado.css` y `src/utils/requerimientoAlertas.js`.
