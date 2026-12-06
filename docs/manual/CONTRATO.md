# Contrato de contenido del manual

Los capítulos del manual son fragmentos HTML en `docs/manual/contenido/`. El
constructor (`scripts/manual/construir.mjs`) los transforma en hojas A4, numera
secciones, figuras y tablas, y arma el índice.

## Estructura obligatoria

Cada archivo contiene **uno o más** bloques `<section class="chapter">` (o
`class="appendix"` para los apéndices). Nada de `<html>`, `<head>`, `<body>`,
`<style>` ni `<script>`.

```html
<section class="chapter"
         data-num="5"
         data-part="II"
         data-title="Inventario de equipos"
         data-summary="Una frase que explique qué cubre el capítulo."
         data-highlights="Estados|Ficha del equipo|Alta|Catálogos">
  <h2>Estados y disponibilidad</h2>
  <p class="lead">Párrafo de entrada del capítulo.</p>
  <p>Texto normal…</p>
  <ul class="bullets"><li>…</li></ul>
  <ol class="steps"><li><b>Haga clic en…</b> …</li></ol>
  <figure data-img="04-inventario.png" data-caption="Descripción de la captura."></figure>
  <table class="grid" data-caption="Descripción de la tabla.">
    <thead><tr><th>…</th></tr></thead>
    <tbody><tr><td>…</td></tr></tbody>
  </table>
  <aside class="callout callout--note"><b>Nota</b> Texto.</aside>
  <aside class="callout callout--warning"><b>Importante</b> Texto.</aside>
  <aside class="callout callout--tip"><b>Consejo</b> Texto.</aside>
</section>
```

### Reglas

- `data-num`: número del capítulo (`1`…`14`) o letra del apéndice (`A`…`E`).
- `data-part`: `I`, `II`, `III`, `IV`, `V`; en apéndices se omite.
- `data-summary` y `data-highlights`: sin HTML, separados por `|`.
- **No** escriba números de sección, figura ni tabla: el constructor los asigna.
  Las secciones son `<h2>` normales, sin numeración manual.
- Referencias cruzadas a figuras: `<span data-fig="04-inventario.png"></span>`
  (el constructor escribe «Figura 5.1»). A tablas: `<span data-tab="Texto exacto
  del data-caption"></span>`.
- Figuras: siempre `<figure data-img="archivo.png" data-caption="…"></figure>`
  vacío. Solo use los archivos de la lista asignada.
- Tablas: `class="grid"` y `data-caption` obligatorios; no use `<caption>`.
- No use estilos en línea, clases nuevas ni etiquetas distintas a las mostradas.
- Español de Colombia, trato formal («haga clic», «seleccione», «verifique»).
- No invente funciones que no existan en el sistema ni prometa integraciones
  futuras como si estuvieran disponibles (la app móvil está pendiente).

## Voz y profundidad

- Cada capítulo abre con un párrafo `lead` que explica el objetivo.
- Cada procedimiento: propósito, prerrequisitos, pasos numerados, resultado
  esperado y qué hacer si falla.
- Explique el *por qué* de las reglas (bloqueos, estados, vencimientos), no solo
  el *qué*.
- Use tablas para estados, permisos, mensajes de error y resúmenes.
- Mínimo 900 palabras por capítulo; los capítulos 5, 8, 9 y 11 deben superar
  1.800 palabras.

## Figuras disponibles

| Archivo | Contenido |
|---|---|
| 01-login-portada.png | Pantalla de bienvenida con el botón LOGIN |
| 02-login-formulario.png | Formulario de usuario y contraseña |
| 03-dashboard.png | Dashboard operativo completo |
| 04-inventario.png | Inventory con filtros y listado |
| 05-alta-equipo.png | New Equipment con el menú Equipment abierto |
| 06-alta-subcategorias.png | Alta de subcategoría desde New Equipment |
| 07-catalogos-categorias.png | Catalogs · categorías |
| 08-catalogos-subcategorias.png | Catalogs · subcategorías |
| 09-catalogos-ubicaciones.png | Catalogs · ubicaciones |
| 10-nueva-categoria.png | Formulario de nueva categoría con imagen |
| 11-mantenimiento.png | Maintenance: iniciar mantenimiento |
| 12-mantenimiento-seleccion.png | Selección de equipo para mantenimiento |
| 13-mantenimiento-activos.png | Activos en mantenimiento |
| 14-mantenimiento-detalle.png | Detalle con progreso y línea de tiempo |
| 15-monitoreo.png | Monitoring de seguimientos |
| 16-assignments.png | Assignments · Current con columnas y filtros |
| 17-nueva-assignment.png | New Assignment: elegir requerimiento |
| 18-assignment-detalle.png | Detalle de una Assignment |
| 19-assignment-agregar.png | Agregar equipos |
| 20-assignment-cerrar.png | Cerrar Assignment |
| 21-casos.png | Cases (casos especiales) |
| 22-operaciones.png | Operaciones · Mi turno |
| 23-operaciones-pendientes.png | Tablero de pendientes |
| 24-operaciones-historial.png | Historial de turnos |
| 25-entregar-turno.png | Modal Entregar turno |
| 26-planner.png | Main Planner de consulta |
| 27-planner-plus.png | Main Planner + |
| 28-tareas.png | Tareas / notas |
| 29-nueva-tarea.png | Nueva tarea |
| 30-chat.png | Chat corporativo |
| 31-novedades.png | Novedades por grupo |
| 32-equipo-ficha.png | Ficha del equipo con pestañas |
| 33-sidebar-colapsada.png | Sidebar como riel de iconos |
| 34-citytv-payroll.png | Ficha del trabajador en GM Citytv |
| 35-citytv-pin.png | Campo PIN de equipos en GM Citytv |
| 36-assignment-pendiente.png | Assignment Pendiente en el listado |
| 37-assignment-aceptar-metodos.png | Modal Confirmar entrega con los 3 métodos |
| 38-assignment-aceptar-cedula-pin.png | Cédula y PIN diligenciados |
| 39-assignment-aceptar-error.png | PIN incorrecto con intentos restantes |
| 40-assignment-aceptar-bloqueo.png | Bloqueo tras cinco intentos |
| 41-assignment-bloqueo-detalle.png | Detalle con verificación bloqueada |
| 42-assignment-reiniciar-intentos.png | Confirmación para reiniciar intentos |
| 43-assignment-aceptar-exito.png | Aviso de entrega aceptada |
| 44-assignment-detalle-aceptada.png | Detalle con aceptación por cédula y PIN |
| 45-recepcion-turno.png | Puerta de recepción obligatoria del turno |
