# Manual de usuario de GM-Activos

Este directorio contiene el manual completo en PDF y todas las piezas para
regenerarlo.

## Entregable

- `GM-Activos-Manual-Usuario.pdf`: manual paginado (A4, índice con números de
  página, figuras y tablas numeradas). Versión actual: **1.6**.
- `manual.html`: versión navegable que se usa como fuente de impresión.
- `build.json`: resultado de la última compilación (páginas, figuras, tablas,
  entradas del índice).
- `contenido/`: capítulos y apéndices en HTML semántico (ver `CONTRATO.md`).
- `capturas/`: figuras del flujo de aceptación con cédula y PIN.
- `img/`: capturas históricas del sistema reutilizadas por el manual.

## Mantenimiento obligatorio (D-044)

El manual es **parte del entregable**: cada cambio funcional o visual en
GM-Activos debe reflejarse aquí antes de dar una tarea por terminada. No se
espera a una revisión periódica.

| Si el cambio es… | Actualice |
|---|---|
| Pantalla, flujo o modal nuevo | Capítulo correspondiente + captura nueva |
| Texto visible, nombre de botón o mensaje | Capítulo que cita ese texto y tabla de errores (cap. 14) |
| Regla, validación, estado o bloqueo | Capítulo del módulo + tabla de reglas + cap. 14 |
| Rol, ruta o permiso | Apéndice B y cap. 2 |
| Colección, campo o endpoint | Apéndice C |
| Aceptación, PIN o nómina | Capítulo 9 y, si cambia la pantalla, capturas 34-44 |
| Mantenimiento, custodia u operación | Capítulos 7, 8 u 11 |

Procedimiento mínimo:

1. Edite el fragmento en `contenido/` (respete `CONTRATO.md`).
2. Si cambió una pantalla, regenere su captura con el entorno espejo
   (`npm run manual:entorno` → `npm run manual:capturas` → `npm run manual:limpiar`).
3. Valide: `npm run manual:validar`.
4. Genere el PDF: `npm run manual:pdf` y revise una hoja con `--qa`.
5. Anote el cambio en el control de versiones (apéndice E) y suba la versión
   en la portada, la ficha y el pie (`scripts/manual/construir.mjs`).
6. Registre la decisión o el ajuste en `docs/CONTEXTO-GM.md` cuando cambie una
   regla del producto.

## Regenerar

```powershell
# 1. Copia de la base, API espejo (:3001) y Vite espejo (:5175)
npm run manual:entorno

# 2. Capturas que dependen de datos (aceptación con PIN y puerta de recepción)
npm run manual:capturas

# 2b. Sólo una de las capturas
node scripts/manual/capturar.mjs recepcion

# 3. Maquetación y PDF
npm run manual:pdf

# 4. Limpiar el entorno (elimina la copia de la base)
npm run manual:limpiar

# Todo en uno
npm run manual
```

Para revisar hojas concretas durante el diseño:

```powershell
node scripts/manual/construir.mjs --qa 1,2,4,5,40
# deja PNG en .tmp-manual/qa-pagina-N.png
```

## Cómo funciona

1. `scripts/manual/lib.mjs`: rutas, Chrome headless por CDP, helpers de página
   (clic por texto, escritura, espera, captura) y sesión de la aplicación.
2. `scripts/manual/entorno.mjs`: `mongodump`/`mongorestore` a una base
   descartable (`GestionManagerCitytv_manual`), API en `:3001`, Vite en `:5175`
   con `.env.manual`, y datos de demostración (usuario `almacen2`, PIN `2468`,
   cédula de ejemplo). La base real nunca se modifica.
3. `scripts/manual/capturar.mjs`: captura el flujo de aceptación con cédula y
   PIN (métodos, error, bloqueo, reintento y éxito).
4. `scripts/manual/construir.mjs`: convierte los fragmentos HTML, mide y pagina
   el contenido en Chrome, calcula el índice real, numera figuras/tablas y
   exporta el PDF con `Page.printToPDF`.

## Notas

- Las capturas de `img/` se tomaron en el entorno de pruebas; los nombres de
  personas y equipos son los de ese entorno.
- Los datos de demostración (cédula `1020304050` y PIN `2468` del trabajador de
  prueba) existen solo en la copia descartable.
- Si Chrome cambia de versión, ajuste `VIEWPORT`/`SCALE` en `scripts/manual/lib.mjs`.
