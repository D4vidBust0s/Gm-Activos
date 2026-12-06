import assert from "node:assert/strict";

import {
  diaDeFecha,
  diferenciaDias,
  estadoOrigen,
  etiquetaDia,
  hoyISO,
  partesFecha,
  porcentaje,
  resumenCasos,
  resumenCierres,
  resumenInventario,
  resumenOrigenes,
  sumarDiasISO,
} from "./dashboardView.js";

/* --- Días y porcentajes ------------------------------------------- */

const hoy = "2026-11-27";

assert.equal(hoyISO().length, 10);
assert.equal(sumarDiasISO("2026-11-27", 1), "2026-11-28");
assert.equal(sumarDiasISO("2026-11-30", 1), "2026-12-01");
assert.equal(sumarDiasISO("2026-12-31", 1), "2027-01-01");
assert.equal(sumarDiasISO("2026-11-27", -6), "2026-11-21");
assert.equal(sumarDiasISO("", 3), "");

assert.equal(diaDeFecha("2026-11-27"), "2026-11-27");
assert.equal(diaDeFecha("2026-11-27T00:00:00.000Z"), "2026-11-27");
assert.equal(diaDeFecha(null), "");

assert.equal(diferenciaDias("2026-11-27", "2026-11-30"), 3);
assert.equal(diferenciaDias("2026-11-30", "2026-11-27"), -3);
assert.equal(diferenciaDias("", "2026-11-27"), 0);

assert.equal(porcentaje(1, 4), 25);
assert.equal(porcentaje(0, 0), 0);
assert.equal(porcentaje(5, 4), 100);
assert.equal(porcentaje(-1, 4), 0);

assert.equal(etiquetaDia("2026-11-27", hoy), "Hoy");
assert.equal(etiquetaDia("2026-11-28", hoy), "Mañana");
assert.equal(etiquetaDia("2026-11-26", hoy), "Ayer");
assert.equal(etiquetaDia("2026-11-30", hoy), "En 3 días");
assert.equal(etiquetaDia("2026-11-20", hoy), "Atrasado 7 días");
assert.equal(etiquetaDia("2026-12-30", hoy), "");

assert.deepEqual(partesFecha("2026-11-27"), {
  dia: "27",
  mes: "NOV",
  anio: "2026",
  vacio: false,
});
assert.equal(partesFecha("").vacio, true);

/* --- Inventario --------------------------------------------------- */

const inventario = resumenInventario({
  total: 100,
  activos: 80,
  inactivos: 20,
  disponibles: 50,
  asignados: 30,
  mantenimiento: 10,
  protegidos: 6,
  baja: 2,
});

assert.equal(inventario.novedad, 2);
assert.equal(inventario.operatividad, 50);
assert.equal(inventario.enCustodia, 30);
assert.equal(inventario.filas.length, 6);
assert.equal(inventario.filas[2].porcentaje, 10);

const inventarioSinInactivos = resumenInventario({ total: 10, activos: 10 });
assert.equal(inventarioSinInactivos.inactivos, 0);
assert.equal(inventarioSinInactivos.novedad, 0);

/* --- Requerimientos y Programmers --------------------------------- */

const origenes = [
  {
    tipo: "Programmer",
    codigo: "PRG-1",
    fecha: "2026-11-27T05:00:00.000Z",
    personal: 4,
    equiposReservados: 6,
    equiposEnCustodia: 2,
    equiposPendientes: 4,
  },
  {
    tipo: "Requirement",
    codigo: "REQ-1",
    fecha: "2026-11-28",
    personal: 2,
    equiposReservados: 3,
    equiposEnCustodia: 3,
    equiposPendientes: 0,
  },
  {
    tipo: "Programmer",
    codigo: "PRG-2",
    fecha: "2026-12-20",
    personal: 1,
    equiposReservados: 2,
    equiposEnCustodia: 0,
  },
  {
    tipo: "Requirement",
    codigo: "REQ-2",
    fecha: null,
    personal: 1,
    equiposReservados: 1,
    equiposEnCustodia: 0,
  },
];

const semana = resumenOrigenes(origenes, { dias: 7, hoy });
assert.equal(semana.total, 2);
assert.equal(semana.programmers, 1);
assert.equal(semana.requirements, 1);
assert.equal(semana.equiposReservados, 9);
assert.equal(semana.equiposEntregados, 5);
assert.equal(semana.equiposPendientes, 4);
assert.equal(semana.personal, 6);
assert.equal(semana.cumplimiento, 56);
assert.equal(semana.porAtender, 1);
assert.equal(semana.completos, 1);
assert.equal(semana.porTipo.Programmer.total, 1);
assert.equal(semana.porTipo.Programmer.equiposReservados, 6);
assert.equal(semana.porTipo.Programmer.equiposEntregados, 2);
assert.equal(semana.porTipo.Programmer.cumplimiento, 33);
assert.equal(semana.porTipo.Requirement.total, 1);
assert.equal(semana.porTipo.Requirement.cumplimiento, 100);

const mes = resumenOrigenes(origenes, { dias: 30, hoy });
assert.equal(mes.total, 3);
assert.equal(mes.equiposPendientes, 6);

assert.deepEqual(
  estadoOrigen({ personal: 1, equiposReservados: 2, equiposEnCustodia: 0 }),
  { clave: "pendiente", etiqueta: "Por entregar", tono: "marca", avance: 0, pendientes: 2 }
);
assert.equal(
  estadoOrigen({ personal: 1, equiposReservados: 2, equiposEnCustodia: 1 })
    .etiqueta,
  "En curso"
);
assert.equal(
  estadoOrigen({ personal: 1, equiposReservados: 2, equiposEnCustodia: 2 })
    .etiqueta,
  "Entregado"
);
assert.equal(estadoOrigen({ personal: 0, equiposReservados: 2 }).etiqueta, "Sin personal");
assert.equal(estadoOrigen({ personal: 1, equiposReservados: 0 }).etiqueta, "Sin equipos");

/* --- Cierres ------------------------------------------------------ */

const cierres = resumenCierres({
  personas: [
    {
      nombre: "Ana",
      creadas: 10,
      cerradas: 6,
      cierres: 6,
      promedioHorasCierre: 4,
      cierresPorRelevo: 1,
    },
    {
      nombre: "Luis",
      creadas: 5,
      cerradas: 4,
      cierres: 2,
      promedioHorasCierre: 10,
      cierresPorRelevo: 0,
    },
  ],
});

assert.equal(cierres.creadas, 15);
assert.equal(cierres.cerradas, 10);
assert.equal(cierres.abiertas, 5);
assert.equal(cierres.porRelevo, 1);
assert.equal(cierres.porcentajeCierre, 67);
// (4 h × 6 cierres + 10 h × 2 cierres) / 8 cierres
assert.equal(cierres.promedioHoras, 5.5);
assert.equal(cierres.lider.nombre, "Ana");
assert.equal(cierres.ranking.length, 2);
assert.equal(cierres.ranking[0].nombre, "Ana");
assert.equal(cierres.ranking[0].cerradas, 6);
assert.equal(cierres.ranking[1].promedioHoras, 10);

const sinCierres = resumenCierres(null);
assert.equal(sinCierres.creadas, 0);
assert.equal(sinCierres.porcentajeCierre, 0);
assert.equal(sinCierres.lider, null);
assert.deepEqual(sinCierres.ranking, []);

/* --- Casos especiales --------------------------------------------- */

const casos = resumenCasos([
  { estado: "Abierto", tipo: "Daño" },
  { estado: "En seguimiento", tipo: "Pérdida" },
  { estado: "Cerrado", tipo: "Daño", resolucion: { resultado: "Disponible" } },
  { estado: "Cerrado", tipo: "Otro", resolucion: { resultado: "Baja" } },
]);

assert.equal(casos.total, 4);
assert.equal(casos.abiertos, 1);
assert.equal(casos.seguimiento, 1);
assert.equal(casos.cerrados, 2);
assert.equal(casos.pendientes, 2);
assert.equal(casos.porcentajeResueltos, 50);
assert.equal(casos.porcentajeAbiertos, 25);
assert.equal(casos.porcentajeSeguimiento, 25);
assert.equal(casos.tipificados.dano, 2);
assert.equal(casos.tipificados.perdida, 1);
assert.equal(casos.tipificados.otro, 1);
assert.equal(casos.recientes.length, 2);
assert.equal(resumenCasos([]).total, 0);
assert.equal(resumenCasos([]).porcentajeResueltos, 0);

console.log("dashboardView: todas las pruebas pasaron");
