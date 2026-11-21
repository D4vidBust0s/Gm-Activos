/**
 * Etiquetas, filtros y validaciones de las Assignments de equipos.
 *
 * La Assignment es la custodia de un trabajador. El código de aprobación es
 * temporal (fase de pruebas) y se reemplazará por la app móvil.
 */

import { formatearFecha, formatearFechaHora } from "./equipmentView.js";

export const CODIGO_TEMPORAL_FALLBACK = "123";

export const ESTADOS_ASSIGNMENT = ["Pendiente", "Activa", "Cerrada", "Anulada"];

export const CLASE_ESTADO_ASSIGNMENT = {
  Pendiente: "assignment-status--pendiente",
  Activa: "assignment-status--activa",
  Cerrada: "assignment-status--cerrada",
  Anulada: "assignment-status--anulada",
};

export const RESULTADOS_DESCARGA = ["Sin novedad", "Con novedad"];

export const TIPOS_NOVEDAD = ["Daño", "Pérdida", "Otro"];

export const ACCIONES_NOVEDAD = ["Mantenimiento", "Caso especial"];

export const etiquetaEstadoAssignment = (assignment) =>
  assignment?.estado || "Pendiente";

export const claseEstadoAssignment = (assignment) =>
  CLASE_ESTADO_ASSIGNMENT[etiquetaEstadoAssignment(assignment)] ??
  "assignment-status--pendiente";

export const esAssignmentPendiente = (assignment) =>
  assignment?.estado === "Pendiente";

export const esAssignmentActiva = (assignment) => assignment?.estado === "Activa";

export const formatearFechaAssignment = (valor) => formatearFecha(valor);

export const formatearFechaHoraAssignment = (valor) => formatearFechaHora(valor);

/** "1 equipo" / "3 equipos": evita los textos con "(s)". */
export const pluralizar = (cantidad, singular, plural) => {
  const total = Number(cantidad) || 0;
  return `${total} ${total === 1 ? singular : plural}`;
};

export const formatearOrigen = (assignment) => {
  const origen = assignment?.origen ?? {};
  const codigo = origen.codigo || origen.nombre || "Sin origen";
  const nombre = origen.codigo && origen.nombre ? ` · ${origen.nombre}` : "";
  return `${codigo}${nombre}`;
};

export const resumenDesdeAssignments = (assignments = []) => {
  const lista = Array.isArray(assignments) ? assignments : [];

  return {
    total: lista.length,
    pendientes: lista.filter((item) => item.estado === "Pendiente").length,
    activas: lista.filter((item) => item.estado === "Activa").length,
    cerradas: lista.filter((item) => item.estado === "Cerrada").length,
    anuladas: lista.filter((item) => item.estado === "Anulada").length,
    equipos: lista.reduce(
      (total, item) => total + (Array.isArray(item.equipos) ? item.equipos.length : 0),
      0
    ),
  };
};

/** Estado inicial del formulario de descarga por equipo. */
export const crearEstadosDescarga = (equipos = []) =>
  (Array.isArray(equipos) ? equipos : []).reduce((acc, equipo) => {
    acc[equipo.equipoId] = {
      resultado: "Sin novedad",
      novedadTipo: "Daño",
      novedadDescripcion: "",
      accionNovedad: "Mantenimiento",
    };
    return acc;
  }, {});

/**
 * Valida el formulario de descarga completo.
 * Devuelve { error } o { items, resultado }.
 */
export const validarFormularioDescarga = ({
  equipos = [],
  estados = {},
  revisadoFisicamente = false,
} = {}) => {
  if (!revisadoFisicamente) {
    return { error: "Confirma que revisaste físicamente los equipos" };
  }

  const lista = Array.isArray(equipos) ? equipos : [];
  if (lista.length === 0) {
    return { error: "La Assignment no tiene equipos para descargar" };
  }

  const items = [];

  for (const equipo of lista) {
    const estado = estados[equipo.equipoId];

    if (!estado || !RESULTADOS_DESCARGA.includes(estado.resultado)) {
      return {
        error: `Indica el resultado del equipo ${equipo.placa || equipo.equipoId}`,
      };
    }

    if (estado.resultado === "Sin novedad") {
      items.push({ equipoId: equipo.equipoId, resultado: "Sin novedad" });
      continue;
    }

    if (!TIPOS_NOVEDAD.includes(estado.novedadTipo)) {
      return {
        error: `Selecciona el tipo de novedad del equipo ${
          equipo.placa || equipo.equipoId
        }`,
      };
    }

    if (!String(estado.novedadDescripcion ?? "").trim()) {
      return {
        error: `Describe la novedad del equipo ${equipo.placa || equipo.equipoId}`,
      };
    }

    if (!ACCIONES_NOVEDAD.includes(estado.accionNovedad)) {
      return {
        error: `Selecciona el destino del equipo ${equipo.placa || equipo.equipoId}`,
      };
    }

    items.push({
      equipoId: equipo.equipoId,
      resultado: "Con novedad",
      novedadTipo: estado.novedadTipo,
      novedadDescripcion: String(estado.novedadDescripcion).trim(),
      accionNovedad: estado.accionNovedad,
    });
  }

  return {
    items,
    resultado: items.some((item) => item.resultado === "Con novedad")
      ? "Con novedad"
      : "Sin novedad",
  };
};

export const resumenDescarga = (items = []) => {
  const lista = Array.isArray(items) ? items : [];
  return {
    total: lista.length,
    sinNovedad: lista.filter((item) => item.resultado === "Sin novedad").length,
    conNovedad: lista.filter((item) => item.resultado === "Con novedad").length,
  };
};

export const motivoAnulacionValido = (motivo) =>
  Boolean(String(motivo ?? "").trim());
