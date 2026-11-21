import PropTypes from "prop-types";
import { FiRefreshCw } from "react-icons/fi";

import PlannerBarra from "../../Components/MainPlannerReadOnly/PlannerBarra";
import PlannerListado from "../../Components/MainPlannerReadOnly/PlannerListado";
import PlannerTimeline from "../../Components/MainPlannerReadOnly/PlannerTimeline";
import {
  INTERVALO_REFRESCO_MS,
  INTERVALO_REFRESCO_SIN_SOCKET_MS,
  usePlannerReadOnly,
} from "../../hooks/usePlannerReadOnly";
import { formatearFechaPlanner } from "../../utils/plannerDate";
import { nombreVariante } from "../../utils/plannerReadOnly";
import "./PlannerReadOnly.css";

const SEGUNDOS_RESPALDO = Math.round(INTERVALO_REFRESCO_MS / 1000);
const SEGUNDOS_SIN_SOCKET = Math.round(INTERVALO_REFRESCO_SIN_SOCKET_MS / 1000);

/**
 * Copia de solo lectura del MainPlanner de GM-Citytv.
 *
 * La pantalla no recibe fecha ni ofrece navegación: siempre muestra el día
 * actual. Se mantiene al día sola con el socket y un sondeo de respaldo.
 */
const PlannerReadOnlyPage = ({ variante = "mainplanner" }) => {
  const {
    vista,
    cargando,
    actualizando,
    error,
    actualizadoEn,
    fecha,
    conectado,
    recargar,
  } = usePlannerReadOnly(variante);

  const titulo = nombreVariante(variante);
  const horaActualizacion = actualizadoEn?.toLocaleTimeString("es-CO", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

  return (
    <div className="planner-readonly">
      <div className="planner-readonly__header">
        <div className="planner-readonly__heading">
          <h1>{titulo}</h1>
          <span className="planner-readonly__badge">Solo lectura</span>
          <span className="planner-readonly__hint">
            Día actual · actualización automática
          </span>
        </div>

        <div className="planner-readonly__acciones">
          <div className="planner-readonly__fecha">
            {formatearFechaPlanner(vista?.fecha ?? fecha)}
            <small aria-live="off">
              {actualizando
                ? "Actualizando…"
                : horaActualizacion
                  ? `Actualizado ${horaActualizacion}`
                  : "Sin actualizar"}
            </small>
          </div>

          <span
            className={`planner-readonly__live ${
              conectado
                ? "planner-readonly__live--on"
                : "planner-readonly__live--off"
            }`}
            title={
              conectado
                ? `Tiempo real por socket; respaldo cada ${SEGUNDOS_RESPALDO} s`
                : `Socket desconectado: sondeo cada ${SEGUNDOS_SIN_SOCKET} s`
            }
          >
            <span className="planner-readonly__live-dot" aria-hidden="true" />
            {conectado ? "En vivo" : `Sondeo ${SEGUNDOS_SIN_SOCKET} s`}
          </span>

          <button
            type="button"
            className="planner-readonly__refresh"
            onClick={recargar}
            disabled={cargando}
            title="Actualizar el planner ahora"
            aria-label="Actualizar el planner ahora"
          >
            <FiRefreshCw
              className={actualizando ? "is-spinning" : undefined}
              aria-hidden="true"
            />
          </button>
        </div>
      </div>

      {error && (
        <div className="planner-readonly__error" role="alert">
          <div>
            <strong>
              {vista
                ? "No se pudo actualizar el planner."
                : "No se pudo cargar el planner."}
            </strong>
            <p>{error}</p>
          </div>
          <button type="button" onClick={recargar}>
            Reintentar
          </button>
        </div>
      )}

      {!error && !vista && (
        <div className="planner-readonly__loading">
          {cargando ? "Cargando planner…" : "Sin datos para el día actual."}
        </div>
      )}

      {vista && (
        <div className="mainContent">
          <div className="mainPlanner">
            <div className="cuadro cuadro1">
              <PlannerBarra vista={vista} />
            </div>
            <div className="cuadro cuadro2">
              <PlannerTimeline />
              <PlannerListado vista={vista} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

PlannerReadOnlyPage.propTypes = {
  variante: PropTypes.oneOf(["mainplanner", "mainplanner-plus"]),
};

export default PlannerReadOnlyPage;
