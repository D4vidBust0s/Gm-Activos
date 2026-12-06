import { useState } from "react";
import PropTypes from "prop-types";
import { FiAlertOctagon, FiLock, FiX } from "react-icons/fi";
import { toast } from "react-hot-toast";

import { operacionesApi } from "../../api/operaciones";
import { mensajeBloqueo } from "../../utils/operacionesView";
import "./OperacionesModales.css";

/**
 * Modal que explica por qué se bloqueó una entrega y, si aplica, permite que
 * un supervisor autorice la excepción con sus credenciales.
 *
 * `onAutorizado` recibe la autorización validada para reintentar la operación.
 */
export default function BloqueoEntregaModal({ error, onClose, onAutorizado }) {
  const [usuario, setUsuario] = useState("");
  const [password, setPassword] = useState("");
  const [motivo, setMotivo] = useState("");
  const [enviando, setEnviando] = useState(false);

  const bloqueo = error?.response?.data?.bloqueo ?? error?.bloqueo ?? null;
  const codigo = error?.response?.data?.codigo ?? error?.codigo ?? "";
  const items = Array.isArray(bloqueo?.items) ? bloqueo.items : [];
  const permiteOverride = bloqueo?.override === true;
  const esRecepcion = codigo === "RECEPCION_PENDIENTE";

  const autorizar = async (evento) => {
    evento.preventDefault();
    setEnviando(true);

    try {
      const { autorizacion } = await operacionesApi.autorizar({
        autorizacion: { usuario, password, motivo },
      });
      toast.success("Excepción autorizada por supervisor");
      onAutorizado?.(autorizacion);
    } catch (err) {
      toast.error(err?.message || "No se pudo autorizar la excepción");
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="operaciones-modal-overlay" role="dialog" aria-modal="true">
      <div className="operaciones-modal operaciones-modal--bloqueo">
        <header className="operaciones-modal__head">
          <div className="operaciones-modal__titulo">
            <FiAlertOctagon aria-hidden="true" />
            <div>
              <h3>Entrega bloqueada</h3>
              <p>{mensajeBloqueo(error)}</p>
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

        {items.length > 0 && (
          <ul className="operaciones-modal__lista">
            {items.map((item, indice) => (
              <li key={`${item.codigo || item.titulo}-${indice}`}>
                <strong>{item.titulo || item.codigo || "Pendiente"}</strong>
                {item.estimado || item.abiertoEn ? (
                  <small>{item.estimado || item.abiertoEn}</small>
                ) : null}
              </li>
            ))}
          </ul>
        )}

        {esRecepcion ? (
          <p className="operaciones-modal__nota">
            Recibe el turno desde <strong>Operaciones → Mi turno</strong> y vuelve
            a intentar la entrega.
          </p>
        ) : permiteOverride ? (
          <form className="operaciones-modal__form" onSubmit={autorizar}>
            <p className="operaciones-modal__nota">
              <FiLock aria-hidden="true" /> Si es imprescindible despachar, un
              supervisor puede autorizar la excepción. Queda registrada en el
              historial.
            </p>

            <label>
              Usuario del supervisor
              <input
                type="text"
                value={usuario}
                onChange={(evento) => setUsuario(evento.target.value)}
                required
              />
            </label>

            <label>
              Contraseña
              <input
                type="password"
                value={password}
                onChange={(evento) => setPassword(evento.target.value)}
                required
              />
            </label>

            <label>
              Motivo
              <textarea
                rows={2}
                value={motivo}
                onChange={(evento) => setMotivo(evento.target.value)}
                placeholder="Por qué se entrega aunque haya un cierre pendiente"
                required
              />
            </label>

            <div className="operaciones-modal__acciones">
              <button
                type="button"
                className="equipment-btn equipment-btn--ghost"
                onClick={onClose}
              >
                Cerrar
              </button>
              <button type="submit" className="equipment-btn" disabled={enviando}>
                {enviando ? "Validando…" : "Autorizar y reintentar"}
              </button>
            </div>
          </form>
        ) : (
          <div className="operaciones-modal__acciones">
            <button type="button" className="equipment-btn" onClick={onClose}>
              Entendido
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

BloqueoEntregaModal.propTypes = {
  error: PropTypes.object,
  onClose: PropTypes.func,
  onAutorizado: PropTypes.func,
};
