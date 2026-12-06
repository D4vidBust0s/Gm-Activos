import PropTypes from "prop-types";
import { FiPrinter } from "react-icons/fi";

import {
  etiquetaEstadoTurno,
  etiquetaSeveridad,
  formatearEdad,
} from "../../utils/operacionesView";
import { formatearFechaHora } from "../../utils/equipmentView";
import "./ActaTurno.css";

/**
 * Acta imprimible de entrega de turno. No genera PDF en el servidor: el
 * almacenista imprime desde el navegador y firma en físico.
 */
export default function ActaTurno({ acta, onCerrar }) {
  if (!acta) return null;

  const turno = acta.acta ?? acta;

  return (
    <div className="acta-turno-panel">
      <div className="acta-turno__acciones">
        <button
          type="button"
          className="equipment-btn"
          onClick={() => window.print()}
        >
          <FiPrinter /> Imprimir acta
        </button>
        {onCerrar && (
          <button
            type="button"
            className="equipment-btn equipment-btn--ghost"
            onClick={onCerrar}
          >
            Cerrar
          </button>
        )}
      </div>

      <article className="acta-turno" id="acta-turno-impresion">
        <header className="acta-turno__head">
          <div>
            <span className="acta-turno__empresa">{acta.empresa || "GM-Activos"}</span>
            <h2>{acta.titulo || `Acta de entrega de turno ${turno.codigo}`}</h2>
            <p className="acta-turno__codigo">{turno.codigo}</p>
          </div>
          <div className="acta-turno__estado">
            {etiquetaEstadoTurno(turno.estado)}
          </div>
        </header>

        <section className="acta-turno__firmantes">
          <div>
            <span>Entrega</span>
            <strong>{turno.saliente?.nombre || "—"}</strong>
            <small>{formatearFechaHora(turno.abiertoEn)}</small>
          </div>
          <div>
            <span>Recibe</span>
            <strong>{turno.entrante?.nombre || "—"}</strong>
            <small>
              {turno.recibidoEn
                ? formatearFechaHora(turno.recibidoEn)
                : "Pendiente de recibir"}
            </small>
          </div>
          <div>
            <span>Pendientes</span>
            <strong>
              {(turno.items ?? []).filter((item) => item.incluido).length}
            </strong>
            <small>
              {(turno.items ?? []).filter((item) => !item.incluido).length} excluido(s)
            </small>
          </div>
        </section>

        {turno.observaciones && (
          <section className="acta-turno__bloque">
            <h3>Observaciones de quien entrega</h3>
            <p>{turno.observaciones}</p>
          </section>
        )}

        {turno.observacionesRecepcion && (
          <section className="acta-turno__bloque">
            <h3>Observaciones de quien recibe</h3>
            <p>{turno.observacionesRecepcion}</p>
          </section>
        )}

        <section className="acta-turno__bloque">
          <h3>Pendientes del turno</h3>
          <table className="acta-turno__tabla">
            <thead>
              <tr>
                <th>Tipo</th>
                <th>Código</th>
                <th>Detalle</th>
                <th>Severidad</th>
                <th>Nota</th>
              </tr>
            </thead>
            <tbody>
              {(turno.items ?? []).length === 0 ? (
                <tr>
                  <td colSpan="5" className="acta-turno__vacio">
                    Turno entregado sin pendientes.
                  </td>
                </tr>
              ) : (
                (turno.items ?? []).map((item) => (
                  <tr
                    key={item.id || `${item.tipo}-${item.refId}`}
                    className={item.incluido ? "" : "acta-turno__excluido"}
                  >
                    <td>{item.tipo}</td>
                    <td>{item.codigo || item.refId}</td>
                    <td>{item.titulo || item.placa || "—"}</td>
                    <td>{etiquetaSeveridad(item.severidadAlAbrir)}</td>
                    <td>{item.nota || "—"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </section>

        <section className="acta-turno__firmas">
          <div className="acta-turno__firma">
            <span>Firma de quien entrega</span>
            <small>{turno.saliente?.nombre || ""}</small>
          </div>
          <div className="acta-turno__firma">
            <span>Firma de quien recibe</span>
            <small>{turno.entrante?.nombre || ""}</small>
          </div>
        </section>

        <footer className="acta-turno__pie">
          <span>
            Generado {formatearFechaHora(acta.generadoEn || new Date())} · GM-Activos
          </span>
          <span>
            Antigüedad del acta: {formatearEdad(
              (Date.now() - new Date(turno.abiertoEn || Date.now()).getTime()) /
                (60 * 60 * 1000)
            )}
          </span>
        </footer>
      </article>
    </div>
  );
}

ActaTurno.propTypes = {
  acta: PropTypes.object,
  onCerrar: PropTypes.func,
};
