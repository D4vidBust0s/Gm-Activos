/**
 * Presentación de los pendientes operativos y del acta de turno.
 *
 * Todo el texto que ve el almacenista sale de aquí para que el tablero, el
 * indicador superior y el dashboard cuenten lo mismo.
 */

import { formatearFechaHora } from "./equipmentView.js";

export const TIPOS_PENDIENTE = {
  Assignment: "Assignment",
  Mantenimiento: "Mantenimiento",
  Seguimiento: "Seguimiento",
  Caso: "Caso especial",
};

export const SEVERIDADES = ["critica", "vencida", "por_vencer", "en_tiempo"];

export const ETIQUETA_SEVERIDAD = {
  critica: "Crítica",
  vencida: "Vencida",
  por_vencer: "Por vencer",
  en_tiempo: "En tiempo",
};

export const CLASE_SEVERIDAD = {
  critica: "operaciones-severidad--critica",
  vencida: "operaciones-severidad--vencida",
  por_vencer: "operaciones-severidad--por-vencer",
  en_tiempo: "operaciones-severidad--en-tiempo",
};

export const ETIQUETA_ESTADO_TURNO = {
  Abierto: "Abierta (sin recibir)",
  Recibido: "Recibida",
  Cerrado: "Cerrada",
  Anulado: "Anulada",
};

export const RUTAS_ACCION = {
  Assignment: "/assignments",
  Mantenimiento: "/equipment/maintenance",
  Seguimiento: "/equipment/maintenance/monitoring",
  Caso: "/assignments/cases",
};

export const etiquetaSeveridad = (severidad) =>
  ETIQUETA_SEVERIDAD[severidad] ?? "En tiempo";

export const etiquetaEstadoTurno = (estado) =>
  ETIQUETA_ESTADO_TURNO[estado] ?? String(estado ?? "");

export const claseSeveridad = (severidad) =>
  CLASE_SEVERIDAD[severidad] ?? CLASE_SEVERIDAD.en_tiempo;

export const esCritico = (item) =>
  item?.severidad === "critica" || item?.severidad === "vencida";

/**
 * Día local de un instante en formato YYYY-MM-DD, el mismo que devuelve
 * <input type="date">. Se usa la zona del navegador para que el filtro
 * coincida con la fecha que muestran las tablas.
 */
export const diaLocalISO = (fecha = new Date()) => {
  const valor = fecha instanceof Date ? fecha : new Date(fecha);
  if (Number.isNaN(valor.getTime())) return "";

  const local = new Date(valor.getTime() - valor.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
};

/** ¿El instante cae en el día local indicado? Sin día elegido, todo pasa. */
export const esDelDia = (valor, dia) => {
  if (!dia) return true;
  if (!valor) return false;

  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return false;

  return diaLocalISO(fecha) === dia;
};

/** Actas abiertas el día elegido (mismo dato que la columna "Abierta"). */
export const filtrarTurnosPorDia = (turnos, dia) => {
  const lista = Array.isArray(turnos) ? turnos : [];
  if (!dia) return lista;

  return lista.filter((turno) => esDelDia(turno?.abiertoEn, dia));
};

/**
 * Día siguiente YYYY-MM-DD. El backend expande "hasta" al final de ese día y
 * parsea las fechas como medianoche UTC; pedir hasta el día siguiente y
 * recortar en el cliente evita perder actas cerca de la medianoche.
 */
export const diaSiguiente = (dia) => {
  const [anio, mes, numero] = String(dia ?? "").split("-").map(Number);
  if (!anio || !mes || !numero) return "";

  return diaLocalISO(new Date(anio, mes - 1, numero + 1));
};

/** Día YYYY-MM-DD legible, sin corrimientos de zona. */
export const formatearDia = (dia) => {
  const valor = String(dia ?? "").trim();
  const [anio, mes, numero] = valor.split("-").map(Number);
  if (!anio || !mes || !numero) return valor;

  return new Intl.DateTimeFormat("es-CO", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(anio, mes - 1, numero));
};

/** Edad legible: 3 h, 2 d 4 h. */
export const formatearEdad = (horas) => {
  const total = Math.max(0, Number(horas) || 0);
  if (total < 1) return "menos de 1 h";
  if (total < 24) return `${Math.floor(total)} h`;

  const dias = Math.floor(total / 24);
  const resto = Math.floor(total % 24);
  return resto > 0 ? `${dias} d ${resto} h` : `${dias} d`;
};

/** Texto de vencimiento para la columna de antigüedad. */
export const textoVencimiento = (item) => {
  if (!item?.venceEn) return "Sin fecha";

  const horas = Number(item.horasVencidas) || 0;
  if (item.severidad === "vencida" || item.severidad === "critica") {
    return `Vencida hace ${formatearEdad(horas)}`;
  }

  const restantes = Math.max(
    0,
    (new Date(item.venceEn).getTime() - Date.now()) / (60 * 60 * 1000)
  );
  return restantes < 1 ? "Vence en menos de 1 h" : `Vence en ${formatearEdad(restantes)}`;
};

export const resumenPendientes = (items = []) => {
  const lista = Array.isArray(items) ? items : [];
  const porTipo = lista.reduce((acc, item) => {
    acc[item.tipo] = (acc[item.tipo] ?? 0) + 1;
    return acc;
  }, {});

  return {
    total: lista.length,
    criticas: lista.filter((item) => item.severidad === "critica").length,
    vencidas: lista.filter((item) => item.severidad === "vencida").length,
    porVencer: lista.filter((item) => item.severidad === "por_vencer").length,
    porTipo,
    equipos: lista.reduce(
      (total, item) => total + (Array.isArray(item.equipos) ? item.equipos.length : 0),
      0
    ),
  };
};

export const rutaAccion = (item) => RUTAS_ACCION[item?.tipo] ?? "/operaciones";

/**
 * Referencia del pendiente en el acta. Es la misma que usa el backend:
 * los mantenimientos y seguimientos se identifican por equipo + mantenimiento.
 */
export const refPendiente = (item) => {
  if (!item) return "";
  if (item.tipo === "Mantenimiento" || item.tipo === "Seguimiento") {
    return `${item.equipoId ?? ""}:${item.mantenimientoId ?? item.id ?? ""}`;
  }
  return String(item.id ?? "");
};

/** Ítems del acta que siguen abiertos (los excluidos no cuentan). */
export const itemsAbiertosActa = (turno) =>
  (turno?.items ?? []).filter((item) => item.incluido && !item.cerradoAntesDeRecibir);

export const resumenTurno = (turno) => {
  const items = Array.isArray(turno?.items) ? turno.items : [];
  return {
    total: items.filter((item) => item.incluido).length,
    excluidos: items.filter((item) => !item.incluido).length,
    criticos: items.filter(
      (item) => item.incluido && item.severidadAlAbrir === "critica"
    ).length,
    assignments: items.filter((item) => item.tipo === "Assignment" && item.incluido)
      .length,
    mantenimientos: items.filter(
      (item) => item.tipo === "Mantenimiento" && item.incluido
    ).length,
    seguimientos: items.filter(
      (item) => item.tipo === "Seguimiento" && item.incluido
    ).length,
    casos: items.filter((item) => item.tipo === "Caso" && item.incluido).length,
  };
};

/** Instante en milisegundos; `NaN` cuando el valor no es una fecha. */
const instanteMs = (valor) => {
  if (valor === null || valor === undefined || valor === "") return NaN;

  const fecha = valor instanceof Date ? valor : new Date(valor);
  return fecha.getTime();
};

/**
 * Actas abiertas que el usuario debe recibir, de la más antigua a la más nueva.
 * Es la lista que alimenta la puerta de recepción obligatoria.
 */
export const actasPorRecibir = (turno) =>
  (Array.isArray(turno?.porRecibir) ? turno.porRecibir : [])
    .filter((acta) => Boolean(acta?.id) && acta?.estado === "Abierto")
    .sort((a, b) => {
      const valorA = instanteMs(a?.abiertoEn);
      const valorB = instanteMs(b?.abiertoEn);
      const ordenA = Number.isNaN(valorA) ? Number.POSITIVE_INFINITY : valorA;
      const ordenB = Number.isNaN(valorB) ? Number.POSITIVE_INFINITY : valorB;
      return ordenA - ordenB;
    });

/**
 * Conteos del acta que se muestran al recibir. Usa los ítems reales y cae al
 * resumen guardado por el backend cuando el acta no trae detalle.
 */
export const resumenRecepcion = (acta) => {
  const items = Array.isArray(acta?.items) ? acta.items : [];
  const incluidos = items.filter((item) => item.incluido);
  const respaldo = acta?.resumen ?? {};
  const tieneItems = items.length > 0;

  const numero = (valor, porDefecto = 0) => {
    const convertido = Number(valor);
    return Number.isFinite(convertido) ? convertido : porDefecto;
  };
  const contar = (tipo) => incluidos.filter((item) => item.tipo === tipo).length;

  return {
    total: tieneItems ? incluidos.length : numero(respaldo.total),
    criticos: tieneItems
      ? incluidos.filter((item) => item.severidadAlAbrir === "critica").length
      : numero(respaldo.criticos),
    assignments: tieneItems ? contar("Assignment") : numero(respaldo.assignments),
    mantenimientos: tieneItems
      ? contar("Mantenimiento")
      : numero(respaldo.mantenimientos),
    seguimientos: tieneItems ? contar("Seguimiento") : numero(respaldo.seguimientos),
    casos: tieneItems ? contar("Caso") : numero(respaldo.casos),
    excluidos: items.filter((item) => !item.incluido).length,
  };
};

/** Frase breve que explica cómo se está entregando el turno. */
export const descripcionEntregaTurno = (acta) => {
  const saliente = String(acta?.saliente?.nombre ?? "").trim() || "Otro almacenista";
  const { total, criticos } = resumenRecepcion(acta);
  const fecha = formatearFechaHora(acta?.abiertoEn);
  const cuando = fecha === "Sin registro" ? "" : ` el ${fecha}`;

  if (total === 0) {
    return `${saliente} te entregó el turno${cuando} sin pendientes.`;
  }

  const pendientes = `${total} pendiente${total === 1 ? "" : "s"}`;
  const detalle =
    criticos > 0
      ? `${pendientes} (${criticos} crítico${criticos === 1 ? "" : "s"})`
      : pendientes;

  return `${saliente} te entregó el turno${cuando} con ${detalle}.`;
};

/** Horas transcurridas desde que se abrió el acta (0 si no hay fecha válida). */
export const horasDesdeEntrega = (acta, ahora = Date.now()) => {
  const inicio = instanteMs(acta?.abiertoEn);
  const fin = ahora instanceof Date ? ahora.getTime() : Number(ahora);
  if (Number.isNaN(inicio) || !Number.isFinite(fin)) return 0;

  return Math.max(0, (fin - inicio) / (60 * 60 * 1000));
};

/** Valida el formulario de entrega antes de llamar a la API. */
export const validarEntregaTurno = ({ entranteId, items = [] } = {}) => {
  if (!String(entranteId ?? "").trim()) {
    return { error: "Selecciona el almacenista que recibe el turno." };
  }

  const lista = Array.isArray(items) ? items : [];

  for (const item of lista) {
    if (!item.incluido && !String(item.nota ?? "").trim()) {
      return {
        error: `Escribe la nota para excluir ${item.codigo || item.titulo}.`,
      };
    }
    if (
      item.incluido &&
      item.severidadAlAbrir === "critica" &&
      !String(item.nota ?? "").trim()
    ) {
      return {
        error: `El pendiente crítico ${item.codigo || item.titulo} necesita una nota.`,
      };
    }
  }

  return { items: lista };
};

/** Mensaje corto del bloqueo devuelto por la API (HTTP 409). */
export const mensajeBloqueo = (error) => {
  const bloqueo = error?.response?.data?.bloqueo ?? error?.bloqueo ?? null;
  const codigo = error?.response?.data?.codigo ?? error?.codigo ?? "";

  if (codigo === "CIERRES_PENDIENTES") {
    return "El trabajador tiene cierres vencidos: resuélvelos antes de entregar equipo nuevo.";
  }
  if (codigo === "RECEPCION_PENDIENTE") {
    return "Tienes un acta de turno sin recibir: recíbela antes de continuar.";
  }
  if (codigo === "WIP_MANTENIMIENTO") {
    return "Tienes demasiados mantenimientos en proceso: cierra alguno o pide autorización.";
  }

  return (
    error?.message ||
    bloqueo?.items?.[0]?.titulo ||
    "La operación quedó bloqueada por un pendiente vencido."
  );
};
