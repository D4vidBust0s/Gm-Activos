# Operaciones: pendientes y entrega de turno

Este módulo mantiene el inventario disponible sin frenar la operación: un
almacenista puede despachar **varios Programmers/Requirements a la vez**, pero
ningún cierre puede quedar vencido y sin responsable.

La pieza central es el **acta de entrega de turno**: el saliente deja por escrito
lo que queda abierto y sus observaciones; el entrante hereda la responsabilidad y
puede cerrarlo.

## 1. Problema que resuelve

Un equipo queda bloqueado por dos motivos: una Assignment activa
(`Equipment.custodiaActivaId`) o un mantenimiento en proceso
(`Equipment.estado = Inactivo`, `motivoInactivo = Mantenimiento`). Antes, nada
obligaba a cerrarlos: el tablero mostraba totales, pero no antigüedad ni
consecuencia.

Ahora cada pendiente tiene un **vencimiento calculado**, una **severidad** y un
**responsable**, y la entrega de turno transfiere ese responsable con
trazabilidad.

## 2. Vencimientos (SLA inicial, configurable)

La fecha del evento se interpreta como fecha calendario en America/Bogota. El
vencimiento es el **fin de ese día más las horas indicadas**; sin fecha de evento
se usa una ventana fija desde la creación.

| Tipo | Inicio | Vence | Crítico | Acción esperada |
|---|---|---|---|---|
| Custodia Pendiente | `origenFecha` | fin del día + 2 h | + 24 h | Confirmar o anular |
| Custodia Activa | `origenFecha` | fin del día + 12 h | + 24 h | Cerrar |
| Mantenimiento En proceso | `iniciadoEn` | + 5 días | + 2 días o 48 h sin avance | Registrar paso, justificar pausa o finalizar |
| Seguimiento Pendiente | `seguimiento.inicio` | + 3 días | + 2 días | Cerrar seguimiento |
| Caso especial | `reportadoEn` | + 7 días | + 3 días | Cerrar caso o resolver novedad |

Sin `origenFecha`: custodia Pendiente vence a las 24 h y Activa a las 48 h desde
`creadaEn`.

Estados de severidad: `en_tiempo`, `por_vencer` (4 h antes), `vencida`, `critica`.

Un mantenimiento vencido **no** está estancado si tiene un paso o una pausa
justificada en las últimas 48 h.

## 3. Reglas

| Regla | Condición | Efecto |
|---|---|---|
| **R1 Trabajador** | El trabajador tiene una custodia Pendiente/Activa vencida | 409 `CIERRES_PENDIENTES` al crear la Assignment o al agregar equipos para él. Un supervisor puede autorizar la excepción |
| **R2 Carga** | ≥ `OPS_UMBRAL_CARGA` frentes abiertos o ≥ 1 crítico | Solo aviso: sugiere entregar el turno. **Nunca bloquea** |
| **R3 WIP mantenimiento** | ≥ `OPS_UMBRAL_WIP` mantenimientos en proceso del mismo almacenista | Aviso; 409 `WIP_MANTENIMIENTO` solo si `OPS_MODO_WIP=bloqueo` |
| **R4 Estancado** | 48 h sin paso ni pausa justificada | Badge crítico y cuenta para R3; no impide finalizar |
| **R5 Sin relevo** | Pasa la hora de recordatorio y hay pendientes sin acta | Ítems “sin relevo” visibles en el tablero |
| **R6 Recepción** | Acta abierta a nombre del almacenista | La interfaz bloquea el acceso desde el inicio de sesión mientras haya actas pendientes; el 409 `RECEPCION_PENDIENTE` al crear Assignment depende de `OPS_MODO_RECEPCION=bloqueo` |
| **R7 Cierre por relevo** | Cierra alguien distinto del responsable | Permitido; se marca `descarga.porRelevo` y queda en el historial |

- R1 solo aplica a custodias creadas desde `OPS_BLOQUEO_DESDE`, para no bloquear
  de golpe el backlog histórico.
- La pausa justificada **no cierra** el mantenimiento: reconoce una espera
  (repuesto, aprobación) y renueva la ventana 48 h.
- Nada se cierra ni se anula automáticamente: la verificación física es
  obligatoria.

## 4. Flujo de entrega de turno

1. El saliente pulsa **Entregar turno** en `Operaciones → Mi turno`.
2. El sistema arma el acta con sus custodias, mantenimientos en proceso,
   seguimientos y casos abiertos, ordenados por severidad.
3. Puede excluir ítems (con nota obligatoria) y escribir una nota por ítem; los
   críticos exigen nota siempre. Excluir un ítem lo saca del conteo del acta,
   pero **no impide el traspaso**: al recibir, todo lo abierto del saliente pasa
   al entrante.
   Los **adicionales no inventariables** de una Assignment (insumos o materiales
   que no se devuelven) no son pendientes: no entran al acta ni al tablero.
4. Escribe las observaciones generales y elige al almacenista que recibe.
5. Se genera el acta `Abierto`, imprimible, con firmas.
6. El entrante la ve en **Actas por recibir** y pulsa **Recibir turno**. En ese
   momento se transfiere **todo lo abierto del saliente**, incluido lo creado
   después de firmar (se agrega con nota de sistema).
7. El entrante puede cerrar cualquier custodia o mantenimiento. El cierre queda
   marcado como cierre por relevo y notificado por socket.
8. Cuando el acta no tiene pendientes abiertos se cierra sola.

Un turno sin pendientes se registra como acta `Cerrado` con
`sinPendientes: true`, para dejar constancia.

### Recepción obligatoria (puerta de acceso)

Mientras el usuario tenga actas `Abierto` a su nombre, la interfaz **no lo deja
usar el sistema**. Al iniciar sesión (o recargar la página):

- Se consulta `GET /operaciones/turno-actual` antes de montar el shell. Si la
  consulta falla, la pantalla de verificación bloquea el acceso con
  **Reintentar** y **Cerrar sesión**; no ofrece omitir el paso.
- Si no hay actas pendientes, el sistema carga normalmente.
- Si hay una o más actas, se muestra una pantalla de recepción con la
  descripción de la entrega: quién entrega, fecha y hora, observaciones
  generales, resumen de pendientes (total, críticos, por tipo y excluidos) y el
  detalle de cada ítem con la nota de quien entrega.
- El almacenista debe marcar la casilla de revisión y pulsar **Recibir turno y
  continuar**. Puede dejar **observaciones de recepción**, que el backend guarda
  en `observacionesRecepcion` (body `{ "observaciones": "…" }` del POST).
- Las actas se reciben una a una, de la más antigua a la más nueva. El acceso
  completo aparece cuando ya no queda ninguna pendiente.
- Si un acta llega con la sesión abierta, el socket o el sondeo actualizan el
  estado y la puerta se superpone al sistema hasta recibirla. También se emite
  un aviso “Nuevo turno por recibir”.
- La puerta ofrece **Cerrar sesión** para salir de una cuenta equivocada. No se
  puede cerrar ni omitir de otra forma.

## 5. API

Todas las lecturas piden `x-user-id` de un usuario activo con acceso al
inventario; las escrituras de turno exigen rol almacén.

| Método | Ruta | Uso |
|---|---|---|
| GET | `/api/operaciones/resumen` | Conteos, carga propia, equipos bloqueados y actas pendientes |
| GET | `/api/operaciones/pendientes?tipos=&severidad=&responsable=&limit=` | Tablero |
| GET | `/api/operaciones/desempeno?desde=&hasta=` | Cierres y tiempos por almacenista |
| GET | `/api/operaciones/turno-actual` | Acta propia, actas por recibir y recientes |
| GET | `/api/operaciones/turnos?estado=&desde=&hasta=&limit=` | Historial |
| POST | `/api/operaciones/turnos` | Crear acta |
| GET | `/api/operaciones/turnos/:id` | Detalle |
| PATCH | `/api/operaciones/turnos/:id/items/:itemId` | Incluir/excluir y nota |
| POST | `/api/operaciones/turnos/:id/recibir` | Recibir y traspasar |
| POST | `/api/operaciones/turnos/:id/cerrar` | Cerrar con nota |
| POST | `/api/operaciones/turnos/:id/anular` | Anular antes de recibir |
| GET | `/api/operaciones/turnos/:id/acta` | Datos del acta imprimible |
| POST | `/api/operaciones/autorizaciones` | Validar credenciales de supervisor |
| POST | `/api/equipment/:id/mantenimientos/:mid/pausa` | Pausa justificada |

En `GET /turnos`, `desde` y `hasta` filtran por la fecha de apertura
(`abiertoEn`). La pantalla pide un rango que cubre el día completo y recorta el
día exacto en el navegador, para no depender de la zona horaria del servidor.

### Error de bloqueo (HTTP 409)

```json
{
  "codigo": "CIERRES_PENDIENTES",
  "message": "El trabajador tiene cierres vencidos sin resolver",
  "bloqueo": {
    "regla": "R1",
    "modo": "bloqueo",
    "items": [{ "codigo": "ASG-2026-0001", "titulo": "..." }],
    "override": true
  }
}
```

Códigos: `CIERRES_PENDIENTES`, `WIP_MANTENIMIENTO`, `RECEPCION_PENDIENTE`.

### Override de supervisor

En el body de creación:

```json
{
  "autorizacion": { "usuario": "jefe.almacen", "password": "…", "motivo": "Evento en vivo" }
}
```

El backend valida un usuario activo con rol gestor, **no crea sesión** y firma la
excepción en el historial.

## 6. Variables de entorno

| Variable | Valores | Por defecto |
|---|---|---|
| `OPS_ZONA` | Zona de referencia | `America/Bogota` |
| `OPS_BLOQUEO_TRABAJADOR` | `aviso` \| `bloqueo` | `aviso` |
| `OPS_BLOQUEO_DESDE` | Fecha ISO del corte | vacío (todo) |
| `OPS_MODO_WIP` | `aviso` \| `bloqueo` | `aviso` |
| `OPS_MODO_RECEPCION` | `aviso` \| `bloqueo` | `aviso` |
| `OPS_HORA_RECORDATORIO` | `HH:mm` | `18:00` |
| `OPS_GRACIA_RECEPCION_MIN` | Minutos | `30` |
| `OPS_UMBRAL_CARGA` | Entero | `8` |
| `OPS_UMBRAL_WIP` | Entero | `8` |
| `OPS_ESTANCADO_HORAS` | Entero | `48` |
| `OPS_OVERRIDE_ROL` | `gestor` \| cualquiera | `gestor` |

## 7. Puesta en marcha

1. `npm run migrate:operaciones` en GM-RestApi (idempotente): asigna
   `responsable` a custodias y mantenimientos abiertos y crea los índices.
2. Desplegar en modo lectura (`OPS_BLOQUEO_TRABAJADOR=aviso`,
   `OPS_MODO_WIP=aviso`, `OPS_MODO_RECEPCION=aviso`).
3. Limpiar el backlog histórico: cerrar, anular o regularizar las custodias
   viejas con el jefe de almacén.
4. Activar turnos y R4; después R1 en `bloqueo` solo para custodias nuevas
   (`OPS_BLOQUEO_DESDE`).
5. Evaluar R3 y R6 en `bloqueo` cuando el WIP y las actas pendientes estén bajo
   control.

Reversión: cambiar los flags a `aviso`; no hay migración destructiva.

## 8. Pantallas

- **Puerta de recepción** — bloquea el acceso al iniciar sesión mientras haya
  actas por recibir; muestra el resumen de la entrega, exige la casilla de
  revisión y permite registrar observaciones de recepción. Si llega un acta con
  la sesión abierta, se superpone al sistema.
- **`/operaciones`** — Mi turno, Pendientes e Historial; filtros por severidad,
  tipo y responsable, y calendario por día de apertura del acta en Mi turno e
  Historial (con atajos Hoy/Todos); acciones de recibir, anular, cerrar, ver acta
  y justificar pausa.
- **Dashboard** — panel de pendientes con críticas, vencidas, equipos bloqueados
  y actas por recibir.
- **Top y Sidebar** — campana y contador de pendientes con acceso directo.
- **Assignments** — columnas Responsable y Antigüedad, filtros Míos / Sin
  responsable / Vencidas, y botón Cerrar (“Cerrar por relevo” cuando aplica).
- **New Assignment** — modal de bloqueo R1 con opción de autorización.
- **Maintenance** — badge Estancado/Vencido, horas sin avance y botón
  Justificar pausa; Monitoring muestra la severidad de cada seguimiento.

## 9. Preguntas frecuentes

**¿Limita cuántas Assignments puede tener un almacenista?**
No. Solo se controla que ningún cierre quede vencido; la carga alta genera un
aviso para entregar el turno.

**¿Puedo cerrar una Assignment que creó otro?**
Sí. Queda registrado como cierre por relevo y el historial conserva creador,
responsable y quién cerró.

**¿Qué pasa si el saliente crea algo después de firmar el acta?**
Al recibir se traspasa igual y se agrega al acta con una nota de sistema.

**¿El sistema cierra equipos solo?**
No. Ningún cierre ni anulación es automático; el acta solo transfiere
responsabilidad.

**¿Un mantenimiento vencido está estancado?**
No necesariamente. Si hay pasos o una pausa justificada reciente, sigue vencido
pero no estancado.

## 10. Tiempo real

Todo el tablero se actualiza solo, sin recargar la página:

- **Eventos del servidor**: `assignment:changed`, `equipment:changed`,
  `equipment-incident:changed` y `turno:changed`. Se emiten después de cada
  escritura (crear/cerrar/anular assignment, iniciar/finalizar/pausar
  mantenimiento, cerrar caso, crear/editar/recibir/cerrar/anular acta).
- **Actas**: el payload de `turno:changed` trae `action` (`created`,
  `item-updated`, `received`, `closed`, `cancelled`, `auto-closed`) e ids de
  saliente/entrante. El cierre automático del acta (cuando se resuelve el último
  pendiente) también avisa.
- **Cliente**: hay un único socket compartido (`src/api/realtime.js`). Las
  pantallas agrupan ráfagas de eventos (~250 ms) para no repetir peticiones y
  recargan al recuperar el foco.
- **Red de seguridad**: el resumen (campana, badge, KPIs) hace sondeo cada 45 s;
  al reconectar el socket se recarga todo para recuperar los eventos perdidos
  mientras estuvo caído. El tablero de Operaciones indica el estado con la
  píldora **Tiempo real / Reconectando…**.

