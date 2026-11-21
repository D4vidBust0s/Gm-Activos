import { useState } from "react";
import PropTypes from "prop-types";
import { toast } from "react-hot-toast";
import { FiSave, FiX } from "react-icons/fi";

import {
  imagenCategoriaSrc,
  imagenSubcategoriaSrc,
} from "../../api/equipmentCatalogs";
import EquipmentImageField from "./EquipmentImageField";
import "./Equipment.css";

const ETIQUETAS = {
  categoria: "categoría",
  subcategoria: "subcategoría",
  ubicacion: "ubicación",
};

/** Alta/edición de categorías, subcategorías y ubicaciones. */
export default function CatalogFormModal({
  tipo = "categoria",
  item = null,
  categorias = [],
  categoriaIdInicial = "",
  bloquearCategoria = false,
  onSubmit,
  onClose,
  guardando = false,
}) {
  const esEdicion = Boolean(item);
  const esSubcategoria = tipo === "subcategoria";
  const esUbicacion = tipo === "ubicacion";
  const etiqueta = ETIQUETAS[tipo] ?? "elemento";
  const categoriaPorDefecto =
    categoriaIdInicial ||
    (esSubcategoria && categorias.length > 0 ? String(categorias[0]._id) : "");

  const [formulario, setFormulario] = useState(() => ({
    nombre: item?.nombre ?? "",
    descripcion: item?.descripcion ?? "",
    orden: item?.orden ?? 0,
    activo: item?.activo ?? true,
    categoriaId:
      item?.categoria?.id ?? item?.categoriaId ?? categoriaPorDefecto,
  }));
  const [imagenNueva, setImagenNueva] = useState(null);
  const [quitarImagen, setQuitarImagen] = useState(false);

  const actualizar = (campo, valor) =>
    setFormulario((previo) => ({ ...previo, [campo]: valor }));

  const urlExistente = item
    ? esSubcategoria
      ? imagenSubcategoriaSrc(item, "full")
      : imagenCategoriaSrc(item, "full")
    : "";

  const preview =
    imagenNueva?.imagen?.dataUrl ||
    (!quitarImagen && !esUbicacion ? urlExistente : "");

  const enviar = (evento) => {
    evento.preventDefault();

    if (!formulario.nombre.trim()) {
      toast.error("El nombre es obligatorio");
      return;
    }
    if (esSubcategoria && !formulario.categoriaId) {
      toast.error("Selecciona la categoría");
      return;
    }
    if (esSubcategoria && !formulario.descripcion.trim()) {
      toast.error("La descripción técnica es obligatoria");
      return;
    }

    const payload = {
      nombre: formulario.nombre.trim(),
      descripcion: formulario.descripcion.trim(),
      orden: Number(formulario.orden) || 0,
      activo: Boolean(formulario.activo),
    };

    if (esSubcategoria) payload.categoriaId = formulario.categoriaId;

    if (!esUbicacion) {
      if (imagenNueva) {
        payload.imagen = imagenNueva.imagen;
        payload.imagenMiniatura = imagenNueva.imagenMiniatura;
      } else if (quitarImagen) {
        payload.imagen = null;
      }
    }

    onSubmit(payload);
  };

  return (
    <div className="equipment-modal-backdrop" onMouseDown={onClose}>
      <div
        className="equipment-modal equipment-catalog-modal"
        role="dialog"
        aria-modal="true"
        onMouseDown={(evento) => evento.stopPropagation()}
      >
        <header className="equipment-modal__head">
          <div>
            <h3>
              {esEdicion ? `Editar ${etiqueta}` : `Nueva ${etiqueta}`}
            </h3>
            <p>
              {esUbicacion
                ? "La ubicación agrupa equipos por sitio físico."
                : esSubcategoria
                  ? "La imagen y la descripción técnica son genéricas: todos los equipos de esta subcategoría las heredan."
                  : "La imagen es genérica: todos los equipos de este nivel la heredan."}
            </p>
          </div>
          <button
            type="button"
            className="equipment-icon-btn"
            onClick={onClose}
            title="Cerrar"
          >
            <FiX />
          </button>
        </header>

        <form className="equipment-catalog-form" onSubmit={enviar}>
          <div className="equipment-form-grid">
            {esSubcategoria && (
              <label className="equipment-field equipment-field--wide">
                <span>Categoría *</span>
                <select
                  value={formulario.categoriaId}
                  onChange={(evento) => actualizar("categoriaId", evento.target.value)}
                  disabled={esEdicion || bloquearCategoria}
                >
                  <option value="">Selecciona una categoría</option>
                  {categorias.map((categoria) => (
                    <option key={categoria._id} value={categoria._id}>
                      {categoria.nombre}
                    </option>
                  ))}
                </select>
                {(esEdicion || bloquearCategoria) && (
                  <small className="equipment-hint">
                    {bloquearCategoria && !esEdicion
                      ? "Se creará dentro de la categoría seleccionada en el equipo."
                      : "La categoría no se puede cambiar."}
                  </small>
                )}
              </label>
            )}

            <label className="equipment-field equipment-field--wide">
              <span>Nombre *</span>
              <input
                type="text"
                value={formulario.nombre}
                onChange={(evento) => actualizar("nombre", evento.target.value)}
                autoFocus
              />
            </label>

            <label className="equipment-field equipment-field--wide">
              <span>{esSubcategoria ? "Descripción técnica *" : "Descripción"}</span>
              <textarea
                rows={esSubcategoria ? 3 : 2}
                value={formulario.descripcion}
                onChange={(evento) => actualizar("descripcion", evento.target.value)}
                placeholder={
                  esSubcategoria
                    ? "Ej. Foco LED bicolor de alta potencia para cine y TV"
                    : "Opcional"
                }
              />
              {esSubcategoria && (
                <small className="equipment-hint">
                  Los equipos de esta subcategoría heredan esta descripción y se
                  escribe una sola vez.
                </small>
              )}
            </label>

            <label className="equipment-field">
              <span>Orden</span>
              <input
                type="number"
                value={formulario.orden}
                onChange={(evento) => actualizar("orden", evento.target.value)}
              />
            </label>

            <label className="equipment-field">
              <span>Estado</span>
              <select
                value={formulario.activo ? "activo" : "inactivo"}
                onChange={(evento) =>
                  actualizar("activo", evento.target.value === "activo")
                }
              >
                <option value="activo">Activa</option>
                <option value="inactivo">Desactivada</option>
              </select>
            </label>

            {!esUbicacion && (
              <div className="equipment-field equipment-field--wide">
                <span>Imagen genérica</span>
                <EquipmentImageField
                  url={preview}
                  hayImagen={Boolean(urlExistente)}
                  onChange={({ imagen, imagenMiniatura }) => {
                    setImagenNueva({ imagen, imagenMiniatura });
                    setQuitarImagen(false);
                  }}
                  onRemove={() => {
                    setImagenNueva(null);
                    setQuitarImagen(true);
                  }}
                  deshabilitado={guardando}
                />
                <p className="equipment-hint">
                  Se guarda una sola vez para este nivel. Los equipos no almacenan
                  su propia imagen.
                </p>
              </div>
            )}
          </div>

          <div className="equipment-form-actions">
            <button type="submit" className="equipment-btn" disabled={guardando}>
              <FiSave /> {guardando ? "Guardando..." : "Guardar"}
            </button>
            <button
              type="button"
              className="equipment-btn equipment-btn--ghost"
              onClick={onClose}
              disabled={guardando}
            >
              Cancelar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

CatalogFormModal.propTypes = {
  tipo: PropTypes.oneOf(["categoria", "subcategoria", "ubicacion"]),
  item: PropTypes.object,
  categorias: PropTypes.array,
  categoriaIdInicial: PropTypes.string,
  bloquearCategoria: PropTypes.bool,
  onSubmit: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired,
  guardando: PropTypes.bool,
};
