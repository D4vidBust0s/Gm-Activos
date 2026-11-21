# Assignments — carga y descarga de equipos

> Estado: **implementación base**. Una Assignment es la custodia de uno o más
> equipos entregados a un trabajador para un `Programmer` o un `Requirement`
> aprobado/agendado. Es distinta de una reserva (`EquipmentAssignment`): la
> reserva bloquea una franja; la custodia bloquea el equipo hasta la descarga.

## 1. Flujo operativo

1. El administrador de GM Citytv aprueba/agenda un `Programmer` o `Requirement`
   con personal y equipos. Al aprobar se crean las reservas.
2. En GM-Activos → **Assignments → New**, el almacenista elige el origin, el
   trabajador y los equipos reservados que aún no tienen custodia.
   **Assignments → Current** abre filtrado por la fecha del evento (calendario);
   con **Todos** se quita el filtro de fecha. El selector de **Evento** solo
   muestra los eventos con Assignments para esa fecha.
3. Al crear la Assignment, el equipo queda **Activo / Asignado** y bloqueado
   para cualquier otro `Programmer`/`Requirement`, sin importar la fecha.
4. El trabajador revisa físicamente los equipos y el almacenista confirma la
   entrega con el **código temporal `123`** (fase de pruebas).
5. En la descarga, cada equipo se muestra con su imagen; un almacenista revisa
   todos los equipos y registra:
   - **Sin novedad:** el equipo vuelve a **Activo / Disponible**.
   - **Con novedad:** se crea la novedad y cada equipo afectado pasa a
     **Mantenimiento con seguimiento** o **Caso especial** (Novedad).
6. La descarga cierra la Assignment completa. No hay descarga parcial.

## 2. Estados

```
Custodia:
  Pendiente --aceptar(123)--> Activa
  Pendiente --anular(motivo)--> Anulada
  Activa    --descargar(...)--> Cerrada

Equipo:
  Activo + custodiaActivaId != null  -> Activo / Asignado
  Activo sin custodia/reserva        -> Activo / Disponible
  Inactivo + Mantenimiento           -> no disponible
  Inactivo + Novedad                 -> no disponible (caso especial)
```

`Equipment.estado` sigue siendo `Activo`/`Inactivo`. `Equipment.custodiaActivaId`
es el bloqueo persistente y la API expone `estadoOperativo` (`Asignado`,
`Disponible`, `Mantenimiento`, `Protegido`, `Baja`, `Novedad`).

## 3. Código de aprobación temporal

- Código fijo **`123`** en `GM-RestApi/src/utils/assignmentRules.js`.
- No se lee de Rules ni de la base; es solo para pruebas mientras se construye
  la app móvil.
- La UI lo muestra con el sello **TEMPORAL**. `GET /api/assignments/config`
  devuelve el código vigente y `temporal: true`.
- `POST /api/assignments/:id/aceptar` exige `revisadoFisicamente: true` y el
  código. Tras 5 intentos fallidos se bloquea; el almacenista puede reiniciar
  los intentos.
- Cuando exista la app móvil se elimina este bloque y la aceptación pasa a ser
  autenticada desde el dispositivo del trabajador.

## 4. Endpoints

| Método | Ruta | Uso |
|---|---|---|
| GET | `/api/assignments` | Listado paginado + resumen; acepta `estado`, `origenTipo`, `evento`, `q`, `desde` y `hasta` (`YYYY-MM-DD`) |
| GET | `/api/assignments/eventos` | Eventos con Assignments para la fecha (`desde`, `hasta`) |
| GET | `/api/assignments/config` | Código temporal + aviso |
| GET | `/api/assignments/elegibles` | Origins aprobados/agendados |
| GET | `/api/assignments/elegibles/:origenTipo/:origenId` | Trabajadores y equipos del origin |
| GET | `/api/assignments/:id` | Detalle + historial |
| POST | `/api/assignments` | Crear Assignment pendiente |
| POST | `/api/assignments/:id/aceptar` | Confirmar entrega con `123` |
| POST | `/api/assignments/:id/reintentar-verificacion` | Reiniciar intentos |
| POST | `/api/assignments/:id/descargar` | Cerrar con revisión física |
| POST | `/api/assignments/:id/anular` | Anular una pendiente |
| GET | `/api/equipment-incidents` | Casos especiales |
| GET | `/api/equipment-incidents/:id` | Detalle del caso |
| POST | `/api/equipment-incidents/:id/notas` | Nota de seguimiento |
| PATCH | `/api/equipment-incidents/:id/cerrar` | Cerrar como Disponible/Baja |

Lecturas: `requireInventoryAccess`. Escrituras: `requireAlmacen` (solo almacén).

## 5. Reglas de integridad

- Un equipo con `custodiaActivaId` no se puede reservar en otro origin, aunque
  la franja no se cruce.
- Un origin con custodia activa no se puede editar, rechazar, eliminar ni
  quitar al trabajador con custodia.
- Un equipo con custodia no se puede inactivar ni pasar a mantenimiento.
- Una Assignment pendiente se anula; una activa se descarga.
- La descarga libera la reserva del origin y el bloqueo del equipo.
- Una novedad crea un registro en las novedades del grupo del trabajador.
- El mantenimiento con seguimiento aparece en Maintenance → Monitoring; el
  caso especial aparece en **Assignments → Cases**.
- Varios almacenistas pueden crear, confirmar y descargar; cada acción guarda
  nombre, id y fecha de la sesión.

## 6. Preparación para la app móvil

- `GET /api/assignments?trabajadorId=...` y `GET /api/assignments/:id`.
- `POST /api/assignments/:id/aceptar` con `aceptacion.metodo = "app"` en el
  futuro; hoy solo `temporal`.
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
