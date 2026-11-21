import { useCallback, useEffect, useState } from "react";
import PropTypes from "prop-types";
import {
  FiChevronLeft,
  FiChevronRight,
  FiDownload,
  FiX,
} from "react-icons/fi";

/**
 * Visor de las fotos de un paso de mantenimiento.
 *
 * Recibe la lista completa de fotos del paso para poder navegar entre ellas
 * sin cerrar y volver a abrir el modal. Se cierra con Escape o con clic fuera
 * del cuadro.
 */
export default function MaintenancePhotoViewer({
  fotos = [],
  indiceInicial = 0,
  pasoNumero,
  pasoTexto,
  onClose,
}) {
  const total = fotos.length;
  const [indice, setIndice] = useState(() => {
    const valor = Number(indiceInicial);
    return Number.isInteger(valor) && valor >= 0 && valor < total ? valor : 0;
  });

  const hayVarias = total > 1;
  const foto = fotos[indice] ?? null;

  const anterior = useCallback(() => {
    setIndice((actual) => (actual - 1 + total) % total);
  }, [total]);

  const siguiente = useCallback(() => {
    setIndice((actual) => (actual + 1) % total);
  }, [total]);

  useEffect(() => {
    const alPresionar = (evento) => {
      if (evento.key === "Escape") {
        onClose();
        return;
      }
      if (!hayVarias) return;
      if (evento.key === "ArrowLeft") anterior();
      if (evento.key === "ArrowRight") siguiente();
    };

    document.addEventListener("keydown", alPresionar);

    const overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", alPresionar);
      document.body.style.overflow = overflowAnterior;
    };
  }, [anterior, hayVarias, onClose, siguiente]);

  if (!foto) return null;

  const tituloPaso = `Foto del paso ${pasoNumero ?? ""}`.trim();

  return (
    <div
      className="equipment-modal-backdrop maintenance-photo-viewer"
      onMouseDown={onClose}
    >
      <div
        className="maintenance-photo-viewer__dialog"
        role="dialog"
        aria-modal="true"
        aria-label={tituloPaso}
        onMouseDown={(evento) => evento.stopPropagation()}
      >
        <header className="maintenance-photo-viewer__head">
          <div className="maintenance-photo-viewer__title">
            <strong>{tituloPaso}</strong>
            {pasoTexto && <small title={pasoTexto}>{pasoTexto}</small>}
          </div>

          <div className="maintenance-photo-viewer__tools">
            <span className="maintenance-photo-viewer__counter">
              {indice + 1} / {total}
            </span>
            <a
              className="maintenance-photo-viewer__icon-btn"
              href={foto.src}
              download={foto.nombre || "foto-paso.jpg"}
              title="Descargar foto"
              aria-label="Descargar foto"
            >
              <FiDownload aria-hidden="true" />
            </a>
            <button
              type="button"
              className="maintenance-photo-viewer__icon-btn"
              onClick={onClose}
              title="Cerrar vista de la foto"
              aria-label="Cerrar vista de la foto"
            >
              <FiX aria-hidden="true" />
            </button>
          </div>
        </header>

        <div className="maintenance-photo-viewer__stage">
          {hayVarias && (
            <button
              type="button"
              className="maintenance-photo-viewer__nav maintenance-photo-viewer__nav--prev"
              onClick={anterior}
              title="Foto anterior"
              aria-label="Foto anterior"
            >
              <FiChevronLeft aria-hidden="true" />
            </button>
          )}

          <img
            src={foto.src}
            alt={foto.nombre || `Foto del paso ${pasoNumero ?? ""}`.trim()}
          />

          {hayVarias && (
            <button
              type="button"
              className="maintenance-photo-viewer__nav maintenance-photo-viewer__nav--next"
              onClick={siguiente}
              title="Foto siguiente"
              aria-label="Foto siguiente"
            >
              <FiChevronRight aria-hidden="true" />
            </button>
          )}
        </div>

        {foto.nombre && (
          <p className="maintenance-photo-viewer__name" title={foto.nombre}>
            {foto.nombre}
          </p>
        )}

        {hayVarias && (
          <ul className="maintenance-photo-viewer__thumbs">
            {fotos.map((item, posicion) => (
              <li key={item.id ?? `${item.nombre}-${posicion}`}>
                <button
                  type="button"
                  className={
                    posicion === indice
                      ? "maintenance-photo-viewer__thumb is-active"
                      : "maintenance-photo-viewer__thumb"
                  }
                  onClick={() => setIndice(posicion)}
                  title={item.nombre}
                  aria-label={`Ver foto ${posicion + 1} de ${total}`}
                  aria-current={posicion === indice ? "true" : undefined}
                >
                  <img src={item.src} alt={item.nombre} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

MaintenancePhotoViewer.propTypes = {
  fotos: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string,
      nombre: PropTypes.string,
      src: PropTypes.string.isRequired,
    })
  ),
  indiceInicial: PropTypes.number,
  pasoNumero: PropTypes.number,
  pasoTexto: PropTypes.string,
  onClose: PropTypes.func.isRequired,
};
