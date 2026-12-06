/**
 * Capturas del manual de GM-Activos.
 *
 * Reutiliza las imágenes ya existentes en docs/manual/img y agrega las que
 * faltan: el flujo completo de aceptación con cédula y PIN (métodos, captura,
 * error, bloqueo, reintento y éxito), que necesita una Assignment Pendiente.
 *
 * Trabaja contra el entorno espejo (:3001 / :5175) para no tocar la base real.
 *
 * Uso:
 *   node scripts/manual/capturar.mjs            (todas las figuras nuevas)
 *   node scripts/manual/capturar.mjs aceptacion (sólo el flujo de aceptación)
 *   node scripts/manual/capturar.mjs recepcion  (sólo la puerta de recepción)
 */

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import {
  API_MANUAL,
  CAPTURAS_DIR,
  DB_MANUAL,
  SCALE,
  Page,
  abrirApp,
  abrirPagina,
  asegurarDirs,
  Cdp,
  loginApi,
  lanzarChrome,
  mongosh,
  mongoshJson,
  esperar,
  leerPids,
} from './lib.mjs';

const FIGURAS = [];
const ERRORES = [];

function registrar(nombre, archivo) {
  FIGURAS.push({ nombre, archivo: path.basename(archivo) });
  console.log('  ✔', path.basename(archivo));
}

function prepararPendiente() {
  const script = `
    const c = db.equipmentcustodies.findOne({ codigo: 'ASG-2026-0002' });
    if (!c) throw new Error('No existe ASG-2026-0002 en la copia');
    db.equipmentcustodies.updateOne(
      { _id: c._id },
      {
        $set: {
          estado: 'Pendiente',
          'equipos.$[].estado': 'Pendiente',
          'equipos.$[].resultadoDescarga': null,
          'equipos.$[].novedadTipo': null,
          'equipos.$[].novedadDescripcion': '',
          'equipos.$[].accionNovedad': null,
          'equipos.$[].mantenimientoId': null,
          'equipos.$[].incidenteId': null,
          aceptacion: {
            metodo: null,
            estado: 'Pendiente',
            intentos: 0,
            bloqueada: false,
            revisadoFisicamente: false,
            aceptadaEn: null,
            registradaPor: '',
            registradaPorId: '',
            capturadaPor: '',
            capturadaPorId: '',
            cedulaVerificada: false,
          },
          descarga: {},
          descargaEnProceso: false,
        },
      },
    );
    print(JSON.stringify({ id: String(c._id), codigo: c.codigo, trabajadorId: c.trabajadorId }));
  `;
  return mongoshJson(DB_MANUAL, script);
}

function datosNomina(trabajadorId) {
  const script = `
    const p = db.payrolls.findOne({ _id: ObjectId('${trabajadorId}') });
    print(JSON.stringify({ cc: p?.cc || '', pin: p?.pin || '0000', nombre: \`\${p?.nombres || ''} \${p?.apellidos || ''}\`.trim() }));
  `;
  return mongoshJson(DB_MANUAL, script);
}

/**
 * Inserta en la copia descartable un acta Abierta a nombre de `almacen2`, para
 * capturar la puerta de recepción obligatoria. No modifica la base real.
 */
function prepararActaPendiente() {
  const abierto = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
  const script = `
    const saliente = db.users.findOne({ usuario: 'almacen' });
    const entrante = db.users.findOne({ usuario: 'almacen2' });
    if (!saliente || !entrante) throw new Error('Faltan los usuarios de prueba almacen/almacen2');

    db.operacionesturnos.deleteMany({
      $or: [
        { codigo: 'TRN-2026-9901' },
        { 'entrante.id': String(entrante._id), estado: 'Abierto' },
        { 'saliente.id': String(saliente._id), estado: 'Abierto' },
      ],
    });

    const item = (tipo, refId, codigo, titulo, placa, trabajador, severidad, nota, incluido = true) => ({
      _id: new ObjectId(),
      tipo,
      refId,
      codigo,
      titulo,
      placa,
      trabajador,
      estado: 'Activa',
      nota,
      incluido,
      severidadAlAbrir: severidad,
      traspasado: false,
      cerradoAntesDeRecibir: false,
    });

    const items = [
      item('Assignment', '64b000000000000000000001', 'ASG-2026-0002', 'Custodia de cámara Sony FX3', 'GM-CAM-014', 'Erik Sierra', 'critica', 'Cerrar la custodia al finalizar el rodaje de la tarde.'),
      item('Mantenimiento', '64b000000000000000000002:64b000000000000000000003', 'EQ-0012', 'Mantenimiento de consola de switcher', 'GM-SW-002', '', 'vencida', 'Esperando el repuesto de la fuente de poder.'),
      item('Seguimiento', '64b000000000000000000004:64b000000000000000000005', 'EQ-0020', 'Seguimiento de monitor de retorno', 'GM-MON-007', '', 'en_tiempo', 'Confirmar con sistemas que la imagen ya no parpadea.'),
      item('Caso', '64b000000000000000000006', 'CAS-2026-0011', 'Trípode con novedad en la rótula', 'GM-TRIP-003', '', 'por_vencer', 'Se excluye temporalmente mientras se define la baja.', false),
    ];

    const abiertoEn = new Date('${abierto}');
    db.operacionesturnos.insertOne({
      codigo: 'TRN-2026-9901',
      estado: 'Abierto',
      saliente: {
        id: String(saliente._id),
        nombre: [saliente.nombres, saliente.apellidos].filter(Boolean).join(' '),
      },
      entrante: {
        id: String(entrante._id),
        nombre: [entrante.nombres, entrante.apellidos].filter(Boolean).join(' '),
      },
      abiertoEn,
      recibidoEn: null,
      cerradoEn: null,
      observaciones: 'Entrego el turno con las novedades de la tarde: la consola sigue en taller y el caso del trípode queda documentado para revisión.',
      observacionesRecepcion: '',
      sinPendientes: false,
      items,
      resumen: { assignments: 1, mantenimientos: 1, seguimientos: 1, casos: 0, criticos: 1, total: 3 },
      historial: [],
      createdAt: abiertoEn,
      updatedAt: abiertoEn,
    });
    print(JSON.stringify({ ok: true, abiertoEn: abiertoEn.toISOString() }));
  `;
  return mongoshJson(DB_MANUAL, script);
}

function limpiarActaPendiente() {
  mongosh(DB_MANUAL, `db.operacionesturnos.deleteMany({ codigo: 'TRN-2026-9901' });`);
}

async function capturar(nombre, page, { limpiarAvisos = true } = {}) {
  const archivo = path.join(CAPTURAS_DIR, nombre);
  if (limpiarAvisos) await page.cerrarAvisos();
  await page.capturar(archivo);
  registrar(nombre, archivo);
}

async function flujoAceptacion(page, { cc, pin }) {
  console.log('Aceptación con cédula y PIN:');

  await abrirApp(page, await loginApi('almacen', 'almacen123', { api: API_MANUAL }), '/assignments');
  await page.esperarPor(`document.body.innerText.includes('ASG-2026-0002')`, { timeout: 20000 });

  // 1. Listado con la custodia Pendiente
  await capturar('36-assignment-pendiente.png', page);

  // 2. Abrir el modal de confirmación desde la fila
  await page.clicTexto('Confirmar', { selector: 'button' });
  await page.esperarPor(`!!document.querySelector('.assignment-modal--accept')`);
  await page.esperarPor(`document.querySelector('.assignment-modal--accept').innerText.includes('Cédula + PIN')`);
  await page.esperar(400);
  await capturar('37-assignment-aceptar-metodos.png', page);

  // 3. Elegir cédula + PIN y capturar el formulario
  await page.clicTexto('Cédula + PIN del trabajador', { selector: '.assignment-method-card' });
  await page.esperarPor(`!!document.querySelector('.assignment-cedula-input')`);
  await page.escribir('.assignment-cedula-input', cc);
  await page.esperar(300);
  await capturar('38-assignment-aceptar-cedula-pin.png', page);

  // 4. Marcar la revisión física y provocar un PIN incorrecto
  await page.ev(`(() => { const c = document.querySelector('.assignment-check input'); if (!c.checked) c.click(); return c.checked; })()`);
  await page.escribir('.assignment-pin-input', '1111');
  await page.clicTexto('Confirmar entrega', { selector: 'button', exacto: false });
  await page.esperarPor(`!!document.querySelector('.assignment-error')`, { timeout: 12000 });
  await page.esperar(400);
  await capturar('39-assignment-aceptar-error.png', page);

  // 5. Cuatro intentos más hasta el bloqueo
  for (let intento = 0; intento < 4; intento += 1) {
    await page.escribir('.assignment-pin-input', `111${intento + 2}`);
    await page.clicTexto('Confirmar entrega', { selector: 'button', exacto: false });
    await esperar(900);
  }
  await page.esperarPor(
    `document.querySelector('.assignment-modal--accept')?.innerText.includes('Demasiados intentos')`,
    { timeout: 15000 },
  );
  await page.esperar(400);
  await capturar('40-assignment-aceptar-bloqueo.png', page);

  // 6. Detalle con el aviso de bloqueo y el botón Reiniciar intentos
  await page.clicTexto('Cancelar', { selector: 'button' });
  await page.esperarPor(`!document.querySelector('.assignment-modal--accept')`);
  await page.clicTexto('ASG-2026-0002', { selector: 'button', exacto: true });
  await page.esperarPor(`!!document.querySelector('.assignment-modal--detail')`);
  await page.esperarPor(
    `document.querySelector('.assignment-modal--detail')?.innerText.includes('bloqueada')`,
    { timeout: 15000 },
  );
  await page.esperar(400);
  await capturar('41-assignment-bloqueo-detalle.png', page);

  // 7. Reiniciar intentos (con confirmación)
  await page.clicTexto('Reiniciar intentos', { selector: 'button' });
  await page.esperarPor(`!!document.querySelector('.swal2-popup')`, { timeout: 10000 });
  await page.esperar(300);
  await capturar('42-assignment-reiniciar-intentos.png', page, { limpiarAvisos: false });
  await page.clicTexto('Sí, reiniciar', { selector: 'button' });
  await esperar(1200);
  await page.esperarPor(
    `!document.querySelector('.assignment-modal--detail')?.innerText.includes('Reiniciar intentos')`,
    { timeout: 15000 },
  );

  // 8. Aceptación correcta con cédula y PIN
  await page.clicTexto('Confirmar entrega', { selector: 'button' });
  await page.esperarPor(`!!document.querySelector('.assignment-modal--accept')`);
  await page.clicTexto('Cédula + PIN del trabajador', { selector: '.assignment-method-card' });
  await page.esperarPor(`!!document.querySelector('.assignment-cedula-input')`);
  await page.escribir('.assignment-cedula-input', cc);
  await page.escribir('.assignment-pin-input', pin);
  await page.ev(`(() => { const c = document.querySelector('.assignment-check input'); if (!c.checked) c.click(); return c.checked; })()`);
  await page.clicTexto('Confirmar entrega', { selector: 'button', exacto: false });
  await page.esperarPor(
    `document.body.innerText.includes('Entrega recibida por el trabajador con cédula y PIN')`,
    { timeout: 15000 },
  );
  await page.esperar(250);
  await capturar('43-assignment-aceptar-exito.png', page);

  // 9. Detalle con la aceptación registrada
  await page.esperarPor(`!!document.querySelector('.assignment-modal') === false`, { timeout: 15000 });
  await esperar(1200);
  await page.clicTexto('ASG-2026-0002', { selector: 'button', exacto: true });
  await page.esperarPor(`!!document.querySelector('.assignment-modal--detail')`);
  await page.esperarPor(
    `document.querySelector('.assignment-modal--detail')?.innerText.includes('Cédula + PIN')`,
    { timeout: 15000 },
  );
  await page.esperar(500);
  await capturar('44-assignment-detalle-aceptada.png', page);
}

async function flujoRecepcion(page) {
  console.log('Recepción obligatoria del turno:');

  // La tarjeta de recepción es alta: se amplía el viewport para que la captura
  // incluya el formulario completo y el botón de recepción.
  await page.send('Emulation.setDeviceMetricsOverride', {
    width: 1440,
    height: 1250,
    deviceScaleFactor: SCALE,
    mobile: false,
  });

  const sesion = await loginApi('almacen2', 'almacen123');
  await abrirApp(page, sesion, '/', { esperarShell: false });
  await page.esperarPor(`!!document.querySelector('#turno-recepcion')`, { timeout: 25000 });
  await page.esperarPor(
    `document.querySelector('#turno-recepcion')?.innerText.includes('Recibe el turno antes de continuar')`,
    { timeout: 20000 },
  );
  await page.esperar(600);
  await capturar('45-recepcion-turno.png', page);

  // Validación funcional: con la casilla marcada, recibir el turno debe quitar
  // la puerta y montar el shell. La copia es descartable.
  await page.clicTexto('Revisé el acta', { selector: '.turno-recepcion__check' });
  await page.clicTexto('Recibir turno y continuar', { selector: 'button' });
  await page.esperarPor(`!document.querySelector('#turno-recepcion')`, { timeout: 30000 });
  await page.esperarPor(`!!document.querySelector('.Sidebar')`, { timeout: 30000 });
  console.log('  ✔ recepción validada: el shell quedó disponible');
}

async function main() {
  asegurarDirs();

  const pids = leerPids();
  if (!pids?.api || !pids?.vite) {
    console.error('Falta el entorno espejo. Ejecute: node scripts/manual/entorno.mjs preparar');
    process.exit(1);
  }

  const filtro = process.argv[2] || 'todo';
  const hacerAceptacion = filtro === 'todo' || filtro === 'aceptacion';
  const hacerRecepcion = filtro === 'todo' || filtro === 'recepcion';

  const chrome = await lanzarChrome();
  const cdp = await Cdp.conectar(chrome.wsUrl);
  const page = await abrirPagina(cdp);

  try {
    if (hacerAceptacion) {
      const datos = prepararPendiente();
      const nomina = datosNomina(datos.trabajadorId);
      console.log('Datos de la copia:', { ...datos, ...nomina });

      try {
        await flujoAceptacion(page, {
          cc: nomina.cc || '1020304050',
          pin: nomina.pin || '2468',
        });
      } catch (error) {
        ERRORES.push({ figura: 'aceptacion', error: error.message });
        console.error('Error en el flujo de aceptación:', error.message);
      }
    }

    if (hacerRecepcion) {
      prepararActaPendiente();

      try {
        await flujoRecepcion(page);
      } catch (error) {
        ERRORES.push({ figura: 'recepcion', error: error.message });
        console.error('Error en el flujo de recepción:', error.message);
      } finally {
        limpiarActaPendiente();
      }
    }
  } finally {
    cdp.cerrar();
    try {
      chrome.child.kill();
    } catch {
      /* ignorar */
    }
  }

  // Al capturar sólo un flujo, se conservan las figuras registradas por las
  // ejecuciones anteriores en lugar de perder el manifiesto completo.
  const rutaManifest = path.join(CAPTURAS_DIR, 'capturas.json');
  const anteriores = existsSync(rutaManifest)
    ? JSON.parse(readFileSync(rutaManifest, 'utf8'))?.figuras ?? []
    : [];
  const figuras = new Map(
    [...anteriores, ...FIGURAS].map((figura) => [figura.nombre, figura]),
  );

  const manifest = {
    generadoEn: new Date().toISOString(),
    figuras: [...figuras.values()],
    errores: ERRORES,
  };
  writeFileSync(rutaManifest, JSON.stringify(manifest, null, 2));

  console.log(`\nFiguras nuevas: ${FIGURAS.length}. Errores: ${ERRORES.length}.`);
  if (ERRORES.length) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
