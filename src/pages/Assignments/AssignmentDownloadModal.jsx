import { useMemo, useState } from "react";
import PropTypes from "prop-types";
import Swal from "sweetalert2";
import { toast } from "react-hot-toast";
import {
  FiAlertTriangle,
  FiCamera,
  FiCheck,
  FiX,
} from "react-icons/fi";

import { assignmentsApi } from "../../api/assignments";
import { imagenEquipoSrc } from "../../api/equipment";
import AssignmentAdicionales from "./AssignmentAdicionales";
import {
  ACCIONES_NOVEDAD,
  TIPOS_NOVEDAD,
  crearEstadosDescarga,
  pluralizar,
  resumenDescarga,
  validarFormularioDescarga,
} from "../../utils/assignmentView";
import "./Assignments.css";

const actualizarEstado = (estados, equipoId, campo, valor) => ({
  ...estados,
  [equipoId]: {
    ...estados[equipoId],
    [campo]: valor,
  },
});

export default function AssignmentDownloadModal({
  assignment,
  onClose,
  onDone,
}) {
  const equipos = useMemo(
    () => (Array.isArray(assignment?.equipos) ? assignment.equipos : []),
    [assignment]
  );

  const [estados, setEstados] = useState(() => crearEstadosDescarga(equipos));
  const [revisado, setRevisado] = useState(false);
  const [observaciones, setObservaciones] = useState("");
  const [error, setError] = useState(null);
  const [guardando, setGuardando] = useState(false);

  if (!assignment) return null;

  const resumen = resumenDescarga(
    equipos.map((equipo) => ({
      resultado: estados[equipo.equipoId]?.resultado ?? "Sin novedad",
    }))
  );

  const cambiar = (equipoId, campo, valor) => {
    setEstados((previos) => actualizarEstado(previos, equipoId, campo, valor));
  };

  const confirmar = async () => {
    setError(null);

    const validacion = validarFormularioDescarga({
      equipos,
      estados,
      revisadoFisicamente: revisado,
    });

    if (validacion.error) {
      setError(validacion.error);
      return;
    }

    const confirmacion = await Swal.fire({
      icon: "warning",
      title: "¿Cerrar la Assignment?",
      html: `Se cerrará la Assignment con <strong>${pluralizar(
        equipos.length,
        "equipo",
        "equipos"
      )}</strong>.${
        validacion.resultado === "Con novedad"
          ? " Se creará la novedad y los equipos afectados pasarán a seguimiento."
          : ""
      }`,
      showCancelButton: true,
      confirmButtonText: "Sí, cerrar Assignment",
      cancelButtonText: "Cancelar",
      confirmButtonColor: "#890000",
      cancelButtonColor: "#EB464B",
      reverseButtons: true,
    });

    if (!confirmacion.isConfirmed) return;

    setGuardando(true);
    try {
      const respuesta = await assignmentsApi.download(assignment.id, {
        revisadoFisicamente: true,
        observaciones: observaciones.trim(),
        equipos: validacion.items,
      });
      toast.success("Assignment cerrada correctamente.");
      onDone?.(respuesta?.assignment);
    } catch (err) {
      setError(err?.message || "No se pudo cerrar la Assignment");
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="assignment-modal-overlay" role="dialog" aria-modal="true">
      <div className="assignment-modal assignment-modal--download">
        <header className="assignment-modal__head">
          <div>
            <h3>Cerrar Assignment</h3>
            <p>
              {assignment.codigo} ·{" "}
              {assignment.trabajadorNombre || assignment.trabajador?.nombre}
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
          <div className="assignment-download-summary">
            <span>{resumen.total} equipos</span>
            <span className="assignment-chip">{resumen.sinNovedad} sin novedad</span>
            <span className="assignment-chip assignment-chip--warning">
              {resumen.conNovedad} con novedad
            </span>
          </div>

          {Array.isArray(assignment.adicionales) &&
            assignment.adicionales.length > 0 && (
              <section className="assignment-section">
                <h4>Adicionales entregados (no se devuelven)</h4>
                <AssignmentAdicionales assignment={assignment} readOnly />
              </section>
            )}

          <div className="assignment-equipment-list">
            {equipos.map((equipo) => {
              const estado = estados[equipo.equipoId] ?? {};
              const conNovedad = estado.resultado === "Con novedad";

              return (
                <article
                  className={`assignment-equipment-row${
                    conNovedad ? " assignment-equipment-row--warning" : ""
                  }`}
                  key={equipo.equipoId}
                >
                  <div className="assignment-equipment-row__head">
                    <div className="assignment-equipment-row__equipment">
                      <span
                        className="assignment-equipment-row__thumb"
                        aria-hidden="true"
                      >
                        <FiCamera />
                        {equipo.imagen ? (
                          <img
                            src={imagenEquipoSrc(equipo, "thumb")}
                            alt={`Equipo ${equipo.placa || ""}`}
                            loading="lazy"
                            onError={(evento) => {
                              evento.currentTarget.style.display = "none";
                            }}
                          />
                        ) : null}
                      </span>
                      <div className="assignment-equipment-row__info">
                        <strong>{equipo.placa || "Equipo"}</strong>
                        <p>{equipo.descripcion || equipo.categoria || ""}</p>
                        {equipo.adicional && (
                          <span className="assignment-chip assignment-chip--adicional">
                            Adicional
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="assignment-radio-group">
                      <label>
                        <input
                          type="radio"
                          name={`resultado-${equipo.equipoId}`}
                          checked={!conNovedad}
                          onChange={() =>
                            cambiar(equipo.equipoId, "resultado", "Sin novedad")
                          }
                        />
                        Sin novedad
                      </label>
                      <label>
                        <input
                          type="radio"
                          name={`resultado-${equipo.equipoId}`}
                          checked={conNovedad}
                          onChange={() =>
                            cambiar(equipo.equipoId, "resultado", "Con novedad")
                          }
                        />
                        Con novedad
                      </label>
                    </div>
                  </div>

                  {conNovedad && (
                    <div className="assignment-novedad-grid">
                      <label>
                        Tipo
                        <select
                          value={estado.novedadTipo ?? "Daño"}
                          onChange={(evento) =>
                            cambiar(
                              equipo.equipoId,
                              "novedadTipo",
                              evento.target.value
                            )
                          }
                        >
                          {TIPOS_NOVEDAD.map((tipo) => (
                            <option key={tipo} value={tipo}>
                              {tipo}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label>
                        Acción
                        <select
                          value={estado.accionNovedad ?? "Mantenimiento"}
                          onChange={(evento) =>
                            cambiar(
                              equipo.equipoId,
                              "accionNovedad",
                              evento.target.value
                            )
                          }
                        >
                          {ACCIONES_NOVEDAD.map((accion) => (
                            <option key={accion} value={accion}>
                              {accion}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="assignment-novedad-grid__full">
                        Descripción de la novedad
                        <textarea
                          rows={2}
                          value={estado.novedadDescripcion ?? ""}
                          onChange={(evento) =>
                            cambiar(
                              equipo.equipoId,
                              "novedadDescripcion",
                              evento.target.value
                            )
                          }
                          placeholder="Qué se detectó al revisar el equipo"
                        />
                      </label>
                    </div>
                  )}
                </article>
              );
            })}
          </div>

          <label className="assignment-field">
            Observaciones generales
            <textarea
              rows={2}
              value={observaciones}
              onChange={(evento) => setObservaciones(evento.target.value)}
              placeholder="Opcional"
            />
          </label>

          <label className="assignment-check">
            <input
              type="checkbox"
              checked={revisado}
              onChange={(evento) => setRevisado(evento.target.checked)}
            />
            <span>
              Revisé físicamente todos los equipos y apruebo el cierre con el
              resultado registrado.
            </span>
          </label>

          {resumen.conNovedad > 0 && (
            <p className="assignment-warning">
              <FiAlertTriangle /> Se creará una novedad en el grupo del
              trabajador. Los equipos afectados quedarán no disponibles.
            </p>
          )}

          {error && <p className="assignment-error">{error}</p>}
        </div>

        <footer className="assignment-modal__actions">
          <button
            type="button"
            className="equipment-btn equipment-btn--ghost"
            onClick={onClose}
            disabled={guardando}
          >
            Cancelar
          </button>
          <button
            type="button"
            className="equipment-btn"
            onClick={confirmar}
            disabled={guardando}
          >
            <FiCheck /> {guardando ? "Cerrando…" : "Cerrar Assignment"}
          </button>
        </footer>
      </div>
    </div>
  );
}

AssignmentDownloadModal.propTypes = {
  assignment: PropTypes.object,
  onClose: PropTypes.func,
  onDone: PropTypes.func,
};
