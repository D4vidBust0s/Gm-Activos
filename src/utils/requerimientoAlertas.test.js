import assert from "node:assert/strict";

import {
  claveOrigen,
  esAprobacionRequerimiento,
  horarioOrigen,
  resumenAlerta,
} from "./requerimientoAlertas.js";

/* --- Detección del evento ----------------------------------------- */

assert.equal(
  esAprobacionRequerimiento({ action: "decided", estado: "Aprobada" }),
  true
);
assert.equal(
  esAprobacionRequerimiento({ action: "decided", estado: "Agendado" }),
  true
);
assert.equal(
  esAprobacionRequerimiento({ action: "decided", estado: "Rechazada" }),
  false
);
assert.equal(
  esAprobacionRequerimiento({ action: "decided", estado: "Revisión" }),
  false
);
assert.equal(
  esAprobacionRequerimiento({ action: "updated", estado: "Aprobada" }),
  false
);
assert.equal(esAprobacionRequerimiento(null), false);
assert.equal(esAprobacionRequerimiento({}), false);

assert.equal(claveOrigen("Programmer", "abc"), "Programmer:abc");
assert.equal(claveOrigen("Requirement", 12), "Requirement:12");

/* --- Horario ------------------------------------------------------ */

assert.equal(horarioOrigen("08:00", "17:30"), "08:00 – 17:30");
assert.equal(horarioOrigen("08:00:00", "17:30:00"), "08:00 – 17:30");
assert.equal(horarioOrigen("", ""), "Todo el día");
assert.equal(horarioOrigen("06:00", ""), "06:00");
assert.equal(horarioOrigen(null, null), "Todo el día");

/* --- Resumen del modal -------------------------------------------- */

const detalle = {
  origen: {
    tipo: "Programmer",
    id: "p1",
    codigo: "PRG-2026-184",
    nombre: "Noticias Capital · Emisión especial",
    estado: "Agendado",
    fecha: "2026-11-27T05:00:00.000Z",
    horaInicio: "06:00",
    horaFin: "12:00",
  },
  resumen: { trabajadores: 12, equipos: 9 },
  equipos: [
    {
      equipoId: "e1",
      placa: "CAM-001",
      descripcion: "Cámara Sony FX6",
      imagen: { miniaturaUrl: "/equipment/e1/imagen?size=thumb" },
    },
    {
      equipoId: "e2",
      placa: "CAM-014",
      descripcion: "Cámara Sony FX3",
      imagen: null,
    },
    { equipoId: "", placa: "", descripcion: "Sin placa" },
  ],
  trabajadores: [
    { nombre: "Ana María Rodríguez" },
    { nombre: "Luis Gómez" },
    { nombre: "" },
  ],
};

const resumen = resumenAlerta(detalle);

assert.equal(resumen.tipo, "Programmer");
assert.equal(resumen.id, "p1");
assert.equal(resumen.codigo, "PRG-2026-184");
assert.equal(resumen.nombre, "Noticias Capital · Emisión especial");
assert.equal(resumen.estado, "Agendado");
assert.equal(resumen.personal, 12);
assert.equal(resumen.equipos, 9);
assert.equal(resumen.equiposDetalle.length, 3);
assert.equal(resumen.equiposDetalle[0].placa, "CAM-001");
assert.equal(resumen.equiposDetalle[0].descripcion, "Cámara Sony FX6");
assert.equal(
  resumen.equiposDetalle[0].imagen.miniaturaUrl,
  "/equipment/e1/imagen?size=thumb"
);
assert.equal(resumen.equiposDetalle[1].imagen, null);
assert.deepEqual(resumen.trabajadores, ["Ana María Rodríguez", "Luis Gómez"]);

const muchos = resumenAlerta({
  equipos: Array.from({ length: 8 }, (_, indice) => ({
    equipoId: `e${indice}`,
    placa: `CAM-00${indice}`,
  })),
});
assert.equal(muchos.equiposDetalle.length, 6);
assert.equal(muchos.equipos, 8);

const vacio = resumenAlerta();
assert.equal(vacio.codigo, "Sin código");
assert.equal(vacio.nombre, "Sin nombre");
assert.equal(vacio.personal, 0);
assert.equal(vacio.equipos, 0);
assert.deepEqual(vacio.equiposDetalle, []);
assert.deepEqual(vacio.trabajadores, []);

const sinResumen = resumenAlerta({
  equipos: [{ placa: "A" }, { placa: "B" }],
  trabajadores: [{ nombre: "Uno" }],
});
assert.equal(sinResumen.equipos, 2);
assert.equal(sinResumen.personal, 1);

console.log("requerimientoAlertas: todas las pruebas pasaron");
