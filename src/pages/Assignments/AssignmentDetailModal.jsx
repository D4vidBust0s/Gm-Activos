import { useCallback, useEffect, useState } from "react";
import PropTypes from "prop-types";
import Swal from "sweetalert2";
import { toast } from "react-hot-toast";
import { FiCheck, FiDownload, FiRefreshCw, FiX } from "react-icons/fi";

import { assignmentsApi } from "../../api/assignments";
import {
  claseEstadoAssignment,
  etiquetaEstadoAssignment,
  formatearFechaHoraAssignment,
  formatearOrigen,
  pluralizar,
} from "../../utils/assignmentView";
import "./Assignments.css";

export default function AssignmentDetailModal({
  assignmentId,
  onClose,
  onChanged,
  onAccept,
  onDownload,
}) {
  const [assignment, setAssignment] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [reiniciando, setReiniciando] = useState(false);

  const cargar = useCallback(async () => {
    if (!assignmentId) return;
    setCargando(true);
    setError(null);
    try {
      const data = await assignmentsApi.getById(assignmentId);
      setAssignment(data);
    } catch (err) {
      setError(err?.message || "No se pudo cargar la Assignment");
    } finally {
      setCargando(false);
    }
  }, [assignmentId]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const reiniciar = async () => {
    const confirmacion = await Swal.fire({
      icon: "question",
      title: "¿Reiniciar intentos?",
      text: "El trabajador podrá volver a ingresar el código de aprobación.",
      showCancelButton: true,
      confirmButtonText: "Sí, reiniciar",
      cancelButtonText: "Cancelar",
      confirmButtonColor: "#890000",
    });
    if (!confirmacion.isConfirmed) return;

    setReiniciando(true);
    try {
      await assignmentsApi.retry(assignment.id);
      toast.success("Intentos reiniciados");
      await cargar();
      onChanged?.();
    } catch (err) {
      toast.error(err?.message || "No se pudieron reiniciar los intentos");
    } finally {
      setReiniciando(false);
    }
  };

  if (!assignmentId) return null;

  return (
    <div className="assignment-modal-overlay" role="dialog" aria-modal="true">
      <div className="assignment-modal assignment-modal--detail">
        <header className="assignment-modal__head">
          <div>
            <h3>Assignment {assignment?.codigo || ""}</h3>
            <p>
              {assignment
                ? `${formatearOrigen(assignment)} · ${
                    assignment.trabajador?.nombre || ""
                  }`
                : "Cargando…"}
            </p>
          </div>
          <button
            type="button"
            className="assignment-icon-btn"
            onClick={onClose}
            title="Cerrar"
            aria-label="Cerrar"
          >
            <FiX />
          </button>
        </header>

        <div className="assignment-modal__body">
          {cargando ? (
            <p className="assignment-muted">Cargando Assignment…</p>
          ) : error ? (
            <p className="assignment-error">{error}</p>
          ) : (
            <>
              <div className="assignment-detail-head">
                <span
                  className={`assignment-status ${claseEstadoAssignment(
                    assignment
                  )}`}
                >
                  {etiquetaEstadoAssignment(assignment)}
                </span>
                <span>
                  {pluralizar(assignment.equipos?.length ?? 0, "equipo", "equipos")}
                </span>
                <span>Creada: {formatearFechaHoraAssignment(assignment.creadaEn)}</span>
              </div>

              <section className="assignment-section">
                <h4>Trabajador</h4>
                <div className="assignment-detail-grid">
                  <span>
                    <small>Nombre</small>
                    {assignment.trabajador?.nombre || "—"}
                  </span>
                  <span>
                    <small>Cargo</small>
                    {assignment.trabajador?.cargo || "—"}
                  </span>
                  <span>
                    <small>Grupo</small>
                    {assignment.trabajador?.grupoNombre || "—"}
                  </span>
                  <span>
                    <small>Origin</small>
                    {formatearOrigen(assignment)}
                  </span>
                </div>
              </section>

              <section className="assignment-section">
                <h4>Equipos</h4>
                <div className="assignment-equipment-list">
                  {(assignment.equipos ?? []).map((equipo) => (
                    <article
                      className="assignment-equipment-row assignment-equipment-row--compact"
                      key={equipo.id || equipo.equipoId}
                    >
                      <div>
                        <strong>{equipo.placa || "Equipo"}</strong>
                        <p>{equipo.descripcion || equipo.categoria || ""}</p>
                      </div>
                      <span className="assignment-chip">{equipo.estado}</span>
                      {equipo.resultadoDescarga && (
                        <span
                          className={`assignment-chip${
                            equipo.resultadoDescarga === "Con novedad"
                              ? " assignment-chip--warning"
                              : ""
                          }`}
                        >
                          {equipo.resultadoDescarga}
                        </span>
                      )}
                      {equipo.accionNovedad && (
                        <span className="assignment-chip">
                          {equipo.accionNovedad}
                        </span>
                      )}
                    </article>
                  ))}
                </div>
              </section>

              <section className="assignment-section">
                <h4>Aceptación</h4>
                <div className="assignment-detail-grid">
                  <span>
                    <small>Método</small>
                    {assignment.aceptacion?.metodo || "temporal"}{" "}
                    <span className="assignment-tag assignment-tag--temporal">
                      TEMPORAL
                    </span>
                  </span>
                  <span>
                    <small>Estado</small>
                    {assignment.aceptacion?.estado || "Pendiente"}
                  </span>
                  <span>
                    <small>Registrada por</small>
                    {assignment.aceptacion?.registradaPor || "—"}
                  </span>
                  <span>
                    <small>Fecha</small>
                    {formatearFechaHoraAssignment(
                      assignment.aceptacion?.aceptadaEn
                    )}
                  </span>
                </div>
                {assignment.aceptacion?.bloqueada && (
                  <div className="assignment-inline-actions">
                    <p className="assignment-warning">
                      La verificación está bloqueada por intentos fallidos.
                    </p>
                    <button
                      type="button"
                      className="equipment-btn equipment-btn--ghost equipment-btn--sm"
                      onClick={reiniciar}
                      disabled={reiniciando}
                    >
                      <FiRefreshCw /> Reiniciar intentos
                    </button>
                  </div>
                )}
              </section>

              {assignment.descarga?.realizadaEn && (
                <section className="assignment-section">
                  <h4>Descarga</h4>
                  <div className="assignment-detail-grid">
                    <span>
                      <small>Resultado</small>
                      {assignment.descarga.resultado || "—"}
                    </span>
                    <span>
                      <small>Realizada por</small>
                      {assignment.descarga.realizadaPor || "—"}
                    </span>
                    <span>
                      <small>Fecha</small>
                      {formatearFechaHoraAssignment(
                        assignment.descarga.realizadaEn
                      )}
                    </span>
                    <span>
                      <small>Aprobada por</small>
                      {assignment.descarga.aprobadaPor || "—"}
                    </span>
                  </div>
                  {assignment.descarga.observaciones && (
                    <p className="assignment-muted">
                      {assignment.descarga.observaciones}
                    </p>
                  )}
                </section>
              )}

              {assignment.anulada?.en && (
                <section className="assignment-section">
                  <h4>Anulación</h4>
                  <div className="assignment-detail-grid">
                    <span>
                      <small>Por</small>
                      {assignment.anulada.por || "—"}
                    </span>
                    <span>
                      <small>Motivo</small>
                      {assignment.anulada.motivo || "—"}
                    </span>
                    <span>
                      <small>Fecha</small>
                      {formatearFechaHoraAssignment(assignment.anulada.en)}
                    </span>
                  </div>
                </section>
              )}

              <section className="assignment-section">
                <h4>Historial</h4>
                <ol className="assignment-timeline">
                  {(assignment.historial ?? []).map((evento) => (
                    <li key={evento.id || `${evento.tipo}-${evento.el}`}>
                      <strong>{evento.tipo}</strong>
                      <span>{evento.detalle}</span>
                      <small>
                        {evento.por || "Sistema"} ·{" "}
                        {formatearFechaHoraAssignment(evento.el)}
                      </small>
                    </li>
                  ))}
                </ol>
              </section>
            </>
          )}
        </div>

        <footer className="assignment-modal__actions">
          <button
            type="button"
            className="equipment-btn equipment-btn--ghost"
            onClick={onClose}
          >
            Cerrar
          </button>

          {assignment?.estado === "Pendiente" && (
            <button
              type="button"
              className="equipment-btn"
              onClick={() => onAccept?.(assignment)}
            >
              <FiCheck /> Confirmar entrega
            </button>
          )}

          {assignment?.estado === "Activa" && (
            <button
              type="button"
              className="equipment-btn"
              onClick={() => onDownload?.(assignment)}
            >
              <FiDownload /> Descargar
            </button>
          )}
        </footer>
      </div>
    </div>
  );
}

AssignmentDetailModal.propTypes = {
  assignmentId: PropTypes.string,
  onClose: PropTypes.func,
  onChanged: PropTypes.func,
  onAccept: PropTypes.func,
  onDownload: PropTypes.func,
};
