/**
 * Etiquetas, filtros y formatos del inventario de GM-Activos.
 */

export const CLASE_ESTADO_EQUIPO = {
  Disponible: "equipment-status--disponible",
  Asignado: "equipment-status--asignado",
  Mantenimiento: "equipment-status--mantenimiento",
  Protegido: "equipment-status--protegido",
  Baja: "equipment-status--baja",
  Novedad: "equipment-status--novedad",
  Inactivo: "equipment-status--baja",
};

export const etiquetaEstado = (equipo) =>
  equipo?.estadoOperativo ||
  equipo?.subEstado ||
  (equipo?.estado === "Inactivo" ? "Inactivo" : "Disponible");

export const esEquipoEnCustodia = (equipo) =>
  Boolean(equipo?.enCustodia || equipo?.custodia);

export const claseEstado = (equipo) =>
  CLASE_ESTADO_EQUIPO[etiquetaEstado(equipo)] ?? "equipment-status--disponible";

export const esEquipoBaja = (equipo) =>
  equipo?.estado === "Inactivo" && equipo?.motivoInactivo === "Baja";

export const esEquipoAsignable = (equipo) =>
  equipo?.estado === "Activo" &&
  !esEquipoEnCustodia(equipo) &&
  (equipo?.subEstado === "Disponible" || equipo?.subEstado === "Asignado");

export const restriccionesTexto = (equipo) =>
  (Array.isArray(equipo?.restricciones) ? equipo.restricciones : [])
    .map((item) => (typeof item === "string" ? item : item?.texto))
    .map((texto) => String(texto ?? "").trim())
    .filter(Boolean);

export const observacionesTexto = (equipo) =>
  (Array.isArray(equipo?.observaciones) ? equipo.observaciones : [])
    .map((item) => item?.texto)
    .filter(Boolean);

export const filtrarEquipos = (
  equipos = [],
  { q = "", categoriaId = "", ubicacionId = "", estado = "", motivoInactivo = "" } = {}
) => {
  const termino = String(q ?? "").trim().toLowerCase();

  return (Array.isArray(equipos) ? equipos : []).filter((equipo) => {
    if (categoriaId && String(equipo?.categoria?.id) !== String(categoriaId)) return false;
    if (ubicacionId && String(equipo?.ubicacion?.id) !== String(ubicacionId)) return false;
    if (estado && equipo?.estado !== estado) return false;
    if (motivoInactivo && equipo?.motivoInactivo !== motivoInactivo) return false;

    if (!termino) return true;

    const texto = [
      equipo?.placa,
      equipo?.descripcion,
      equipo?.categoria?.nombre,
      equipo?.ubicacion?.nombre,
      ...observacionesTexto(equipo),
      ...restriccionesTexto(equipo),
    ]
      .join(" ")
      .toLowerCase();

    return texto.includes(termino);
  });
};

export const formatearFecha = (valor, opciones = {}) => {
  if (!valor) return "Sin fecha";

  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return "Sin fecha";

  return new Intl.DateTimeFormat("es-CO", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    ...opciones,
  }).format(fecha);
};

export const formatearFechaHora = (valor) => {
  if (!valor) return "Sin registro";

  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return "Sin registro";

  return new Intl.DateTimeFormat("es-CO", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(fecha);
};

export const formatearRangoReserva = (reserva) => {
  if (!reserva) return "";
  return `${formatearFechaHora(reserva.inicio)} → ${formatearFechaHora(reserva.fin)}`;
};

export const resumenDesdeEquipos = (equipos = []) => {
  const resumen = {
    total: equipos.length,
    activos: 0,
    inactivos: 0,
    disponibles: 0,
    asignados: 0,
    mantenimiento: 0,
    protegidos: 0,
    baja: 0,
    novedades: 0,
  };

  equipos.forEach((equipo) => {
    if (equipo?.estado === "Inactivo") {
      resumen.inactivos += 1;
      if (equipo.motivoInactivo === "Mantenimiento") resumen.mantenimiento += 1;
      if (equipo.motivoInactivo === "Protegido") resumen.protegidos += 1;
      if (equipo.motivoInactivo === "Baja") resumen.baja += 1;
      if (equipo.motivoInactivo === "Novedad") resumen.novedades += 1;
      return;
    }

    resumen.activos += 1;
    if (equipo?.enCustodia || equipo?.subEstado === "Asignado") {
      resumen.asignados += 1;
    } else {
      resumen.disponibles += 1;
    }
  });

  return resumen;
};
