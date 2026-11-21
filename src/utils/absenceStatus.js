/**
 * Estados de ausencia del planner, con la misma prioridad y colores de
 * GM-Citytv. Cuando una persona tiene más de una ausencia activa se muestra
 * la primera que coincida.
 */

import { rangoCubreFecha } from "./plannerDate.js";

export const ESTADOS_AUSENCIA = [
  {
    key: "permiso",
    source: "permissions",
    label: "Permiso",
    color: "#E9BD1A",
    textColor: "#000000",
  },
  {
    key: "incapacidad",
    source: "incapacitys",
    label: "Incapacidad",
    color: "red",
    textColor: "#DADADA",
  },
  {
    key: "vacaciones",
    source: "recess",
    label: "Vacaciones",
    color: "#dd6c21",
    textColor: "#000000",
  },
  {
    key: "licencia",
    source: "licenses",
    label: "Licencia",
    color: "#00094B",
    textColor: "#DADADA",
  },
  {
    key: "descanso",
    source: "breaks",
    label: "Descanso",
    color: "#2f800d",
    textColor: "#ffffff",
  },
  {
    key: "compensatorio",
    source: "compensatories",
    label: "Compensatorio",
    color: "#bc09e9",
    textColor: "#ffffff",
  },
];

export const obtenerDetalleAusencia = ({ id, fecha, ausencias } = {}) => {
  const idUsuario = String(id ?? "").trim();
  if (!idUsuario || !ausencias) return null;

  for (const estado of ESTADOS_AUSENCIA) {
    const registros = ausencias[estado.source];
    if (!Array.isArray(registros)) continue;

    const registro = registros.find((item) =>
      rangoCubreFecha([item], idUsuario, fecha)
    );

    if (registro) return { estado, registro };
  }

  return null;
};

export const obtenerEstadoAusencia = (args) =>
  obtenerDetalleAusencia(args)?.estado ?? null;
