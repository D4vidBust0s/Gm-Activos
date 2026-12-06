import { createContext, useContext } from "react";

/**
 * Estado global de Operaciones: resumen de pendientes y turno del almacenista.
 * El proveedor vive en OperacionesProvider.
 */
export const OperacionesContext = createContext(null);

const VALOR_POR_DEFECTO = {
  usuario: null,
  resumen: null,
  turno: null,
  cargando: false,
  error: null,
  errorTurno: null,
  errorTurnoEstado: null,
  turnoVerificado: false,
  recargar: () => {},
  recargarTurno: () => {},
  reintentarTurno: () => {},
};

export const useOperaciones = () =>
  useContext(OperacionesContext) ?? VALOR_POR_DEFECTO;
