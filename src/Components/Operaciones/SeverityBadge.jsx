import PropTypes from "prop-types";
import { FiAlertOctagon, FiClock } from "react-icons/fi";

import {
  claseSeveridad,
  etiquetaSeveridad,
  textoVencimiento,
} from "../../utils/operacionesView";
import "./Operaciones.css";

/**
 * Badge de severidad de un pendiente. Muestra el vencimiento en el title para
 * no ocupar una columna extra.
 */
export default function SeverityBadge({ item, severidad, mostrarVencimiento = false }) {
  const valor = severidad ?? item?.severidad ?? "en_tiempo";
  const estancado = Boolean(item?.estancado);
  const etiqueta = estancado ? "Estancado" : etiquetaSeveridad(valor);

  return (
    <span className="operaciones-badge-wrap">
      <span
        className={`operaciones-severidad ${claseSeveridad(valor)}`}
        title={item ? textoVencimiento(item) : etiquetaSeveridad(valor)}
      >
        {valor === "critica" || valor === "vencida" ? (
          <FiAlertOctagon aria-hidden="true" />
        ) : (
          <FiClock aria-hidden="true" />
        )}
        {etiqueta}
      </span>
      {mostrarVencimiento && item ? (
        <small className="operaciones-badge-detalle">{textoVencimiento(item)}</small>
      ) : null}
    </span>
  );
}

SeverityBadge.propTypes = {
  item: PropTypes.shape({
    severidad: PropTypes.string,
    estancado: PropTypes.bool,
    venceEn: PropTypes.oneOfType([PropTypes.string, PropTypes.instanceOf(Date)]),
    horasVencidas: PropTypes.number,
  }),
  severidad: PropTypes.string,
  mostrarVencimiento: PropTypes.bool,
};
