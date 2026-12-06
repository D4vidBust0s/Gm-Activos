# GM-Activos

Sistema de gestión de equipos e inventario del canal. Es el **hermano menor** de
GM Citytv: misma tecnología, mismo diseño de shell (sidebar + top + footer de
novedades) y la misma API corporativa, con identidad visual propia.

> Estado actual: **Fase 3 — inventario + Assignments + planner de consulta + Operaciones**.
> El shell, el login con control de rol, las notas personales, el chat y el
> cintillo de novedades ya funcionan contra la API real. **Equipment** permite
> administrar el inventario real: equipos, categorías, **subcategorías**,
> ubicaciones, estados, imágenes **genéricas por categoría/subcategoría**,
> observaciones, restricciones, mantenimientos y hoja de vida. **Assignments**
> hace efectivos los `Programmer`/`Requirement` aprobados/agendados: entrega
> equipos a un trabajador, permite agregar equipos adicionales, los bloquea como
> **Activo / Asignado** y registra el cierre con novedad, mantenimiento o caso
> especial. **Main Planner** y
> **Main Planner +** muestran el planner de GM Citytv en modo consulta, solo
> para el día actual y sin acciones administrativas. El inventario se comparte
> con Programmer y Requirements de GM Citytv. **Operaciones** cierra el ciclo:
> tablero de pendientes con vencimientos, entrega de turno con observaciones y
> acta imprimible, cierre por relevo y pausa justificada de mantenimiento. El
> **Dashboard** del home prioriza los Programmers/Requirements de la semana, el
> avance de entrega de equipos, los cierres por almacenista y los casos
> especiales.

---

## Requisitos

- Node.js 20+
- MongoDB con la base `GestionManagerCitytv`
- La API en `Desktop\GM-RestApi` (Express + Socket.IO, puerto 3000)

## Instalación

```powershell
cd "$env:USERPROFILE\Desktop\Gm-Activos"
npm install
```

## Ejecución simultánea (API + GM Citytv + GM-Activos)

```powershell
# Terminal 1 — API y sockets
cd "$env:USERPROFILE\Desktop\GM-RestApi"; npm start

# Terminal 2 — GM Citytv
cd "$env:USERPROFILE\Desktop\Gestion-Manager"; npm run dev   # http://localhost:5173

# Terminal 3 — GM-Activos
cd "$env:USERPROFILE\Desktop\Gm-Activos"; npm run dev        # http://localhost:5174
```

El puerto 5174 es fijo (`strictPort`), así que si está ocupado el arranque falla
en vez de saltar a otro puerto.

## Acceso

GM-Activos es el sistema del almacén: **solo entra el rol `Almacenista`**.
Los roles gestores de GM Citytv (Administrador, Coordinador, Jefe, etc.) no
tienen acceso y el login los rechaza sin guardar sesión. Ver las decisiones
D-032 y D-045 en [`docs/CONTEXTO-GM.md`](../Gestion-Manager/docs/CONTEXTO-GM.md).

Si una cuenta quedó con la grafía heredada del rol, corrija los datos con
`npm run migrate:almacen-role` en GM-RestApi (idempotente).

El rol se valida contra el usuario de la API:

```powershell
mongosh "mongodb://127.0.0.1:27017/GestionManagerCitytv" --eval "db.users.updateOne({usuario:'TU_USUARIO'},{$set:{rol:'Almacenista'}})"
```

Sin `mongosh`, se puede hacer con MongoDB Compass sobre la colección `users`.
El login de GM-Activos rechaza cualquier otro rol y no guarda la sesión.

> **Usuario de prueba creado en la base compartida:** `almacen` / `almacen123`
> (rol `Almacenista`). Es solo para pruebas locales: cámbialo o elimínalo cuando
> haya usuarios reales de almacén.

## Scripts

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo en 5174 |
| `npm run build` | Build de producción (usa `scripts/build.mjs` por el bloqueo de TEMP en este equipo) |
| `npm run lint` | ESLint sobre `src` |
| `npm run test:equipment` | Pruebas del inventario |
| `npm run test:assignments` | Pruebas de Assignments |
| `npm run test:planner` | Pruebas del modelo del planner de consulta |
| `npm run test:operaciones` | Pruebas de presentación de pendientes y turnos |
| `npm run test:dashboard` | Pruebas de los cálculos del dashboard |
| `npm run test:requerimientos` | Pruebas del aviso de aprobación en tiempo real |
| `npm run preview` | Sirve el build |

## Estructura

```
src/
├── config/access.js       Regla de acceso: Almacenista o gestor (solo Equipment)
├── api/                   Cliente HTTP y módulos compartidos con GM Citytv
├── context/               Chat (socket), recordatorios de tareas y Operaciones
├── Components/
│   ├── Sidebar-Section/   Sidebar (Equipment + Maintenance + Assignments + Operaciones + Tools)
│   ├── MainPlannerReadOnly/ Barra, timeline y listado del planner de consulta
│   ├── Operaciones/       Badges, panel de pendientes, modales y acta
│   └── Body-Section/      Top, Footer de novedades y bases de sección
└── pages/
    ├── Login/             Acceso con validación de rol
    ├── MainPage/          Shell y rutas
    ├── Dasboard/          Dashboard operativo (requerimientos, cierres y casos)
    ├── Equipment/         Inventory, New Equipment, Catalogs, ficha, imagen,
    │                      hoja de vida, catálogos y páginas de mantenimiento
    ├── Assignments/       Current, New y Cases (carga, equipos adicionales y cierre)
    ├── Operaciones/       Mi turno, pendientes, historial y acta imprimible
    ├── MainPlanner/       Consulta de solo lectura del planner (día actual)
    ├── Tasks/             Notas personales
    ├── Chat/              Chat corporativo (socket compartido)
    ├── GroupNovelties/    Novedades por grupo (la enlaza el footer)
    └── NotFound/
```

La documentación del inventario (modelo, estados, endpoints y reservas) vive en
[`docs/INVENTARIO.md`](docs/INVENTARIO.md). El flujo de carga/descarga y las
formas de aceptación (almacenista, cédula + PIN y app pendiente) están en
[`docs/ASSIGNMENTS.md`](docs/ASSIGNMENTS.md). La copia de consulta del planner
(día actual, sin escrituras) está en [`docs/MAINPLANNER.md`](docs/MAINPLANNER.md).
El control de pendientes, la entrega de turno y el acta están en
[`docs/OPERACIONES.md`](docs/OPERACIONES.md). El tablero del home, sus fuentes de
datos y sus cálculos están en [`docs/DASHBOARD.md`](docs/DASHBOARD.md).

El **manual de usuario** completo (PDF paginado con capturas reales, paso a paso
y capítulos por módulo) está en
[`docs/manual/GM-Activos-Manual-Usuario.pdf`](docs/manual/GM-Activos-Manual-Usuario.pdf).
Las instrucciones para regenerarlo y el contrato de contenido viven en
[`docs/manual/README.md`](docs/manual/README.md) y
[`docs/manual/CONTRATO.md`](docs/manual/CONTRATO.md).

> **Regla D-044:** el manual es parte del entregable. Todo cambio funcional o
> visual de GM-Activos debe actualizar el capítulo correspondiente y regenerar
> el PDF antes de cerrar la tarea (ver la sección *Mantenimiento obligatorio* en
> [`docs/manual/README.md`](docs/manual/README.md)).

## Notas de integración

- **API compartida**: `VITE_API_URL` y `VITE_REALTIME_URL` en `.env`.
- **Inventario**: GM-Activos es la fuente única de verdad. Programmer y
  Requirements de GM Citytv consumen `/api/equipment/disponibilidad` y reservan
  placas concretas al aprobar.
- **Imágenes**: no se guardan por equipo. Cada categoría y subcategoría tiene una
  imagen genérica con miniatura; el equipo hereda subcategoría → categoría →
  placeholder. Se sirven por `/api/equipment/:id/imagen`.
- **Restricciones**: se muestran con aviso destacado en los selectores y exigen
  aceptación explícita antes de guardar/aprobar.
- **Chat**: es el mismo chat corporativo; los usuarios de GM-Activos son los
  usuarios con rol `Almacenista`.
- **Novedades**: mismo canal de Socket.IO y mismos eventos que GM Citytv
  (`novedad_creada`, `novedad_solucionada`, `novedad_eliminada`).
- **Tiempo real**: `equipment:changed`, `equipment-categories:changed`,
  `equipment-locations:changed`, `equipment-assignment:changed`,
  `requirements:changed`, `assignment:changed`,
  `equipment-incident:changed` y `programmer:changed` para el Main Planner.
- **Assignments**: la entrega se registra a nombre del almacenista o del
  trabajador con su cédula y un PIN de 4 dígitos (inicial `0000`). La aceptación
  desde la app móvil queda pendiente de vincularse. La custodia bloquea el
  equipo como **Activo / Asignado** hasta el cierre. Se pueden **agregar
  equipos adicionales** antes o después de la aceptación; el origin queda
  actualizado y, si ya estaba aceptada, la Assignment se reabre para confirmar
  de nuevo. También se pueden registrar **adicionales no inventariables**
  (insumos o materiales) uno por uno, con cantidad y descripción opcional; no
  se reservan, no se devuelven y no generan mantenimiento.
- **Aviso de aprobación**: cuando GM Citytv deja un Programmer/Requirement en
  **Aprobada** o **Agendado**, aparece un modal global con el detalle y el
  acceso directo a **Nueva Assignment** con el origen ya elegido. Se alimenta
  por socket y, como respaldo, revisa los elegibles cada 2 minutos.
- **Main Planner**: es una vista de consulta, fijada al día actual. No permite
  cambiar de fecha ni ejecutar acciones de escritura; los estados de ausencia se
  leen con los mismos GET de GM Citytv. Se actualiza sola por socket y con un
  sondeo de respaldo cada 15 s.
- **Logo**: `src/assets/Logo-Dashboard.png` se reemplaza manualmente por el logo
  definitivo de GM-Activos.
