# Dashboard operativo

El home de GM-Activos dejó de ser un menú de accesos: ahora es un tablero que
responde tres preguntas, en este orden:

1. **¿Qué Programmers/Requirements vienen y cuántos equipos faltan por entregar?**
2. **¿Cómo van los cierres de equipos y los casos especiales?**
3. **¿Cómo está el inventario y qué pendientes frenan la operación?**

![Dashboard operativo](capturas/dashboard.png)

> La captura usa datos de ejemplo; en producción se alimenta de la API real.

## Secciones

| Bloque | Qué muestra |
|---|---|
| **Encabezado** | Saludo, fecha, estado del tiempo real, última actualización y accesos rápidos (Nueva Assignment, Operaciones, Casos, Inventario) |
| **KPIs** | Requerimientos de 7 días, equipos entregados, en custodia, disponibles, cierres de 7 días y casos abiertos, cada uno con su porcentaje |
| **Requerimientos y Programmers** | Ventana de 7 o 30 días, equipos reservados/entregados/pendientes, cumplimiento global y por tipo, y los próximos eventos con su avance |
| **Cierres de equipos** | Anillo de cierre del periodo, creadas, cerradas, promedio de horas, cierres por relevo y ranking por almacenista |
| **Casos especiales** | Abiertos, en seguimiento y cerrados; distribución y últimos casos sin cerrar |
| **Inventario por estado** | Disponibles, en custodia, mantenimiento, caso especial, protegidos y de baja, con porcentaje del total |
| **Pendientes operativos** | Críticas, vencidas, por vencer, actas por recibir, equipos bloqueados y los cierres más urgentes |
| **Últimas Assignments** | Los seis movimientos más recientes de custodia |
| **Mi turno** | Acta abierta, actas por recibir y capacidad usada del turno |

## Prioridad de los requerimientos

`GET /api/assignments/elegibles` devuelve los `Programmer`/`Requirement`
aprobados o agendados con `personal`, `equiposReservados`, `equiposEnCustodia` y
`equiposPendientes`. El dashboard:

- pide un mes completo y recorta en el cliente la ventana de 7 o 30 días;
- ordena por fecha del evento (los de hoy primero);
- calcula `cumplimiento = equiposEnCustodia / equiposReservados`;
- muestra el estado de cada evento: **Por entregar**, **En curso**,
  **Entregado**, **Sin equipos** o **Sin personal**;
- enlaza cada fila a **Nueva Assignment** para preparar la entrega.

## Datos y actualización

| Fuente | Uso |
|---|---|
| `GET /api/equipment/resumen` | Inventario por estado |
| `GET /api/operaciones/resumen` | Pendientes, severidades, bloqueos y actas |
| `GET /api/operaciones/pendientes?limit=4` | Cierres más urgentes |
| `GET /api/assignments?limit=6` | Resumen de custodias y últimos movimientos |
| `GET /api/assignments/elegibles` | Requerimientos y Programmers |
| `GET /api/equipment-incidents` | Casos especiales |
| `GET /api/operaciones/desempeno` | Cierres y promedio de horas de los últimos 7 días |

Todo se recarga con los eventos `assignment:changed`, `equipment:changed`,
`equipment-incident:changed` y `turno:changed` (agrupados ~400 ms), al recuperar
el foco de la ventana y con un sondeo de respaldo cada 60 segundos. Si una fuente
falla, las demás siguen visibles y el encabezado avisa que algún indicador quedó
desactualizado.

## Cálculos

- **Porcentajes**: enteros entre 0 y 100; con total cero muestran 0.
- **Caso especial en inventario**: `inactivos − (mantenimiento + protegidos + baja)`,
  porque el resumen del backend no separa la novedad.
- **Cierre del periodo**: suma de `creadas`/`cerradas` del desempeño; el promedio
  de horas se pondera por la cantidad de cierres de cada almacenista.
- **Casos**: se calculan sobre los últimos 300 registros que devuelve la API.

## Archivos

- [`src/pages/Dasboard/DashboardPage.jsx`](../src/pages/Dasboard/DashboardPage.jsx)
- [`src/pages/Dasboard/Dashboard.css`](../src/pages/Dasboard/Dashboard.css)
- [`src/hooks/useDashboard.js`](../src/hooks/useDashboard.js)
- [`src/utils/dashboardView.js`](../src/utils/dashboardView.js) y sus pruebas
