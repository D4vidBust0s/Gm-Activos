import assert from "node:assert/strict";
import test from "node:test";

import {
  claseEstado,
  etiquetaEstado,
  filtrarEquipos,
  restriccionesTexto,
  resumenDesdeEquipos,
} from "./equipmentView.js";

const equipos = [
  {
    id: "1",
    placa: "CAM-01",
    descripcion: "Cámara FX9",
    categoria: { id: "cat1", nombre: "Cámaras" },
    ubicacion: { id: "ubi1", nombre: "Bodega" },
    estado: "Activo",
    subEstado: "Disponible",
    restricciones: [{ texto: "Solo estudio" }],
    observaciones: [{ texto: "Usar cable 3" }],
  },
  {
    id: "2",
    placa: "LUZ-01",
    descripcion: "Panel LED",
    categoria: { id: "cat2", nombre: "Iluminación" },
    ubicacion: { id: "ubi1", nombre: "Bodega" },
    estado: "Inactivo",
    motivoInactivo: "Mantenimiento",
    subEstado: "Mantenimiento",
    restricciones: [],
    observaciones: [],
  },
];

test("etiqueta el estado visible y su clase", () => {
  assert.equal(etiquetaEstado(equipos[0]), "Disponible");
  assert.equal(claseEstado(equipos[0]), "equipment-status--disponible");
  assert.equal(etiquetaEstado(equipos[1]), "Mantenimiento");
});

test("muestra el estado operativo Asignado y Novedad", () => {
  assert.equal(
    etiquetaEstado({
      estado: "Activo",
      estadoOperativo: "Asignado",
      enCustodia: true,
    }),
    "Asignado"
  );
  assert.equal(
    claseEstado({
      estado: "Inactivo",
      motivoInactivo: "Novedad",
      estadoOperativo: "Novedad",
    }),
    "equipment-status--novedad"
  );
});

test("filtra por texto, categoría y estado", () => {
  assert.equal(filtrarEquipos(equipos, { q: "cable 3" }).length, 1);
  assert.equal(filtrarEquipos(equipos, { q: "cámara" }).length, 1);
  assert.equal(filtrarEquipos(equipos, { categoriaId: "cat2" }).length, 1);
  assert.equal(filtrarEquipos(equipos, { estado: "Inactivo" }).length, 1);
});

test("extrae restricciones como texto", () => {
  assert.deepEqual(restriccionesTexto(equipos[0]), ["Solo estudio"]);
});

test("calcula el resumen de la lista", () => {
  const resumen = resumenDesdeEquipos(equipos);
  assert.equal(resumen.total, 2);
  assert.equal(resumen.disponibles, 1);
  assert.equal(resumen.mantenimiento, 1);
  assert.equal(resumen.inactivos, 1);
});
