# MainPlanner de solo lectura

GM-Activos incluye dos vistas de consulta del planner de GM Citytv:

| Ruta | Variante | Grupos que muestra |
|---|---|---|
| `/mainplanner` | Main Planner | `group.mainplanner === "MainPlanner"` |
| `/mainplanner-plus` | Main Planner + | `group.mainplanner === "MainPlanner +"` |

También existe el alias `/mainplanner+` para la variante Plus.

## Qué es

Es una copia visual del planner: barra lateral de grupos y trabajadores,
timeline de 24 horas, filas por grupo y bloques de turno con los mismos colores
y medidas. Como en GM Citytv, cada grupo reserva un mínimo de tres filas para
que la barra y el listado avancen al mismo ritmo aunque no tenga personal
activo. La diferencia es que **solo lee**:

- No crea, edita ni elimina turnos.
- No replica ni limpia programaciones.
- No guarda `Prog` ni `Rotations`.
- No arrastra turnos.
- No abre modales de permisos, incapacidades, vacaciones, sustituciones o notas.
- No permite cambiar de fecha.

La pantalla siempre muestra **el día actual del navegador**. El día se calcula
a medianoche local y se actualiza automáticamente si la página queda abierta
después de las 00:00. No hay selector de fecha ni parámetros de URL para
consultar otro día.

## Tiempo real

La vista se refresca sola, sin recargar la página:

1. **Socket (vía principal)**: el backend emite `planner:changed` en cada
   escritura que puede cambiar la pantalla y la vista vuelve a leer de
   inmediato. Una ráfaga de eventos se agrupa y produce una sola lectura.
2. **Sondeo de respaldo**: cada 60 segundos con el socket conectado y cada
   15 segundos si el socket está caído, solo con la pestaña visible. Cubre
   cambios hechos fuera de la API (edición directa de la base de datos,
   migraciones) o avisos perdidos.
3. **Al volver a la ventana**: `focus` y `visibilitychange` fuerzan una
   lectura inmediata.

La vista anterior se conserva mientras llega la nueva, así que no hay
parpadeos ni se borra el planner si una lectura falla. Solo puede haber una
lectura en curso; si llega otro aviso mientras tanto, se repite al terminar.
El encabezado muestra `En vivo` cuando el socket está conectado, `Sondeo 15 s`
cuando no, la hora exacta de la última actualización y un botón para forzarla.

### Evento `planner:changed`

Lo emite GM-RestApi desde `src/utils/plannerEvents.js`
(`anunciarCambioPlanner`) en estas escrituras:

| Origen | Colección (`source`) | Escrituras |
|---|---|---|
| Turnos | `shifts` | crear, eliminar por usuario/fecha, por id y por día |
| Consolidación | `shifts` | actualizar uno o varios turnos |
| Turnos directos del Programmer | `shifts` | creación y limpieza automática |
| Permisos | `permissions` | crear, actualizar y eliminar |
| Descansos | `breaks` | crear, actualizar y eliminar |
| Incapacidades | `incapacitys` | crear, actualizar y eliminar |
| Licencias | `licenses` | crear, actualizar y eliminar |
| Recesos | `recess` | crear, actualizar y eliminar |
| Compensatorios | `compensatories` | crear, actualizar y eliminar |
| Sustituciones | `substitutions` | crear y eliminar |
| Nómina | `payroll` | crear, actualizar y eliminar |
| Grupos | `groups` | crear, actualizar y eliminar |
| Programas | `programs` | crear, actualizar y eliminar |
| Stacks | `stacks` | crear, actualizar y eliminar |

El evento no transporta datos de negocio, solo `{ source, action, id,
fechaClave, at }` para poder depurar. La pantalla ignora el contenido y
vuelve a consultar por HTTP, así que un aviso de más nunca muestra datos
incorrectos.

> `programmer:changed` se conserva porque lo usan otras pantallas de GM
> Citytv; la vista de consulta también lo escucha.

## Estados de ausencia

La barra lateral conserva los colores y la prioridad de GM Citytv:

1. Permiso
2. Incapacidad
3. Vacaciones
4. Licencia
5. Descanso
6. Compensatorio

El checkbox **Estados de ausencia** muestra u oculta una leyenda con esos
colores. No abre modales ni escribe datos.

## Endpoints utilizados

Todos son GET:

- `/api/groups`
- `/api/payroll`
- `/api/shifts/daykey?daykey=<ISO>`
- `/api/programmer?fecha=<ISO>&soloAprobados=true`
- `/api/programs`
- `/api/stacks`
- `/api/substitutions`
- `/api/permissions`
- `/api/breaks`
- `/api/incapacitys`
- `/api/recess`
- `/api/licenses`
- `/api/compensatories`

`src/api/planner.js` no expone métodos de escritura.

> La conexión de Socket.IO puede mostrar `POST /socket.io/?EIO=4...` en DevTools:
> es el transporte normal del socket para recibir avisos de cambio, no una
> escritura de negocio. Las llamadas a la API del planner son todas GET.

## Estructura

- `src/pages/MainPlanner/PlannerReadOnlyPage.jsx`: página y estados de carga/error.
- `src/pages/MainPlanner/PlannerReadOnly.css`: estilos aislados bajo `.planner-readonly`.
- `src/Components/MainPlannerReadOnly/PlannerBarra.jsx`: barra lateral.
- `src/Components/MainPlannerReadOnly/PlannerTimeline.jsx`: timeline de 24 h.
- `src/Components/MainPlannerReadOnly/PlannerListado.jsx`: filas y turnos.
- `src/hooks/usePlannerReadOnly.js`: carga, refresco automático y sondeo.
- `src/hooks/useRealtimeEvent.js`: suscripción al socket (uno o varios eventos).
- `src/hooks/useRealtimeStatus.js`: estado de conexión del socket.
- `src/utils/plannerReadOnly.js`: modelo de vista puro.
- `src/utils/plannerDate.js`: fechas locales y rangos.
- `src/utils/absenceStatus.js`: prioridad y colores de ausencias.

Del lado del backend (GM-RestApi):

- `src/utils/plannerEvents.js`: `anunciarCambioPlanner(fuente, datos)`.
- `src/realtime.js`: evento `RT_EVENTS.PLANNER_CHANGED`.
- Controladores de turnos, consolidación, ausencias, sustituciones, nómina,
  grupos, programas y stacks: llaman al aviso después de guardar.

## Verificación

```powershell
npm run test:planner
npm run lint
npm run build
```

Prueba manual del tiempo real: con la vista abierta, crear o eliminar un turno
desde GM Citytv y comprobar que el planner se actualiza en menos de un segundo
sin recargar. En DevTools → Network → WS debe verse el evento `planner:changed`;
la hora de `Actualizado` cambia sin sondeo.

Para comprobar que no hay escrituras, busca en los archivos nuevos:

```powershell
Select-String -Path src/api/planner.js,src/hooks/usePlannerReadOnly.js,src/pages/MainPlanner/*.jsx,src/Components/MainPlannerReadOnly/*.jsx -Pattern '\.post|\.put|\.patch|\.delete'
```

No debe devolver coincidencias.

## Limitaciones deliberadas

- No se muestra la alerta de fin de contrato ni el ícono de turno fijo: dependen
  de reglas y rotaciones administrativas y no afectan la consulta de ausencias.
- `MainPlanner +` todavía no tiene planner editable; esta vista solo muestra los
  grupos configurados con esa variante.
- Los cambios hechos directamente en MongoDB (sin pasar por la API) o con la
  pestaña cerrada no generan socket: se ven al volver a la ventana o con el
  sondeo de respaldo.
- No se modifica la pantalla administrativa de GM Citytv.
