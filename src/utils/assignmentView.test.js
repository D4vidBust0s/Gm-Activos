import assert from "node:assert/strict";
import test from "node:test";

import {
  claseEstadoAssignment,
  crearEstadosDescarga,
  etiquetaEstadoAssignment,
  motivoAnulacionValido,
  resumenDesdeAssignments,
  resumenDescarga,
  validarFormularioDescarga,
  formatearOrigen,
  pluralizar,
} from "./assignmentView.js";

const assignments = [
  {
    estado: "Pendiente",
    origen: { codigo: "REQ-2026-0001", nombre: "Concierto" },
    equipos: [{ equipoId: "eq1" }, { equipoId: "eq2" }],
  },
  {
    estado: "Activa",
    origen: { codigo: "REQ-2026-0002", nombre: "Noticias" },
    equipos: [{ equipoId: "eq3" }],
  },
  {
    estado: "Cerrada",
    origen: { codigo: "REQ-2026-0003" },
    equipos: [],
  },
];

test("etiqueta y clase del estado de una Assignment", () => {
  assert.equal(etiquetaEstadoAssignment(assignments[0]), "Pendiente");
  assert.equal(claseEstadoAssignment(assignments[0]), "assignment-status--pendiente");
  assert.equal(etiquetaEstadoAssignment(assignments[1]), "Activa");
});

test("resumen de assignments y equipos", () => {
  const resumen = resumenDesdeAssignments(assignments);
  assert.equal(resumen.total, 3);
  assert.equal(resumen.pendientes, 1);
  assert.equal(resumen.activas, 1);
  assert.equal(resumen.cerradas, 1);
  assert.equal(resumen.equipos, 3);
});

test("formatea el origen", () => {
  assert.equal(formatearOrigen(assignments[0]), "REQ-2026-0001 · Concierto");
  assert.equal(formatearOrigen(assignments[2]), "REQ-2026-0003");
});

test("pluraliza cantidades", () => {
  assert.equal(pluralizar(0, "equipo", "equipos"), "0 equipos");
  assert.equal(pluralizar(1, "equipo", "equipos"), "1 equipo");
  assert.equal(pluralizar(2, "equipo", "equipos"), "2 equipos");
});

test("valida la descarga sin novedad", () => {
  const equipos = [{ equipoId: "eq1", placa: "CAM-01" }];
  const estados = crearEstadosDescarga(equipos);
  const resultado = validarFormularioDescarga({
    equipos,
    estados,
    revisadoFisicamente: true,
  });

  assert.equal(resultado.error, undefined);
  assert.equal(resultado.resultado, "Sin novedad");
  assert.equal(resultado.items.length, 1);
});

test("exige descripción y acción cuando hay novedad", () => {
  const equipos = [{ equipoId: "eq1", placa: "CAM-01" }];
  const estados = crearEstadosDescarga(equipos);
  estados.eq1.resultado = "Con novedad";

  assert.match(
    validarFormularioDescarga({
      equipos,
      estados,
      revisadoFisicamente: true,
    }).error,
    /Describe la novedad/
  );

  estados.eq1.novedadDescripcion = "Pantalla rota";
  estados.eq1.accionNovedad = "Caso especial";
  const resultado = validarFormularioDescarga({
    equipos,
    estados,
    revisadoFisicamente: true,
  });

  assert.equal(resultado.error, undefined);
  assert.equal(resultado.resultado, "Con novedad");
  assert.equal(resultado.items[0].accionNovedad, "Caso especial");
});

test("exige revisión física y motivo de anulación", () => {
  const equipos = [{ equipoId: "eq1", placa: "CAM-01" }];
  assert.match(
    validarFormularioDescarga({
      equipos,
      estados: crearEstadosDescarga(equipos),
      revisadoFisicamente: false,
    }).error,
    /revisaste físicamente/
  );

  assert.equal(motivoAnulacionValido("  "), false);
  assert.equal(motivoAnulacionValido("Error de asignación"), true);
});

test("resumen de la descarga", () => {
  const resumen = resumenDescarga([
    { resultado: "Sin novedad" },
    { resultado: "Con novedad" },
  ]);
  assert.equal(resumen.total, 2);
  assert.equal(resumen.sinNovedad, 1);
  assert.equal(resumen.conNovedad, 1);
});
