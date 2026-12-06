import assert from "node:assert/strict";
import test from "node:test";

import {
  calcularBloqueTurno,
  construirVistaPlanner,
  grupoPerteneceAVariante,
  normalizarVariante,
} from "./plannerReadOnly.js";
import {
  formatearFechaPlanner,
  mismoDia,
  rangoCubreFecha,
} from "./plannerDate.js";

const FECHA = new Date(2026, 10, 18, 0, 0, 0);

const groups = [
  { _id: "g1", nombre: "Grupo uno", mainplanner: "MainPlanner", logo: "" },
  { _id: "g2", nombre: "Grupo plus", mainplanner: "MainPlanner +", logo: "" },
];

const payroll = [
  {
    _id: "p1",
    nombres: "Ana",
    apellidos: "Uno",
    cargo: "Camarógrafo",
    grupoID: "g1",
    activo: true,
    subGrupo: 1,
  },
  {
    _id: "p2",
    nombres: "Beto",
    apellidos: "Dos",
    cargo: "Camarógrafo",
    grupoID: "g1",
    activo: true,
    subGrupo: 2,
  },
  {
    _id: "p3",
    nombres: "Inactivo",
    apellidos: "Tres",
    cargo: "Camarógrafo",
    grupoID: "g1",
    activo: false,
  },
  {
    _id: "p4",
    nombres: "UserBalancer-1",
    apellidos: "",
    cargo: "USERBALANCER",
    grupoID: "g1",
    activo: true,
  },
  {
    _id: "p5",
    nombres: "Plus",
    apellidos: "Cinco",
    cargo: "Camarógrafo",
    grupoID: "g2",
    activo: true,
  },
];

const programs = [
  {
    _id: "pg1",
    nombre: "Programa uno",
    Color: "#123456",
    Start: new Date(2026, 10, 18, 8, 0),
    End: new Date(2026, 10, 18, 9, 0),
  },
];

const programmers = [
  {
    _id: "pr1",
    Nombre: "Comercial Abdoplan",
    Color: "red",
    Time_in: new Date(2026, 10, 18, 13, 0),
    Time_out: new Date(2026, 10, 18, 18, 0),
  },
];

const shifts = [
  {
    _id: "s1",
    ID_user: "p1",
    Fecha_clave: new Date(2026, 10, 18, 0, 0),
    Inicio_main: new Date(2026, 10, 18, 13, 0),
    Out: new Date(2026, 10, 18, 18, 0),
    Type: "Programmer",
    Event_name: "pr1",
    Color: "red",
  },
];

const ausencias = {
  permissions: [
    {
      Id_Empleado: "p2",
      FechaInicio: new Date(2026, 10, 17),
      FechaFinal: new Date(2026, 10, 19),
    },
  ],
  incapacitys: [
    {
      Id_Empleado: "p2",
      FechaInicio: new Date(2026, 10, 18),
      FechaFinal: new Date(2026, 10, 18),
    },
  ],
  recess: [],
  licenses: [],
  breaks: [],
  compensatories: [],
};

const substitutions = [
  {
    _id: "sub1",
    ID_user_main: "p2",
    ID_grupo_der: "g1",
    Fecha_dia: new Date(2026, 10, 18),
    NombreLeft: "Reemplazo Uno",
  },
];

test("normaliza la variante y filtra los grupos correctos", () => {
  assert.equal(normalizarVariante("mainplanner-plus"), "mainplanner-plus");
  assert.equal(normalizarVariante("MainPlanner +"), "mainplanner-plus");
  assert.equal(normalizarVariante("MainPlanner"), "mainplanner");

  assert.equal(grupoPerteneceAVariante(groups[0], "mainplanner"), true);
  assert.equal(grupoPerteneceAVariante(groups[0], "mainplanner-plus"), false);
  assert.equal(grupoPerteneceAVariante(groups[1], "mainplanner-plus"), true);
});

test("construye solo el grupo de la variante y excluye inactivos", () => {
  const vista = construirVistaPlanner({
    groups,
    payroll,
    shifts,
    programs,
    programmers,
    ausencias,
    substitutions,
    fecha: FECHA,
    variante: "mainplanner",
  });

  assert.equal(vista.grupos.length, 1);
  assert.equal(vista.grupos[0].id, "g1");
  assert.deepEqual(
    vista.grupos[0].personas.map((persona) => persona.id),
    ["p1", "p2", "p4"]
  );
  assert.equal(vista.resumen.personas, 3);
  assert.equal(vista.resumen.ausentes, 1);
  assert.equal(vista.resumen.conTurno, 1);
});

test("la variante MainPlanner+ no mezcla grupos", () => {
  const vista = construirVistaPlanner({
    groups,
    payroll,
    fecha: FECHA,
    variante: "mainplanner-plus",
  });

  assert.equal(vista.grupos.length, 1);
  assert.equal(vista.grupos[0].id, "g2");
  assert.equal(vista.grupos[0].personas[0].nombreVisible, "Plus Cinco");
});

test("prioriza permiso sobre incapacidad y muestra el reemplazo", () => {
  const vista = construirVistaPlanner({
    groups,
    payroll,
    shifts,
    programs,
    programmers,
    ausencias,
    substitutions,
    fecha: FECHA,
    variante: "mainplanner",
  });

  const beto = vista.grupos[0].personas.find((persona) => persona.id === "p2");
  assert.equal(beto.estado.key, "permiso");
  assert.equal(beto.reemplazo, "Reemplazo Uno");
});

test("abrevia los nombres de UserBalancer", () => {
  const vista = construirVistaPlanner({
    groups,
    payroll,
    fecha: FECHA,
    variante: "mainplanner",
  });

  const balancer = vista.grupos[0].personas.find(
    (persona) => persona.id === "p4"
  );
  assert.equal(balancer.esBalancer, true);
  assert.equal(balancer.nombreVisible, "UB-1");
});

test("calcula posición y ancho del turno como el planner", () => {
  const turno = calcularBloqueTurno(shifts[0], {
    programs,
    programmers,
    fechaBase: FECHA,
  });

  assert.equal(turno.left, 1560);
  assert.equal(turno.width, 600);
  assert.equal(turno.label, "Comercial Abdoplan");
  assert.equal(turno.color, "red");
});

test("un turno Null conserva el ancho fijo de 60 px", () => {
  const turno = calcularBloqueTurno(
    {
      _id: "s2",
      Type: "Null",
      Event_name: "Null-30",
      Inicio_main: new Date(2026, 10, 18, 8, 0),
      Out: new Date(2026, 10, 18, 8, 30),
    },
    { fechaBase: FECHA }
  );

  assert.equal(turno.left, 960);
  assert.equal(turno.width, 60);
  assert.equal(turno.label, "");
});

test("compara fechas por día local y rangos inclusivos", () => {
  assert.equal(
    mismoDia(new Date(2026, 10, 18, 23, 59), new Date(2026, 10, 18, 0, 1)),
    true
  );
  assert.equal(
    mismoDia(new Date(2026, 10, 18), new Date(2026, 10, 19)),
    false
  );

  assert.equal(rangoCubreFecha(ausencias.permissions, "p2", FECHA), true);
  assert.equal(rangoCubreFecha(ausencias.permissions, "p1", FECHA), false);
});

test("formatea la fecha y no rompe con datos vacíos", () => {
  assert.match(formatearFechaPlanner(FECHA), /18 de noviembre de 2026/);

  const vista = construirVistaPlanner({
    groups: [],
    payroll: [],
    fecha: FECHA,
  });
  assert.deepEqual(vista.grupos, []);
  assert.equal(vista.resumen.personas, 0);
});

test("etiqueta un Programmer eliminado sin mostrar el ObjectId", () => {
  const bloque = calcularBloqueTurno(
    {
      _id: "s2",
      Type: "Programmer",
      Event_name: "64b000000000000000000001",
      Inicio_main: new Date(2026, 10, 18, 13, 0),
      Out: new Date(2026, 10, 18, 15, 0),
      Color: "red",
    },
    { programs: [], programmers: [], stacks: [], fechaBase: FECHA }
  );

  assert.equal(bloque.label, "Programmer eliminado");
});
