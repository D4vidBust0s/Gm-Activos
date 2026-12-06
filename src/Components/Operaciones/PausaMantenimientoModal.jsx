import { useState } from "react";
import PropTypes from "prop-types";
import { FiPauseCircle, FiX } from "react-icons/fi";
import { toast } from "react-hot-toast";

import "./OperacionesModales.css";

/**
 * Pausa justificada de un mantenimiento: registra el motivo y renueva 48 h la
 * ventana de "sin avance" para que el equipo deje de aparecer estancado.
 */
export default function PausaMantenimientoModal({ item, onClose, onDone }) {
  const [nota, setNota] = useState("");
  const [enviando, setEnviando] = useState(false);

  const guardar = async (evento) => {
    evento.preventDefault();

    if (!nota.trim()) {
      toast.error("Escribe el motivo de la pausa");
      return;
    }

    setEnviando(true);
    try {
      await onDone({ nota: nota.trim() });
      toast.success("Pausa justificada registrada");
      onClose?.();
    } catch (err) {
      toast.error(err?.message || "No se pudo registrar la pausa");
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="operaciones-modal-overlay" role="dialog" aria-modal="true">
      <form
        className="operaciones-modal"
        onSubmit={guardar}
        style={{ width: "min(480px, 100%)" }}
      >
        <header className="operaciones-modal__head">
          <div className="operaciones-modal__titulo">
            <FiPauseCircle aria-hidden="true" />
            <div>
              <h3>Justificar pausa</h3>
              <p>
                {item?.titulo || item?.codigo || "Mantenimiento"} ·{" "}
                {item?.equipoId ? "equipo en proceso" : "seguimiento"}
              </p>
            </div>
          </div>
          <button
            type="button"
            className="operaciones-modal__cerrar"
            onClick={onClose}
            aria-label="Cerrar"
          >
            <FiX />
          </button>
        </header>

        <p className="operaciones-modal__nota">
          La pausa no cierra el mantenimiento: solo reconoce una espera
          (repuesto, aprobación) y renueva la ventana de 48 h. Vuelve a
          justificarse si la espera continúa.
        </p>

        <div className="operaciones-modal__form">
          <label>
            Motivo de la pausa
            <textarea
              rows={3}
              value={nota}
              onChange={(evento) => setNota(evento.target.value)}
              placeholder="Ej.: Esperando repuesto de tarjeta madre, aprobado el 27/11"
              required
            />
          </label>
        </div>

        <div className="operaciones-modal__acciones">
          <button
            type="button"
            className="equipment-btn equipment-btn--ghost"
            onClick={onClose}
          >
            Cancelar
          </button>
          <button type="submit" className="equipment-btn" disabled={enviando}>
            {enviando ? "Guardando…" : "Registrar pausa"}
          </button>
        </div>
      </form>
    </div>
  );
}

PausaMantenimientoModal.propTypes = {
  item: PropTypes.object,
  onClose: PropTypes.func,
  onDone: PropTypes.func,
};
