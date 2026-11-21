import { useEffect, useMemo, useState } from "react";
import PropTypes from "prop-types";
import { toast } from "react-hot-toast";
import { FiCheck, FiClock, FiX } from "react-icons/fi";

import { assignmentsApi } from "../../api/assignments";
import { CODIGO_TEMPORAL_FALLBACK, pluralizar } from "../../utils/assignmentView";
import "./Assignments.css";

/**
 * Confirmación de entrega (carga) de una Assignment.
 *
 * El código es temporal y vive en el backend. La UI lo muestra con el sello
 * TEMPORAL para las pruebas; cuando exista la app móvil se reemplaza por la
 * aceptación autenticada del trabajador.
 */
export default function AssignmentAcceptModal({ assignment, onClose, onDone }) {
  const [config, setConfig] = useState(null);
  const [codigo, setCodigo] = useState("");
  const [revisado, setRevisado] = useState(false);
  const [error, setError] = useState(null);
  const [intentosRestantes, setIntentosRestantes] = useState(null);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    let activo = true;
    assignmentsApi
      .getConfig()
      .then((data) => {
        if (activo) setConfig(data);
      })
      .catch(() => {
        if (activo) setConfig({ codigo: CODIGO_TEMPORAL_FALLBACK, temporal: true });
      });

    return () => {
      activo = false;
    };
  }, []);

  const equipos = useMemo(
    () => (Array.isArray(assignment?.equipos) ? assignment.equipos : []),
    [assignment]
  );

  const confirmar = async (evento) => {
    evento.preventDefault();
    setError(null);

    if (!revisado) {
      setError("Confirma que el trabajador revisó y recibió los equipos.");
      return;
    }

    if (!codigo.trim()) {
      setError("Escribe el código de aprobación.");
      return;
    }

    setGuardando(true);
    try {
      await assignmentsApi.accept(assignment.id, {
        codigo: codigo.trim(),
        revisadoFisicamente: true,
      });
      toast.success("Entrega confirmada. La Assignment quedó activa.");
      onDone?.();
    } catch (err) {
      setError(err?.message || "No se pudo confirmar la entrega");
      setIntentosRestantes(
        err?.response?.data?.intentosRestantes ?? null
      );
    } finally {
      setGuardando(false);
    }
  };

  if (!assignment) return null;

  return (
    <div className="assignment-modal-overlay" role="dialog" aria-modal="true">
      <div className="assignment-modal assignment-modal--accept">
        <header className="assignment-modal__head">
          <div>
            <h3>Confirmar entrega</h3>
            <p>
              {assignment.codigo} · {assignment.trabajadorNombre || assignment.trabajador?.nombre}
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
          <div className="assignment-equipment-summary">
            <strong>{pluralizar(equipos.length, "equipo", "equipos")}</strong>
            <span>
              {equipos.map((equipo) => equipo.placa).filter(Boolean).join(" · ")}
            </span>
          </div>

          <label className="assignment-check">
            <input
              type="checkbox"
              checked={revisado}
              onChange={(evento) => setRevisado(evento.target.checked)}
            />
            <span>
              El trabajador revisó físicamente los equipos, los recibió a
              conformidad y asume su responsabilidad.
            </span>
          </label>

          <div className="assignment-code-box">
            <div className="assignment-code-box__head">
              <span>Código de aprobación</span>
              <span className="assignment-tag assignment-tag--temporal">
                TEMPORAL
              </span>
            </div>
            <p className="assignment-code-box__hint">
              Código de pruebas: <strong>{config?.codigo || CODIGO_TEMPORAL_FALLBACK}</strong>.
              Se reemplazará por la aceptación desde la app móvil.
            </p>
            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={8}
              className="assignment-code-input"
              placeholder="Escribe el código"
              value={codigo}
              onChange={(evento) => setCodigo(evento.target.value)}
              autoFocus
            />
          </div>

          {error && <p className="assignment-error">{error}</p>}
          {intentosRestantes !== null && intentosRestantes !== undefined && (
            <p className="assignment-muted">
              Intentos restantes: {intentosRestantes}
            </p>
          )}

          <div className="assignment-modal__note">
            <FiClock />
            <span>
              Modo manual temporal. Cuando exista la app móvil, el trabajador
              aceptará desde su dispositivo y este código desaparecerá.
            </span>
          </div>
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
            <FiCheck /> {guardando ? "Confirmando…" : "Confirmar entrega"}
          </button>
        </footer>
      </div>
    </div>
  );
}

AssignmentAcceptModal.propTypes = {
  assignment: PropTypes.object,
  onClose: PropTypes.func,
  onDone: PropTypes.func,
};
