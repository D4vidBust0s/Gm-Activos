/**
 * Etiquetas, filtros y validaciones de las Assignments de equipos.
 *
 * La Assignment es la custodia de un trabajador. La recepción se registra a
 * nombre del almacenista o del trabajador con su cédula y PIN de 4 dígitos.
 */

import { formatearFecha, formatearFechaHora } from "./equipmentView.js";

export const PIN_POR_DEFECTO = "0000";

export const ETIQUETAS_METODO_ACEPTACION = {
  almacenista: "Almacenista",
  cedula_pin: "Cédula + PIN",
  app: "App móvil",
  temporal: "Código temporal (histórico)",
};

export const etiquetaMetodoAceptacion = (metodo) =>
  ETIQUETAS_METODO_ACEPTACION[String(metodo ?? "").trim()] || "Sin definir";

export const normalizarCedula = (valor) =>
  String(valor ?? "").replace(/\D+/g, "");

/**
 * Valida el formulario de confirmación de entrega.
 * Devuelve { error } o { payload } listo para POST /assignments/:id/aceptar.
 */
export const validarFormularioAceptacion = ({
  metodo = "almacenista",
  cedula = "",
  pin = "",
  revisadoFisicamente = false,
} = {}) => {
  if (!revisadoFisicamente) {
    return {
      error: "Confirma que el trabajador revisó y recibió los equipos.",
    };
  }

  if (metodo === "almacenista") {
    return {
      payload: {
        metodo: "almacenista",
        revisadoFisicamente: true,
      },
    };
  }

  if (metodo === "cedula_pin") {
    const cedulaNormalizada = normalizarCedula(cedula);
    if (!cedulaNormalizada) {
      return { error: "Escribe el número de cédula del trabajador." };
    }

    const pinNormalizado = String(pin ?? "").trim();
    if (!/^\d{4}$/.test(pinNormalizado)) {
      return { error: "El PIN debe tener 4 dígitos." };
    }

    return {
      payload: {
        metodo: "cedula_pin",
        cedula: cedulaNormalizada,
        pin: pinNormalizado,
        revisadoFisicamente: true,
      },
    };
  }

  if (metodo === "app") {
    return {
      error:
        "La aceptación desde la app móvil aún no está habilitada. Usa al almacenista o la cédula y el PIN del trabajador.",
    };
  }

  return { error: "Selecciona cómo se registra la recepción." };
};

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
    return { error: "La Assignment no tiene equipos para cerrar" };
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

/* --- Adicionales no inventariables ---------------------------------- */

export const LARGO_MAX_DESCRIPCION_ADICIONAL = 200;

/**
 * Valida un adicional antes de enviarlo al backend.
 * La descripción es opcional; la cantidad es entera y obligatoria.
 */
export const validarAdicional = ({ descripcion = "", cantidad } = {}) => {
  const descripcionFinal = String(descripcion ?? "").trim();

  if (descripcionFinal.length > LARGO_MAX_DESCRIPCION_ADICIONAL) {
    return {
      error: `La descripción no puede superar ${LARGO_MAX_DESCRIPCION_ADICIONAL} caracteres`,
    };
  }

  const cantidadFinal = Number(cantidad);
  if (
    !Number.isInteger(cantidadFinal) ||
    cantidadFinal < 1 ||
    cantidadFinal > 999
  ) {
    return {
      error: "La cantidad debe ser un número entero entre 1 y 999",
    };
  }

  return {
    payload: {
      descripcion: descripcionFinal,
      cantidad: cantidadFinal,
    },
  };
};

export const resumenAdicionales = (adicionales = []) => {
  const lista = Array.isArray(adicionales) ? adicionales : [];
  return {
    lineas: lista.length,
    unidades: lista.reduce(
      (total, item) => total + (Number(item?.cantidad) || 0),
      0
    ),
  };
};

export const textoAdicional = (item = {}) =>
  `${Number(item?.cantidad) || 0} × ${
    String(item?.descripcion ?? "").trim() || "sin descripción"
  }`;

