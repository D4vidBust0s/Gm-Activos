/**
 * Cálculos y textos del dashboard operativo.
 *
 * Todo lo que se muestra en el panel (porcentajes, avances por requerimiento,
 * cierres y casos) se calcula aquí para que la pantalla solo pinte y las
 * pruebas puedan validar las cuentas sin montar React.
 */

import { diaLocalISO } from "./operacionesView.js";

const numero = (valor) => Number(valor) || 0;

/** Día de hoy en formato YYYY-MM-DD (zona del navegador). */
export const hoyISO = () => diaLocalISO(new Date());

/** Suma (o resta) días a un día YYYY-MM-DD sin corrimientos de zona. */
export const sumarDiasISO = (dia, dias = 0) => {
  const [anio, mes, numeroDia] = String(dia ?? "").split("-").map(Number);
  if (!anio || !mes || !numeroDia) return "";

  return diaLocalISO(new Date(anio, mes - 1, numeroDia + numero(dias)));
};

/**
 * Día calendario de una fecha del backend.
 *
 * Los eventos del planner se guardan como fecha (no como instante): si llega
 * "2026-11-27" o "2026-11-27T00:00:00.000Z" el día es el mismo. Por eso se toma
 * la parte de fecha del texto antes de convertir a la zona del navegador.
 */
export const diaDeFecha = (valor) => {
  if (!valor) return "";

  if (typeof valor === "string") {
    const coincidencia = valor.match(/^(\d{4}-\d{2}-\d{2})/);
    if (coincidencia) return coincidencia[1];
  }

  const fecha = new Date(valor);
  return Number.isNaN(fecha.getTime()) ? "" : diaLocalISO(fecha);
};

/** Diferencia en días entre dos días YYYY-MM-DD (b - a). */
export const diferenciaDias = (desde, hasta) => {
  const inicio = new Date(`${desde}T00:00:00`);
  const fin = new Date(`${hasta}T00:00:00`);

  if (Number.isNaN(inicio.getTime()) || Number.isNaN(fin.getTime())) return 0;
  return Math.round((fin.getTime() - inicio.getTime()) / (24 * 60 * 60 * 1000));
};

/** Porcentaje entero y acotado entre 0 y 100. */
export const porcentaje = (parte, total) => {
  const base = numero(total);
  if (base <= 0) return 0;

  const valor = (numero(parte) / base) * 100;
  return Math.max(0, Math.min(100, Math.round(valor)));
};

export const formatearNumero = (valor) =>
  new Intl.NumberFormat("es-CO").format(numero(valor));

export const formatearPorcentaje = (valor) => `${porcentaje(valor, 100)}%`;

/** Día, mes corto y año de una fecha, listos para el bloque de calendario. */
export const partesFecha = (valor) => {
  const dia = diaDeFecha(valor);
  if (!dia) return { dia: "—", mes: "", anio: "", vacio: true };

  const [anio, mes, numeroDia] = dia.split("-");
  const nombreMes = new Intl.DateTimeFormat("es-CO", {
    month: "short",
  })
    .format(new Date(Number(anio), Number(mes) - 1, Number(numeroDia)))
    .replace(".", "")
    .toUpperCase();

  return { dia: numeroDia, mes: nombreMes, anio, vacio: false };
};

/** Etiqueta relativa: Hoy, Mañana, En 3 días, Atrasado 2 días. */
export const etiquetaDia = (valor, hoy = hoyISO()) => {
  const dia = diaDeFecha(valor);
  if (!dia) return "";

  const diferencia = diferenciaDias(hoy, dia);
  if (diferencia === 0) return "Hoy";
  if (diferencia === 1) return "Mañana";
  if (diferencia === -1) return "Ayer";
  if (diferencia > 1 && diferencia <= 7) return `En ${diferencia} días`;
  if (diferencia < -1) return `Atrasado ${Math.abs(diferencia)} días`;
  return "";
};

/** Fecha larga legible para el encabezado. */
export const fechaLarga = (fecha = new Date()) =>
  new Intl.DateTimeFormat("es-CO", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(fecha);

/* ------------------------------------------------------------------ *
 * Inventario
 * ------------------------------------------------------------------ */

/**
 * Distribución del inventario por estado operativo. El backend no cuenta los
 * equipos con novedad por separado: salen de la diferencia de los inactivos.
 */
export const resumenInventario = (equipos = {}) => {
  const total = numero(equipos.total);
  const activos = numero(equipos.activos);
  const inactivos =
    equipos.inactivos === undefined
      ? Math.max(0, total - activos)
      : numero(equipos.inactivos);
  const disponibles = numero(equipos.disponibles);
  const asignados = numero(equipos.asignados);
  const mantenimiento = numero(equipos.mantenimiento);
  const protegidos = numero(equipos.protegidos);
  const baja = numero(equipos.baja);
  const novedad = Math.max(
    0,
    inactivos - mantenimiento - protegidos - baja
  );

  const filas = [
    {
      clave: "disponibles",
      etiqueta: "Disponibles",
      detalle: "Activos sin custodia",
      valor: disponibles,
      porcentaje: porcentaje(disponibles, total),
      tono: "ok",
    },
    {
      clave: "asignados",
      etiqueta: "En custodia",
      detalle: "Entregados o reservados",
      valor: asignados,
      porcentaje: porcentaje(asignados, total),
      tono: "azul",
    },
    {
      clave: "mantenimiento",
      etiqueta: "Mantenimiento",
      detalle: "En taller o en proceso",
      valor: mantenimiento,
      porcentaje: porcentaje(mantenimiento, total),
      tono: "ambar",
    },
    {
      clave: "novedad",
      etiqueta: "Caso especial",
      detalle: "Inactivos por novedad",
      valor: novedad,
      porcentaje: porcentaje(novedad, total),
      tono: "rojo",
    },
    {
      clave: "protegidos",
      etiqueta: "Protegidos",
      detalle: "Fuera de operación",
      valor: protegidos,
      porcentaje: porcentaje(protegidos, total),
      tono: "violeta",
    },
    {
      clave: "baja",
      etiqueta: "De baja",
      detalle: "Retirados del inventario",
      valor: baja,
      porcentaje: porcentaje(baja, total),
      tono: "gris",
    },
  ];

  return {
    total,
    activos,
    inactivos,
    disponibles,
    asignados,
    mantenimiento,
    protegidos,
    baja,
    novedad,
    filas,
    operatividad: porcentaje(disponibles, total),
    enCustodia: porcentaje(asignados, total),
  };
};

/* ------------------------------------------------------------------ *
 * Requerimientos y Programmers
 * ------------------------------------------------------------------ */

const pendientesDeOrigen = (origen) => {
  if (origen?.equiposPendientes !== undefined && origen?.equiposPendientes !== null) {
    return Math.max(0, numero(origen.equiposPendientes));
  }

  return Math.max(
    0,
    numero(origen?.equiposReservados) - numero(origen?.equiposEnCustodia)
  );
};

/**
 * Prioriza los Programmer/Requirement aprobados o agendados de una ventana de
 * días y resume cuántos equipos faltan por entregar.
 */
export const resumenOrigenes = (
  origenes = [],
  { dias = 7, hoy = hoyISO() } = {}
) => {
  const ventana = Math.max(1, numero(dias));
  const fin = sumarDiasISO(hoy, ventana - 1);

  const lista = (Array.isArray(origenes) ? origenes : [])
    .filter((origen) => {
      const dia = diaDeFecha(origen?.fecha);
      return Boolean(dia) && dia >= hoy && dia <= fin;
    })
    .sort((a, b) => diaDeFecha(a?.fecha).localeCompare(diaDeFecha(b?.fecha)));

  const equiposReservados = lista.reduce(
    (total, origen) => total + numero(origen?.equiposReservados),
    0
  );
  const equiposEntregados = lista.reduce(
    (total, origen) => total + numero(origen?.equiposEnCustodia),
    0
  );
  const equiposPendientes = lista.reduce(
    (total, origen) => total + pendientesDeOrigen(origen),
    0
  );

  const porTipo = (tipo) => {
    const items = lista.filter((origen) => origen?.tipo === tipo);
    const reservados = items.reduce(
      (total, origen) => total + numero(origen?.equiposReservados),
      0
    );
    const entregados = items.reduce(
      (total, origen) => total + numero(origen?.equiposEnCustodia),
      0
    );

    return {
      total: items.length,
      equiposReservados: reservados,
      equiposEntregados: entregados,
      equiposPendientes: items.reduce(
        (total, origen) => total + pendientesDeOrigen(origen),
        0
      ),
      cumplimiento: porcentaje(entregados, reservados),
    };
  };

  return {
    lista,
    total: lista.length,
    programmers: lista.filter((origen) => origen?.tipo === "Programmer").length,
    requirements: lista.filter((origen) => origen?.tipo === "Requirement")
      .length,
    porTipo: {
      Programmer: porTipo("Programmer"),
      Requirement: porTipo("Requirement"),
    },
    porAtender: lista.filter((origen) => pendientesDeOrigen(origen) > 0).length,
    completos: lista.filter(
      (origen) =>
        numero(origen?.equiposReservados) > 0 && pendientesDeOrigen(origen) === 0
    ).length,
    sinEquipos: lista.filter(
      (origen) => numero(origen?.equiposReservados) === 0
    ).length,
    equiposReservados,
    equiposEntregados,
    equiposPendientes,
    personal: lista.reduce(
      (total, origen) => total + numero(origen?.personal),
      0
    ),
    cumplimiento: porcentaje(equiposEntregados, equiposReservados),
  };
};

/** Estado visual de un requerimiento y su avance de entrega de equipos. */
export const estadoOrigen = (origen = {}) => {
  const reservados = numero(origen.equiposReservados);
  const entregados = numero(origen.equiposEnCustodia);
  const pendientes = pendientesDeOrigen(origen);
  const avance = porcentaje(entregados, reservados);

  if (numero(origen.personal) === 0) {
    return {
      clave: "sin-personal",
      etiqueta: "Sin personal",
      tono: "gris",
      avance,
      pendientes,
    };
  }

  if (reservados === 0) {
    return {
      clave: "sin-equipos",
      etiqueta: "Sin equipos",
      tono: "gris",
      avance,
      pendientes,
    };
  }

  if (pendientes === 0) {
    return {
      clave: "completo",
      etiqueta: "Entregado",
      tono: "ok",
      avance,
      pendientes,
    };
  }

  if (entregados > 0) {
    return {
      clave: "en-curso",
      etiqueta: "En curso",
      tono: "azul",
      avance,
      pendientes,
    };
  }

  return {
    clave: "pendiente",
    etiqueta: "Por entregar",
    tono: "marca",
    avance,
    pendientes,
  };
};

/* ------------------------------------------------------------------ *
 * Cierres de equipos
 * ------------------------------------------------------------------ */

/** Totales de cierre del periodo a partir de /operaciones/desempeno. */
export const resumenCierres = (desempeno = null) => {
  const personas = Array.isArray(desempeno?.personas) ? desempeno.personas : [];
  const creadas = personas.reduce(
    (total, fila) => total + numero(fila.creadas),
    0
  );
  const cerradas = personas.reduce(
    (total, fila) => total + numero(fila.cerradas),
    0
  );
  const porRelevo = personas.reduce(
    (total, fila) => total + numero(fila.cierresPorRelevo),
    0
  );
  const cierres = personas.reduce(
    (total, fila) => total + numero(fila.cierres),
    0
  );
  const horas = personas.reduce(
    (total, fila) =>
      total + numero(fila.promedioHorasCierre) * numero(fila.cierres),
    0
  );

  const conCierres = personas
    .filter((fila) => numero(fila.cerradas) > 0)
    .sort((a, b) => numero(b.cerradas) - numero(a.cerradas));

  return {
    creadas,
    cerradas,
    porRelevo,
    abiertas: Math.max(0, creadas - cerradas),
    personas: personas.length,
    porcentajeCierre: porcentaje(cerradas, creadas),
    promedioHoras: cierres > 0 ? Math.round((horas / cierres) * 10) / 10 : 0,
    lider: conCierres[0] ?? null,
    ranking: conCierres.slice(0, 3).map((fila) => ({
      id: String(fila.id ?? fila.nombre ?? ""),
      nombre: String(fila.nombre ?? "Sin nombre"),
      cerradas: numero(fila.cerradas),
      creadas: numero(fila.creadas),
      promedioHoras: numero(fila.promedioHorasCierre),
    })),
  };
};

/* ------------------------------------------------------------------ *
 * Casos especiales
 * ------------------------------------------------------------------ */

/** Distribución de los casos especiales por estado y tipo. */
export const resumenCasos = (incidentes = []) => {
  const lista = Array.isArray(incidentes) ? incidentes : [];
  const porEstado = (estado) =>
    lista.filter((caso) => caso?.estado === estado).length;

  const abiertos = porEstado("Abierto");
  const seguimiento = porEstado("En seguimiento");
  const cerrados = porEstado("Cerrado");
  const total = lista.length;
  const pendientes = abiertos + seguimiento;

  return {
    total,
    abiertos,
    seguimiento,
    cerrados,
    pendientes,
    porcentajeResueltos: porcentaje(cerrados, total),
    porcentajeAbiertos: porcentaje(abiertos, total),
    porcentajeSeguimiento: porcentaje(seguimiento, total),
    porcentajeCerrados: porcentaje(cerrados, total),
    tipificados: {
      dano: lista.filter((caso) => caso?.tipo === "Daño").length,
      perdida: lista.filter((caso) => caso?.tipo === "Pérdida").length,
      otro: lista.filter((caso) => caso?.tipo === "Otro").length,
    },
    recientes: lista
      .filter((caso) => caso?.estado !== "Cerrado")
      .slice(0, 3),
  };
};
