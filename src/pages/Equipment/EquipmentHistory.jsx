import PropTypes from "prop-types";

import { formatearFechaHora } from "../../utils/equipmentView";

const ICONOS = {
  ingreso: "📥",
  cambio_estado: "🔁",
  reubicacion: "📍",
  actualizacion: "✏️",
  observacion_agregada: "📝",
  observacion_editada: "📝",
  observacion_eliminada: "🗑️",
  restriccion_agregada: "⚠️",
  restriccion_editada: "⚠️",
  restriccion_eliminada: "🗑️",
  mantenimiento_iniciado: "🛠️",
  mantenimiento_finalizado: "✅",
  asignacion: "🎬",
  liberacion: "🔓",
};

/** Línea de tiempo ascendente de la hoja de vida. */
export default function EquipmentHistory({ historial = [] }) {
  const eventos = [...(Array.isArray(historial) ? historial : [])].sort(
    (a, b) => new Date(a.el) - new Date(b.el)
  );

  if (eventos.length === 0) {
    return <p className="equipment-empty">Este equipo aún no tiene movimientos.</p>;
  }

  return (
    <ol className="equipment-timeline">
      {eventos.map((evento, indice) => (
        <li
          className={`equipment-timeline__item equipment-timeline__item--${evento.tipo}`}
          key={evento.id || `${evento.tipo}-${indice}`}
        >
          <span className="equipment-timeline__icon" aria-hidden="true">
            {ICONOS[evento.tipo] || "•"}
          </span>

          <div className="equipment-timeline__body">
            <div className="equipment-timeline__head">
              <strong>{evento.titulo || evento.tipo}</strong>
              <time>{formatearFechaHora(evento.el)}</time>
            </div>

            {evento.detalle && <p>{evento.detalle}</p>}

            <div className="equipment-timeline__meta">
              {evento.por && <span>Por: {evento.por}</span>}
              {evento.estadoAnterior && evento.estadoNuevo && (
                <span>
                  {evento.estadoAnterior} → {evento.estadoNuevo}
                </span>
              )}
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}

EquipmentHistory.propTypes = {
  historial: PropTypes.array,
};
