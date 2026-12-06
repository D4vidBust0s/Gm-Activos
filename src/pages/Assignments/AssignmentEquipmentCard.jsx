import { useCallback, useId, useState } from "react";
import PropTypes from "prop-types";
import { FiChevronDown, FiChevronUp } from "react-icons/fi";

import { equipmentApi } from "../../api/equipment";
import {
  etiquetaEstado,
  formatearFechaHora,
  restriccionesTexto,
} from "../../utils/equipmentView";
import EquipmentThumb from "./EquipmentThumb";
import "./Assignments.css";

/**
 * Tarjeta de un equipo dentro del detalle de una Assignment.
 *
 * Muestra lo imprescindible para ubicarlo en el almacén (imagen, placa y
 * ubicación) y, sin salir de la tarjeta, permite desplegar la ficha completa
 * del inventario (categoría, estado real, descripción y restricciones).
 */
export default function AssignmentEquipmentCard({ equipo }) {
  const [abierto, setAbierto] = useState(false);
  const [detalle, setDetalle] = useState(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState(null);
  const panelId = useId();

  const cargarDetalle = useCallback(async () => {
    if (detalle || cargando) return;

    if (!equipo?.equipoId) {
      setError("La Assignment no tiene el equipo vinculado al inventario.");
      return;
    }

    setCargando(true);
    setError(null);
    try {
      const data = await equipmentApi.getById(equipo.equipoId);
      setDetalle(data);
    } catch (err) {
      setError(err?.message || "No se pudo cargar el equipo completo");
    } finally {
      setCargando(false);
    }
  }, [cargando, detalle, equipo?.equipoId]);

  const alternar = () => {
    const siguiente = !abierto;
    setAbierto(siguiente);
    if (siguiente) cargarDetalle();
  };

  // La ubicación llega del listado de Assignments; si viene vacía se usa la
  // de la ficha cargada al desplegar el detalle.
  const ubicacion = equipo?.ubicacion || detalle?.ubicacion?.nombre || "";
  const restricciones = detalle ? restriccionesTexto(detalle) : [];
  const observaciones = detalle?.observaciones?.length ?? 0;

  return (
    <article
      className={`assignment-equipment-row assignment-equipment-row--compact${
        abierto ? " assignment-equipment-row--open" : ""
      }`}
    >
      <div className="assignment-equipment-row__equipment">
        <EquipmentThumb equipo={equipo} />
        <div className="assignment-equipment-row__info">
          <strong>{equipo?.placa || "Equipo"}</strong>
          <span className="assignment-equipment-row__ubicacion">
            <span aria-hidden="true">📍</span>{" "}
            {ubicacion || "Sin ubicación registrada"}
          </span>
        </div>
      </div>

      <div className="assignment-equipment-row__chips">
        {equipo?.estado && (
          <span className="assignment-chip">{equipo.estado}</span>
        )}
        {equipo?.adicional && (
          <span className="assignment-chip assignment-chip--adicional">
            Adicional
          </span>
        )}
        {equipo?.resultadoDescarga && (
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
        {equipo?.accionNovedad && (
          <span className="assignment-chip">{equipo.accionNovedad}</span>
        )}

        <button
          type="button"
          className="assignment-equipment-toggle"
          onClick={alternar}
          aria-expanded={abierto}
          aria-controls={panelId}
          title={
            abierto
              ? "Ocultar la ficha del equipo"
              : "Ver la ficha completa del equipo"
          }
        >
          {abierto ? <FiChevronUp /> : <FiChevronDown />}
          {abierto ? "Ocultar ficha" : "Ver equipo completo"}
        </button>
      </div>

      {abierto && (
        <section
          className="assignment-equipment-detail"
          id={panelId}
          aria-label={`Ficha del equipo ${equipo?.placa || ""}`.trim()}
        >
          {cargando && (
            <p className="assignment-muted">Cargando ficha del equipo…</p>
          )}

          {error && <p className="assignment-error">{error}</p>}

          {detalle && (
            <>
              <div className="assignment-detail-grid assignment-detail-grid--equipo">
                <span>
                  <small>Estado actual</small>
                  {etiquetaEstado(detalle)}
                </span>
                <span>
                  <small>Categoría</small>
                  {detalle.categoria?.nombre || "Sin categoría"}
                </span>
                <span>
                  <small>Subcategoría</small>
                  {detalle.subcategoria?.nombre || "Sin subcategoría"}
                </span>
                <span>
                  <small>Ubicación</small>
                  {detalle.ubicacion?.nombre || "Sin ubicación"}
                </span>
                <span>
                  <small>Creado</small>
                  {formatearFechaHora(detalle.createdAt)}
                </span>
                <span>
                  <small>Observaciones</small>
                  {observaciones === 0
                    ? "Sin observaciones"
                    : `${observaciones} registrada${
                        observaciones === 1 ? "" : "s"
                      }`}
                </span>
                <span className="assignment-detail-grid__wide">
                  <small>Descripción</small>
                  {detalle.descripcion || "Sin descripción registrada"}
                </span>
              </div>

              {restricciones.length > 0 && (
                <div className="assignment-equipment-detail__restricciones">
                  <small>⚠ Restricciones del equipo</small>
                  <ul>
                    {restricciones.map((texto) => (
                      <li key={texto}>{texto}</li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </section>
      )}
    </article>
  );
}

AssignmentEquipmentCard.propTypes = {
  equipo: PropTypes.shape({
    id: PropTypes.string,
    equipoId: PropTypes.string,
    placa: PropTypes.string,
    descripcion: PropTypes.string,
    categoria: PropTypes.string,
    subcategoria: PropTypes.string,
    ubicacion: PropTypes.string,
    imagen: PropTypes.object,
    estado: PropTypes.string,
    adicional: PropTypes.bool,
    resultadoDescarga: PropTypes.string,
    accionNovedad: PropTypes.string,
  }),
};
