import assert from "node:assert/strict";
import test from "node:test";

import {
  claseEstadoAssignment,
  crearEstadosDescarga,
  etiquetaEstadoAssignment,
  etiquetaMetodoAceptacion,
  motivoAnulacionValido,
  normalizarCedula,
  resumenAdicionales,
  resumenDesdeAssignments,
  resumenDescarga,
  textoAdicional,
  validarAdicional,
  validarFormularioAceptacion,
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

test("acepta la entrega a nombre del almacenista", () => {
  const resultado = validarFormularioAceptacion({
    metodo: "almacenista",
    revisadoFisicamente: true,
  });

  assert.equal(resultado.error, undefined);
  assert.deepEqual(resultado.payload, {
    metodo: "almacenista",
    revisadoFisicamente: true,
  });
});

test("valida cédula y PIN del trabajador", () => {
  const resultado = validarFormularioAceptacion({
    metodo: "cedula_pin",
    cedula: "1.020.304.050",
    pin: "0000",
    revisadoFisicamente: true,
  });

  assert.equal(resultado.error, undefined);
  assert.equal(resultado.payload.cedula, "1020304050");
  assert.equal(resultado.payload.pin, "0000");
  assert.equal(resultado.payload.metodo, "cedula_pin");
  assert.equal(normalizarCedula(" 1 020 304 "), "1020304");
});

test("rechaza cédula vacía, PIN inválido y app pendiente", () => {
  assert.match(
    validarFormularioAceptacion({
      metodo: "cedula_pin",
      cedula: "",
      pin: "0000",
      revisadoFisicamente: true,
    }).error,
    /cédula/
  );

  assert.match(
    validarFormularioAceptacion({
      metodo: "cedula_pin",
      cedula: "1020304",
      pin: "12",
      revisadoFisicamente: true,
    }).error,
    /4 dígitos/
  );

  assert.match(
    validarFormularioAceptacion({
      metodo: "app",
      revisadoFisicamente: true,
    }).error,
    /app móvil/
  );
});

test("exige la revisión física y etiqueta los métodos", () => {
  assert.match(
    validarFormularioAceptacion({
      metodo: "almacenista",
      revisadoFisicamente: false,
    }).error,
    /revisó y recibió/
  );

  assert.equal(etiquetaMetodoAceptacion("almacenista"), "Almacenista");
  assert.equal(etiquetaMetodoAceptacion("cedula_pin"), "Cédula + PIN");
  assert.equal(etiquetaMetodoAceptacion("app"), "App móvil");
  assert.equal(
    etiquetaMetodoAceptacion("temporal"),
    "Código temporal (histórico)"
  );
  assert.equal(etiquetaMetodoAceptacion("otro"), "Sin definir");
});

test("valida y resume los adicionales no inventariables", () => {
  const valido = validarAdicional({
    descripcion: "  Baterías AA  ",
    cantidad: 4,
  });
  assert.equal(valido.error, undefined);
  assert.equal(valido.payload.descripcion, "Baterías AA");
  assert.equal(valido.payload.cantidad, 4);

  assert.equal(validarAdicional({ cantidad: 2 }).payload.descripcion, "");

  for (const cantidad of [0, -1, 1.5, 1000, "x", null, undefined]) {
    assert.equal(
      validarAdicional({ descripcion: "Cinta", cantidad }).error,
      "La cantidad debe ser un número entero entre 1 y 999"
    );
  }

  assert.match(
    validarAdicional({
      descripcion: "x".repeat(201),
      cantidad: 1,
    }).error,
    /200 caracteres/
  );

  assert.deepEqual(
    resumenAdicionales([
      { cantidad: 4, descripcion: "Baterías" },
      { cantidad: 2, descripcion: "" },
    ]),
    { lineas: 2, unidades: 6 }
  );

  assert.equal(
    textoAdicional({ cantidad: 4, descripcion: "Baterías" }),
    "4 × Baterías"
  );
  assert.equal(textoAdicional({ cantidad: 1 }), "1 × sin descripción");
});

