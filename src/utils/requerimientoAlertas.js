/**
 * Aviso en tiempo real de Programmers/Requirements aprobados.
 *
 * Cuando GM Citytv aprueba un origen, el backend emite
 * `programmer:changed` o `requirements:changed` con
 * `{ action: "decided", id, estado }`. Estas utilidades detectan ese evento y
 * preparan el resumen que muestra el modal, sin depender de React.
 */

export const ESTADOS_APROBADOS = ["Aprobada", "Agendado"];

export const TIPOS_ORIGEN = ["Programmer", "Requirement"];

/** Clave única del origen para deduplicar avisos. */
export const claveOrigen = (tipo, id) => `${tipo ?? ""}:${id ?? ""}`;

/** ¿El evento del socket corresponde a una aprobación? */
export const esAprobacionRequerimiento = (evento) => {
  const accion = String(evento?.action ?? "").toLowerCase();
  const estado = String(evento?.estado ?? "");

  return accion === "decided" && ESTADOS_APROBADOS.includes(estado);
};

/** Horario legible del evento: "08:00 – 17:00" o "Todo el día". */
export const horarioOrigen = (horaInicio, horaFin) => {
  const inicio = String(horaInicio ?? "").trim().slice(0, 5);
  const fin = String(horaFin ?? "").trim().slice(0, 5);

  if (!inicio && !fin) return "Todo el día";
  if (inicio && fin) return `${inicio} – ${fin}`;
  return inicio || fin;
};

/**
 * Resumen del detalle de `/assignments/elegibles/:tipo/:id` para el modal.
 * Los equipos se recortan a seis para que la ventana no crezca sin control;
 * cada uno conserva su imagen para el mini listado.
 */
export const resumenAlerta = (detalle = {}) => {
  const origen = detalle?.origen ?? {};
  const equipos = Array.isArray(detalle?.equipos) ? detalle.equipos : [];
  const trabajadores = Array.isArray(detalle?.trabajadores)
    ? detalle.trabajadores
    : [];

  return {
    tipo: origen.tipo,
    id: String(origen.id ?? ""),
    codigo: String(origen.codigo ?? "").trim() || "Sin código",
    nombre: String(origen.nombre ?? "").trim() || "Sin nombre",
    estado: String(origen.estado ?? "").trim(),
    fecha: origen.fecha ?? null,
    horaInicio: origen.horaInicio ?? "",
    horaFin: origen.horaFin ?? "",
    personal:
      Number(detalle?.resumen?.trabajadores) || trabajadores.length || 0,
    equipos: Number(detalle?.resumen?.equipos) || equipos.length || 0,
    equiposDetalle: equipos.slice(0, 6).map((equipo) => ({
      id: String(equipo?.equipoId ?? equipo?.id ?? ""),
      placa: String(equipo?.placa ?? "").trim(),
      descripcion: String(equipo?.descripcion ?? "").trim(),
      imagen: equipo?.imagen ?? null,
    })),
    trabajadores: trabajadores
      .map((trabajador) => String(trabajador?.nombre ?? "").trim())
      .filter(Boolean)
      .slice(0, 6),
  };
};
