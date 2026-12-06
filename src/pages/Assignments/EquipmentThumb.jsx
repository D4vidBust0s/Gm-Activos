import { useEffect, useState } from "react";
import PropTypes from "prop-types";

import { imagenEquipoSrc } from "../../api/equipment";
import "./Assignments.css";

/**
 * Miniatura de un equipo con fallback a cámara cuando no hay imagen o falla.
 * Se comparte entre la creación y la edición de Assignments.
 */
export default function EquipmentThumb({ equipo }) {
  const src = equipo?.imagen ? imagenEquipoSrc(equipo, "thumb") : "";
  const [fallo, setFallo] = useState(false);

  useEffect(() => {
    setFallo(false);
  }, [src]);

  return (
    <span className="assignment-equipment-option__thumb">
      {src && !fallo ? (
        <img
          src={src}
          alt={`Equipo ${equipo?.placa || ""}`}
          loading="lazy"
          onError={() => setFallo(true)}
        />
      ) : (
        <span aria-hidden="true">📷</span>
      )}
    </span>
  );
}

EquipmentThumb.propTypes = {
  equipo: PropTypes.shape({
    placa: PropTypes.string,
    imagen: PropTypes.object,
  }),
};
