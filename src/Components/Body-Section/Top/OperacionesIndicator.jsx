import { Link } from "react-router-dom";
import { FiAlertTriangle } from "react-icons/fi";

import { useOperaciones } from "../../../context/OperacionesContext";
import "./OperacionesIndicator.css";

/**
 * Campana de pendientes del Top: muestra cuántos cierres están vencidos o
 * críticos y lleva al tablero de Operaciones.
 */
export default function OperacionesIndicator() {
  const { resumen } = useOperaciones();

  const criticas = Number(resumen?.criticas) || 0;
  const vencidas = Number(resumen?.vencidas) || 0;
  const total = criticas + vencidas;
  const actas = Number(resumen?.actasPendientes) || 0;

  const clase = criticas > 0 ? "critica" : vencidas > 0 ? "vencida" : "ok";

  return (
    <Link
      to="/operaciones"
      className={`operaciones-indicador operaciones-indicador--${clase}`}
      title={
        total > 0
          ? `${criticas} crítica(s) y ${vencidas} vencida(s) sin cerrar`
          : "Sin pendientes vencidos"
      }
      aria-label="Abrir el tablero de Operaciones"
    >
      <FiAlertTriangle aria-hidden="true" />
      <span className="operaciones-indicador__texto">
        {total > 0 ? `${total} pendiente${total === 1 ? "" : "s"}` : "Al día"}
      </span>
      {actas > 0 && (
        <span className="operaciones-indicador__acta" title="Actas por recibir">
          {actas}
        </span>
      )}
    </Link>
  );
}
