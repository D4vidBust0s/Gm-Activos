import assert from "node:assert/strict";

import {
  actasPorRecibir,
  claseSeveridad,
  descripcionEntregaTurno,
  diaLocalISO,
  diaSiguiente,
  esDelDia,
  etiquetaSeveridad,
  filtrarTurnosPorDia,
  formatearDia,
  formatearEdad,
  horasDesdeEntrega,
  itemsAbiertosActa,
  mensajeBloqueo,
  resumenPendientes,
  resumenRecepcion,
  resumenTurno,
  refPendiente,
  rutaAccion,
  textoVencimiento,
  validarEntregaTurno,
} from "./operacionesView.js";

/* --- Etiquetas ---------------------------------------------------- */

assert.equal(etiquetaSeveridad("critica"), "Crítica");
assert.equal(etiquetaSeveridad("vencida"), "Vencida");
assert.equal(etiquetaSeveridad("por_vencer"), "Por vencer");
assert.equal(etiquetaSeveridad("en_tiempo"), "En tiempo");
assert.equal(etiquetaSeveridad(undefined), "En tiempo");

assert.equal(claseSeveridad("critica"), "operaciones-severidad--critica");
assert.equal(claseSeveridad("desconocida"), "operaciones-severidad--en-tiempo");

/* --- Filtro por día de apertura ----------------------------------- */

const instanteDel27 = new Date(2026, 10, 27, 23, 30).toISOString();
const instanteDel28 = new Date(2026, 10, 28, 0, 15).toISOString();

assert.equal(diaLocalISO(new Date(2026, 10, 27, 15, 30)), "2026-11-27");
assert.equal(diaLocalISO(""), "");
assert.equal(esDelDia(instanteDel27, "2026-11-27"), true);
assert.equal(esDelDia(instanteDel28, "2026-11-27"), false);
assert.equal(esDelDia(instanteDel27, ""), true);
assert.equal(esDelDia(null, "2026-11-27"), false);
assert.equal(esDelDia("no-es-fecha", "2026-11-27"), false);

const turnos = [
  { codigo: "TRN-1", abiertoEn: instanteDel27 },
  { codigo: "TRN-2", abiertoEn: instanteDel28 },
  { codigo: "TRN-3" },
];

assert.equal(filtrarTurnosPorDia(turnos, "2026-11-27").length, 1);
assert.equal(filtrarTurnosPorDia(turnos, "2026-11-27")[0].codigo, "TRN-1");
assert.equal(filtrarTurnosPorDia(turnos, "").length, 3);
assert.equal(filtrarTurnosPorDia(null, "2026-11-27").length, 0);

assert.equal(diaSiguiente("2026-11-27"), "2026-11-28");
assert.equal(diaSiguiente("2026-12-31"), "2027-01-01");
assert.equal(diaSiguiente(""), "");

assert.match(formatearDia("2026-11-27"), /27.*nov.*2026/);
assert.equal(formatearDia(""), "");

/* --- Edad legible ------------------------------------------------- */

assert.equal(formatearEdad(0), "menos de 1 h");
assert.equal(formatearEdad(3.4), "3 h");
assert.equal(formatearEdad(26), "1 d 2 h");
assert.equal(formatearEdad(48), "2 d");
assert.equal(formatearEdad(-5), "menos de 1 h");

/* --- Vencimiento -------------------------------------------------- */

assert.equal(textoVencimiento({}), "Sin fecha");
assert.equal(
  textoVencimiento({ severidad: "vencida", horasVencidas: 5, venceEn: new Date() }),
  "Vencida hace 5 h"
);
assert.equal(
  textoVencimiento({ severidad: "critica", horasVencidas: 30, venceEn: new Date() }),
  "Vencida hace 1 d 6 h"
);

// Un minuto de holgura: si el reloj cae en el mismo milisegundo, 48 h exactas
// se mostrarían como "2 d" y la prueba sería intermitente.
const enDosDias = new Date(Date.now() + 48 * 60 * 60 * 1000 - 60 * 1000).toISOString();
assert.equal(
  textoVencimiento({ severidad: "en_tiempo", venceEn: enDosDias }),
  "Vence en 1 d 23 h"
);

/* --- Resúmenes ---------------------------------------------------- */

const pendientes = [
  { tipo: "Assignment", severidad: "critica", equipos: [{}, {}] },
  { tipo: "Assignment", severidad: "vencida", equipos: [{}] },
  { tipo: "Mantenimiento", severidad: "por_vencer", equipos: [{}] },
];

const resumen = resumenPendientes(pendientes);
assert.equal(resumen.total, 3);
assert.equal(resumen.criticas, 1);
assert.equal(resumen.vencidas, 1);
assert.equal(resumen.porVencer, 1);
assert.equal(resumen.equipos, 4);
assert.equal(resumen.porTipo.Assignment, 2);

const turno = {
  items: [
    { tipo: "Assignment", incluido: true, severidadAlAbrir: "critica" },
    { tipo: "Assignment", incluido: true, severidadAlAbrir: "vencida" },
    { tipo: "Mantenimiento", incluido: true, severidadAlAbrir: "en_tiempo" },
    { tipo: "Caso", incluido: false, severidadAlAbrir: "critica" },
    { tipo: "Seguimiento", incluido: true, severidadAlAbrir: "en_tiempo" },
  ],
};

const resumenActa = resumenTurno(turno);
assert.equal(resumenActa.total, 4);
assert.equal(resumenActa.excluidos, 1);
assert.equal(resumenActa.criticos, 1);
assert.equal(resumenActa.assignments, 2);
assert.equal(resumenActa.mantenimientos, 1);
assert.equal(resumenActa.seguimientos, 1);
assert.equal(resumenActa.casos, 0);
assert.equal(itemsAbiertosActa(turno).length, 4);

/* --- Acciones ----------------------------------------------------- */

assert.equal(rutaAccion({ tipo: "Assignment" }), "/assignments");
assert.equal(rutaAccion({ tipo: "Mantenimiento" }), "/equipment/maintenance");
assert.equal(rutaAccion({ tipo: "Seguimiento" }), "/equipment/maintenance/monitoring");
assert.equal(rutaAccion({ tipo: "Caso" }), "/assignments/cases");
assert.equal(rutaAccion({}), "/operaciones");

assert.equal(refPendiente({ tipo: "Assignment", id: "custodia1" }), "custodia1");
assert.equal(
  refPendiente({
    tipo: "Mantenimiento",
    id: "mant1",
    equipoId: "equipo1",
    mantenimientoId: "mant1",
  }),
  "equipo1:mant1"
);
assert.equal(refPendiente(null), "");

/* --- Validación del acta ------------------------------------------ */

assert.ok(validarEntregaTurno({ entranteId: "" }).error);
assert.ok(
  validarEntregaTurno({
    entranteId: "u2",
    items: [{ incluido: false, codigo: "ASG-1", nota: "" }],
  }).error
);
assert.ok(
  validarEntregaTurno({
    entranteId: "u2",
    items: [{ incluido: true, severidadAlAbrir: "critica", codigo: "ASG-1" }],
  }).error
);
assert.equal(
  validarEntregaTurno({
    entranteId: "u2",
    items: [{ incluido: true, severidadAlAbrir: "critica", nota: "Cerrar ya" }],
  }).error,
  undefined
);

/* --- Recepción obligatoria del turno ------------------------------ */

const actaPendiente = {
  id: "turno-1",
  codigo: "TRN-2026-0001",
  estado: "Abierto",
  abiertoEn: new Date(2026, 11, 2, 22, 15).toISOString(),
  saliente: { id: "u1", nombre: "Nicolás Cortes" },
  observaciones: "Dejo un mantenimiento esperando repuesto",
  resumen: { total: 2, criticos: 1 },
  items: [
    { tipo: "Assignment", incluido: true, severidadAlAbrir: "critica" },
    { tipo: "Mantenimiento", incluido: true, severidadAlAbrir: "en_tiempo" },
    { tipo: "Caso", incluido: false, severidadAlAbrir: "critica" },
  ],
};

assert.deepEqual(actasPorRecibir(null), []);
assert.deepEqual(actasPorRecibir({}), []);

const actasDesordenadas = {
  porRecibir: [
    { id: "b", estado: "Abierto", abiertoEn: new Date(2026, 11, 3, 8, 0).toISOString() },
    { id: "a", estado: "Abierto", abiertoEn: new Date(2026, 11, 2, 8, 0).toISOString() },
    { id: "r", estado: "Recibido", abiertoEn: new Date(2026, 11, 1, 8, 0).toISOString() },
    { id: "", estado: "Abierto", abiertoEn: new Date(2026, 11, 1, 8, 0).toISOString() },
    { id: "s", estado: "Abierto" },
  ],
};

assert.deepEqual(
  actasPorRecibir(actasDesordenadas).map((acta) => acta.id),
  ["a", "b", "s"]
);

const resumenRecepcionCalculado = resumenRecepcion(actaPendiente);
assert.equal(resumenRecepcionCalculado.total, 2);
assert.equal(resumenRecepcionCalculado.criticos, 1);
assert.equal(resumenRecepcionCalculado.assignments, 1);
assert.equal(resumenRecepcionCalculado.mantenimientos, 1);
assert.equal(resumenRecepcionCalculado.seguimientos, 0);
assert.equal(resumenRecepcionCalculado.casos, 0);
assert.equal(resumenRecepcionCalculado.excluidos, 1);

const sinDetalle = resumenRecepcion({
  items: [],
  resumen: { total: 3, criticos: 2, mantenimientos: 3 },
});
assert.equal(sinDetalle.total, 3);
assert.equal(sinDetalle.criticos, 2);
assert.equal(sinDetalle.mantenimientos, 3);
assert.equal(sinDetalle.excluidos, 0);

assert.match(descripcionEntregaTurno(actaPendiente), /Nicolás Cortes/);
assert.match(descripcionEntregaTurno(actaPendiente), /2 pendientes/);
assert.match(descripcionEntregaTurno(actaPendiente), /1 crítico/);
assert.match(
  descripcionEntregaTurno({ items: [], resumen: { total: 0 } }),
  /Otro almacenista.*sin pendientes/
);

assert.equal(
  horasDesdeEntrega(
    { abiertoEn: new Date(2026, 11, 2, 20, 0).toISOString() },
    new Date(2026, 11, 2, 22, 0)
  ),
  2
);
assert.equal(horasDesdeEntrega({}, Date.now()), 0);
assert.equal(horasDesdeEntrega({ abiertoEn: "no-es-fecha" }, Date.now()), 0);

/* --- Bloqueos ----------------------------------------------------- */

assert.match(
  mensajeBloqueo({ codigo: "CIERRES_PENDIENTES", message: "x" }),
  /cierres vencidos/
);
assert.match(
  mensajeBloqueo({ codigo: "RECEPCION_PENDIENTE", message: "x" }),
  /acta de turno sin recibir/
);
assert.match(
  mensajeBloqueo({ codigo: "WIP_MANTENIMIENTO", message: "x" }),
  /mantenimientos en proceso/
);
assert.equal(
  mensajeBloqueo({ message: "Otro motivo" }),
  "Otro motivo"
);

console.log("operacionesView: todas las pruebas pasaron");
