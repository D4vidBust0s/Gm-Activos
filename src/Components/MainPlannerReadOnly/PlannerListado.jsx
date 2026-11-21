import PropTypes from "prop-types";

import Default from "../../assets/Default.svg";
import { FILAS_MINIMAS_GRUPO } from "../../utils/plannerReadOnly";

/** Bloque de un turno: posición y ancho se calculan en el modelo puro. */
const BloqueTurno = ({ turno }) => (
  <ul className="ulEvent">
    <li className="liEventTipe0">
      <div
        style={{
          float: "left",
          height: "1.45rem",
          borderLeft: "1px solid #000000",
          width: `${turno.width}px`,
          display: "flex",
          marginLeft: `${turno.left}px`,
        }}
        title={turno.title}
      >
        <span
          style={{
            position: "relative",
            padding: "0 2px",
            textDecoration: "none",
            color: turno.textColor,
            background: turno.color,
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            fontSize: turno.fontSize,
            fontWeight: "900",
            width: `${turno.width}px`,
          }}
        >
          {turno.label}
        </span>
      </div>
    </li>
  </ul>
);

BloqueTurno.propTypes = {
  turno: PropTypes.shape({
    id: PropTypes.string,
    left: PropTypes.number,
    width: PropTypes.number,
    color: PropTypes.string,
    textColor: PropTypes.string,
    fontSize: PropTypes.string,
    label: PropTypes.string,
    title: PropTypes.string,
  }).isRequired,
};

const logoSeguro = (evento) => {
  evento.currentTarget.onerror = null;
  evento.currentTarget.src = Default;
};

/** Listado de grupos, personas y turnos, sin controles de edición. */
const PlannerListado = ({ vista }) => (
  <>
    {vista.grupos.map((grupo) => {
      const relleno = Math.max(
        0,
        FILAS_MINIMAS_GRUPO - grupo.personas.length
      );

      return (
        <div className="mainRow" key={grupo.id}>
          <div className="ContentImgCargos">
            <img
              src={grupo.logo || Default}
              alt={grupo.nombre}
              className="imgCargos"
              onError={logoSeguro}
            />
          </div>

          <div className="mainListados">
            {grupo.personas.map((persona) => (
              <div className="contentListado" key={persona.id}>
                {persona.turnos.map((turno) => (
                  <BloqueTurno key={turno.id} turno={turno} />
                ))}
              </div>
            ))}

            {Array.from({ length: relleno }).map((_, indice) => {
              const primeraVacia =
                grupo.personas.length === 0 && indice === 0;

              return (
                <div
                  className={
                    primeraVacia ? "contentListado" : "contentListado2"
                  }
                  key={`relleno-${grupo.id}-${indice}`}
                >
                  {primeraVacia ? (
                    <span className="planner-readonly__empty">
                      Sin personal activo
                    </span>
                  ) : (
                    <ul className="ulEvent">
                      <li>--</li>
                    </ul>
                  )}
                </div>
              );
            })}

            <div className="separador2" />
          </div>
        </div>
      );
    })}
  </>
);

PlannerListado.propTypes = {
  vista: PropTypes.shape({
    fecha: PropTypes.instanceOf(Date),
    grupos: PropTypes.arrayOf(
      PropTypes.shape({
        id: PropTypes.string,
        nombre: PropTypes.string,
        logo: PropTypes.string,
        personas: PropTypes.arrayOf(
          PropTypes.shape({
            id: PropTypes.string,
            turnos: PropTypes.arrayOf(PropTypes.object),
          })
        ),
      })
    ),
  }).isRequired,
};

export default PlannerListado;
