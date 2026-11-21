import { useState } from "react";
import PropTypes from "prop-types";
import { FiRepeat } from "react-icons/fi";

import tropa from "../../assets/tropa.png";
import { ESTADOS_AUSENCIA } from "../../utils/absenceStatus";
import { formatearFechaPlanner } from "../../utils/plannerDate";
import { FILAS_MINIMAS_GRUPO } from "../../utils/plannerReadOnly";

const CLASE_ESTADO = {
  permiso: "liMain-var1",
  incapacidad: "liMain-var2",
  vacaciones: "liMain-var4",
  licencia: "liMain-var3",
  descanso: "liMain-var5",
  compensatorio: "liMain-var7",
};

const clasePersona = (persona) => {
  if (persona.esBalancer) return "liMain-var6";
  if (!persona.estado) return "liMain";
  return CLASE_ESTADO[persona.estado.key] ?? "liMain";
};

/** Barra lateral del planner, sin panel de anotaciones ni acciones. */
const PlannerBarra = ({ vista }) => {
  const [mostrarLeyenda, setMostrarLeyenda] = useState(false);

  return (
    <div className="barra">
      <img src={tropa} alt="Main Planner" className="imgTropa" />

      <div className="content-listado">
        <div className="calendar">
          <div className="picker" aria-label="Fecha del planner">
            {formatearFechaPlanner(vista.fecha)}
          </div>
        </div>

        <div className="showestadosWrap">
          <input
            type="checkbox"
            className="showestados"
            checked={mostrarLeyenda}
            onChange={(evento) => setMostrarLeyenda(evento.target.checked)}
            aria-label="Mostrar leyenda de estados de ausencia"
          />
          <span className="showestadosLabel">Estados de ausencia</span>
        </div>

        {mostrarLeyenda && (
          <div className="planner-readonly__leyenda">
            {ESTADOS_AUSENCIA.map((estado) => (
              <span
                key={estado.key}
                style={{ backgroundColor: estado.color, color: estado.textColor }}
              >
                {estado.label}
              </span>
            ))}
          </div>
        )}

        {vista.grupos.map((grupo) => {
          const relleno = Math.max(
            0,
            FILAS_MINIMAS_GRUPO - grupo.personas.length
          );

          return (
            <div key={grupo.id}>
              {grupo.personas.map((persona) => (
                <ul className="ulMain" key={persona.id}>
                  <li
                    className={clasePersona(persona)}
                    title={
                      persona.estado
                        ? `${persona.estado.label} · ${formatearFechaPlanner(
                            vista.fecha
                          )}`
                        : undefined
                    }
                  >
                    {persona.reemplazo && (
                      <span
                        className="substitution-icon"
                        title={`Reemplazo: ${persona.reemplazo}`}
                      >
                        <FiRepeat aria-hidden="true" />
                      </span>
                    )}
                    <div>
                      {persona.nombreVisible}
                      {persona.reemplazo && (
                        <span className="planner-readonly__reemplazo">
                          {" / "}
                          {persona.reemplazo}
                        </span>
                      )}
                    </div>
                  </li>
                </ul>
              ))}

              {Array.from({ length: relleno }).map((_, indice) => (
                <ul className="ulMain" key={`relleno-${grupo.id}-${indice}`}>
                  <li className="liMain2">
                    {grupo.personas.length === 0 && indice === 0
                      ? "Sin personal activo"
                      : "----------"}
                  </li>
                </ul>
              ))}

              <div className="separador" />
            </div>
          );
        })}
      </div>
    </div>
  );
};

PlannerBarra.propTypes = {
  vista: PropTypes.shape({
    fecha: PropTypes.instanceOf(Date),
    grupos: PropTypes.arrayOf(
      PropTypes.shape({
        id: PropTypes.string,
        personas: PropTypes.arrayOf(
          PropTypes.shape({
            id: PropTypes.string,
            nombreVisible: PropTypes.string,
            esBalancer: PropTypes.bool,
            estado: PropTypes.shape({
              key: PropTypes.string,
              label: PropTypes.string,
            }),
            reemplazo: PropTypes.string,
          })
        ),
      })
    ),
  }).isRequired,
};

export default PlannerBarra;
