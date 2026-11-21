# GM-Activos

Sistema de gestión de equipos e inventario del canal. Es el **hermano menor** de
GM Citytv: misma tecnología, mismo diseño de shell (sidebar + top + footer de
novedades) y la misma API corporativa, con identidad visual propia.

> Estado actual: **Fase 3 — inventario + Assignments + planner de consulta**.
> El shell, el login con control de rol, las notas personales, el chat y el
> cintillo de novedades ya funcionan contra la API real. **Equipment** permite
> administrar el inventario real: equipos, categorías, **subcategorías**,
> ubicaciones, estados, imágenes **genéricas por categoría/subcategoría**,
> observaciones, restricciones, mantenimientos y hoja de vida. **Assignments**
> hace efectivos los `Programmer`/`Requirement` aprobados/agendados: entrega
> equipos a un trabajador, los bloquea como **Activo / Asignado** y registra la
> descarga con novedad, mantenimiento o caso especial. **Main Planner** y
> **Main Planner +** muestran el planner de GM Citytv en modo consulta, solo
> para el día actual y sin acciones administrativas. El inventario se comparte
> con Programmer y Requirements de GM Citytv.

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

Entran el personal de almacén y los administradores/gestores de GM Citytv:

- **Almacenista** (`Almacenista`, se tolera `Almaceneista`): ve todo GM-Activos.
- **Administrador/gestor**: ve **Equipment** y **Maintenance**, para consultar,
  agregar observaciones y administrar equipos. No ve Tasks ni Chat.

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
| `npm run preview` | Sirve el build |

## Estructura

```
src/
├── config/access.js       Regla de acceso: Almacenista o gestor (solo Equipment)
├── api/                   Cliente HTTP y módulos compartidos con GM Citytv
├── context/               Chat (socket) y recordatorios de tareas
├── Components/
│   ├── Sidebar-Section/   Sidebar (Equipment + Maintenance + Main Planner + Assignments + Tools)
│   ├── MainPlannerReadOnly/ Barra, timeline y listado del planner de consulta
│   └── Body-Section/      Top, Footer de novedades y bases de sección
└── pages/
    ├── Login/             Acceso con validación de rol
    ├── MainPage/          Shell y rutas
    ├── Dasboard/          Home con conteos reales del inventario
    ├── Equipment/         Inventory, New Equipment, Catalogs, ficha, imagen,
    │                      hoja de vida, catálogos y páginas de mantenimiento
    ├── Assignments/       Current, New y Cases (carga/descarga de equipos)
    ├── MainPlanner/       Consulta de solo lectura del planner (día actual)
    ├── Tasks/             Notas personales
    ├── Chat/              Chat corporativo (socket compartido)
    ├── GroupNovelties/    Novedades por grupo (la enlaza el footer)
    └── NotFound/
```

La documentación del inventario (modelo, estados, endpoints y reservas) vive en
[`docs/INVENTARIO.md`](docs/INVENTARIO.md). El flujo de carga/descarga,
el código temporal `123` y el contrato para la app móvil están en
[`docs/ASSIGNMENTS.md`](docs/ASSIGNMENTS.md). La copia de consulta del planner
(día actual, sin escrituras) está en [`docs/MAINPLANNER.md`](docs/MAINPLANNER.md).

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
- **Assignments**: el código de aprobación es temporal (`123`) mientras se
  desarrolla la app móvil; no se configura en Rules. La custodia bloquea el
  equipo como **Activo / Asignado** hasta la descarga.
- **Main Planner**: es una vista de consulta, fijada al día actual. No permite
  cambiar de fecha ni ejecutar acciones de escritura; los estados de ausencia se
  leen con los mismos GET de GM Citytv. Se actualiza sola por socket y con un
  sondeo de respaldo cada 15 s.
- **Logo**: `src/assets/Logo-Dashboard.png` se reemplaza manualmente por el logo
  definitivo de GM-Activos.
