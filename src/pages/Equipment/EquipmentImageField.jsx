import { useRef, useState } from "react";
import PropTypes from "prop-types";
import { toast } from "react-hot-toast";

import { leerImagenEquipo, formatearPeso } from "../../utils/equipmentImage";

/**
 * Selector de imagen genérica para categorías y subcategorías.
 * La imagen grande y la miniatura las genera este componente antes de enviarlas.
 */
export default function EquipmentImageField({
  url = "",
  hayImagen = false,
  onChange,
  onRemove,
  deshabilitado = false,
}) {
  const inputRef = useRef(null);
  const [cargando, setCargando] = useState(false);

  const seleccionar = async (evento) => {
    const archivo = evento.target.files?.[0];
    evento.target.value = "";
    if (!archivo) return;

    setCargando(true);
    try {
      const resultado = await leerImagenEquipo(archivo);
      if (resultado.error) {
        toast.error(resultado.error);
        return;
      }
      onChange?.(resultado);
    } finally {
      setCargando(false);
    }
  };

  return (
    <div className="equipment-image-field">
      <div className="equipment-image-preview">
        {url ? (
          <img src={url} alt="Imagen genérica" />
        ) : (
          <span className="equipment-image-empty">Sin imagen</span>
        )}
      </div>

      <div className="equipment-image-actions">
        <button
          type="button"
          className="equipment-btn"
          onClick={() => inputRef.current?.click()}
          disabled={deshabilitado || cargando}
        >
          {cargando ? "Procesando..." : hayImagen || url ? "Cambiar imagen" : "Agregar imagen"}
        </button>

        {url && (
          <button
            type="button"
            className="equipment-btn equipment-btn--ghost"
            onClick={onRemove}
            disabled={deshabilitado || cargando}
          >
            Quitar
          </button>
        )}

        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={seleccionar}
          hidden
        />
      </div>

      <p className="equipment-hint">
        JPG, PNG o WebP · máximo {formatearPeso(4 * 1024 * 1024)}. La imagen es
        genérica: los equipos de este nivel la heredan.
      </p>
    </div>
  );
}

EquipmentImageField.propTypes = {
  url: PropTypes.string,
  hayImagen: PropTypes.bool,
  onChange: PropTypes.func,
  onRemove: PropTypes.func,
  deshabilitado: PropTypes.bool,
};
