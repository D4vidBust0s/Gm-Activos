import { useEffect, useState } from "react";
import PropTypes from "prop-types";
import { toast } from "react-hot-toast";
import { FiX } from "react-icons/fi";
import Swal from "sweetalert2";

import {
  categoriesApi,
  imagenCategoriaSrc,
  imagenSubcategoriaSrc,
  locationsApi,
  subcategoriesApi,
} from "../../api/equipmentCatalogs";
import { equipmentApi } from "../../api/equipment";
import CatalogFormModal from "./CatalogFormModal";
import "./Equipment.css";

const ESTADOS_INICIALES = [
  { valor: "Protegido", etiqueta: "Protegido (backup, no usable todavía)" },
  { valor: "Disponible", etiqueta: "Disponible" },
];

const separarLineas = (valor) =>
  String(valor ?? "")
    .split("\n")
    .map((linea) => linea.trim())
    .filter(Boolean);

/**
 * Formulario de alta y edición de los datos del equipo.
 * La categoría, subcategoría y ubicación se gestionan aquí; las observaciones,
 * restricciones y estados tienen sus propias acciones en la ficha.
 * En la página de alta (`amplio`) usa todo el ancho disponible.
 */
export default function EquipmentForm({
  equipo = null,
  categorias = [],
  subcategorias = [],
  ubicaciones = [],
  onSaved,
  onCancel,
  onCatalogsRefresh,
  amplio = false,
}) {
  const esEdicion = Boolean(equipo);
  const [formulario, setFormulario] = useState(() => ({
    placa: equipo?.placa ?? "",
    categoriaId: equipo?.categoria?.id ?? "",
    subcategoriaId: equipo?.subcategoria?.id ?? "",
    ubicacionId: equipo?.ubicacion?.id ?? "",
    observaciones: "",
    restricciones: [],
    estadoInicial: "Protegido",
  }));
  const [nuevaRestriccion, setNuevaRestriccion] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [modalSubcategoria, setModalSubcategoria] = useState(false);
  const [guardandoSubcategoria, setGuardandoSubcategoria] = useState(false);
  const [placaEstado, setPlacaEstado] = useState({
    estado: "idle",
    mensaje: "",
  });

  const equipoId = equipo?.id ?? "";
  const placaOriginal = equipo?.placa ?? "";

  const actualizar = (campo, valor) =>
    setFormulario((previo) => ({ ...previo, [campo]: valor }));

  /** Las restricciones se cargan como tarjetas, no como líneas de texto. */
  const agregarRestriccion = () => {
    const texto = nuevaRestriccion.trim();
    if (!texto) return;

    setFormulario((previo) =>
      previo.restricciones.includes(texto)
        ? previo
        : { ...previo, restricciones: [...previo.restricciones, texto] }
    );
    setNuevaRestriccion("");
  };

  const quitarRestriccion = (texto) =>
    setFormulario((previo) => ({
      ...previo,
      restricciones: previo.restricciones.filter((item) => item !== texto),
    }));

  /**
   * Validación en vivo de la placa: al escribir consulta si ya existe.
   * En edición excluye el propio equipo para poder conservar su placa.
   */
  useEffect(() => {
    const placa = formulario.placa.trim();

    if (!placa) {
      setPlacaEstado({ estado: "idle", mensaje: "" });
      return undefined;
    }

    if (
      esEdicion &&
      placa.toLowerCase() === String(placaOriginal).trim().toLowerCase()
    ) {
      setPlacaEstado({ estado: "idle", mensaje: "" });
      return undefined;
    }

    let vigente = true;
    setPlacaEstado({ estado: "verificando", mensaje: "Verificando placa…" });

    const temporizador = setTimeout(async () => {
      try {
        const resultado = await equipmentApi.checkPlate({
          placa,
          excluirId: equipoId || undefined,
        });
        if (!vigente) return;

        setPlacaEstado(
          resultado.disponible
            ? { estado: "disponible", mensaje: "Placa disponible" }
            : {
                estado: "duplicada",
                mensaje: `La placa "${
                  resultado.equipo?.placa ?? placa
                }" ya está registrada.`,
              }
        );
      } catch (error) {
        if (!vigente) return;
        setPlacaEstado({
          estado: "error",
          mensaje: error?.message || "No se pudo verificar la placa.",
        });
      }
    }, 350);

    return () => {
      vigente = false;
      clearTimeout(temporizador);
    };
  }, [formulario.placa, equipoId, placaOriginal, esEdicion]);

  const subcategoriasDeCategoria = subcategorias.filter(
    (subcategoria) =>
      String(subcategoria.categoria?.id ?? subcategoria.categoriaId) ===
      String(formulario.categoriaId)
  );

  const subcategoriasActivas = subcategoriasDeCategoria.filter(
    (subcategoria) => subcategoria.activo
  );

  const subcategoriaSeleccionada = subcategoriasDeCategoria.find(
    (subcategoria) => String(subcategoria._id) === String(formulario.subcategoriaId)
  );

  const subcategoriasVisibles = subcategoriasDeCategoria.filter(
    (subcategoria) =>
      subcategoria.activo ||
      String(subcategoria._id) === String(formulario.subcategoriaId)
  );

  const categoriaSeleccionada = categorias.find(
    (categoria) => String(categoria._id) === String(formulario.categoriaId)
  );

  // La descripción técnica es una sola por subcategoría (o categoría): el
  // equipo no guarda la suya. Se muestra lo que heredará al guardar.
  const descripcionHeredada =
    String(subcategoriaSeleccionada?.descripcion ?? "").trim() ||
    String(categoriaSeleccionada?.descripcion ?? "").trim() ||
    String(equipo?.descripcion ?? "").trim();

  const imagenHeredada = subcategoriaSeleccionada?.imagen
    ? imagenSubcategoriaSrc(subcategoriaSeleccionada, "full")
    : categoriaSeleccionada?.imagen
      ? imagenCategoriaSrc(categoriaSeleccionada, "full")
      : "";

  const origenImagen = subcategoriaSeleccionada?.imagen
    ? "subcategoría"
    : categoriaSeleccionada?.imagen
      ? "categoría"
      : null;

  const placaInputClass =
    placaEstado.estado === "duplicada"
      ? "equipment-input--invalid"
      : placaEstado.estado === "disponible"
        ? "equipment-input--valid"
        : "";

  const placaStatusClass =
    placaEstado.estado === "duplicada"
      ? "equipment-placa-status equipment-placa-status--error"
      : placaEstado.estado === "disponible"
        ? "equipment-placa-status equipment-placa-status--ok"
        : placaEstado.estado === "error"
          ? "equipment-placa-status equipment-placa-status--warning"
          : "equipment-placa-status equipment-placa-status--checking";

  const crearCatalogo = async (tipo) => {
    const esCategoria = tipo === "categoria";
    const resultado = await Swal.fire({
      title: esCategoria ? "Nueva categoría" : "Nueva ubicación",
      input: "text",
      inputPlaceholder: esCategoria ? "Ej. Iluminación" : "Ej. Estudio 3",
      showCancelButton: true,
      confirmButtonText: "Crear",
      cancelButtonText: "Cancelar",
      confirmButtonColor: "#890000",
      inputValidator: (valor) =>
        !String(valor ?? "").trim() ? "Escribe un nombre" : null,
    });

    if (!resultado.isConfirmed) return;

    try {
      const api = esCategoria ? categoriesApi : locationsApi;
      const creado = await api.create({ nombre: String(resultado.value).trim() });
      await onCatalogsRefresh?.();

      setFormulario((previo) => ({
        ...previo,
        [esCategoria ? "categoriaId" : "ubicacionId"]: String(creado._id),
      }));

      toast.success(esCategoria ? "Categoría creada" : "Ubicación creada");
    } catch (error) {
      toast.error(error?.message || "No se pudo crear el elemento");
    }
  };

  const crearSubcategoria = async (payload) => {
    setGuardandoSubcategoria(true);
    try {
      const creada = await subcategoriesApi.create(payload);
      await onCatalogsRefresh?.();
      setFormulario((previo) => ({
        ...previo,
        subcategoriaId: String(creada._id),
      }));
      setModalSubcategoria(false);
      toast.success("Subcategoría creada y seleccionada");
    } catch (error) {
      toast.error(error?.message || "No se pudo crear la subcategoría");
    } finally {
      setGuardandoSubcategoria(false);
    }
  };

  const enviar = async (evento) => {
    evento.preventDefault();

    if (!formulario.placa.trim()) {
      toast.error("La placa es obligatoria");
      return;
    }
    if (!formulario.categoriaId) {
      toast.error("Selecciona una categoría");
      return;
    }
    if (subcategoriasActivas.length > 0 && !formulario.subcategoriaId) {
      toast.error("Selecciona una subcategoría para esta categoría");
      return;
    }
    if (!formulario.ubicacionId) {
      toast.error("Selecciona una ubicación");
      return;
    }
    if (placaEstado.estado === "verificando") {
      toast.error("Espera a que termine la verificación de la placa");
      return;
    }
    if (placaEstado.estado === "duplicada") {
      toast.error("Esa placa ya está registrada. Usa una placa diferente.");
      return;
    }

    setGuardando(true);

    try {
      const payload = {
        placa: formulario.placa.trim(),
        categoriaId: formulario.categoriaId,
        subcategoriaId: formulario.subcategoriaId || null,
        ubicacionId: formulario.ubicacionId,
      };

      if (!esEdicion) {
        payload.estado =
          formulario.estadoInicial === "Disponible" ? "Activo" : "Inactivo";
        payload.motivoInactivo =
          formulario.estadoInicial === "Disponible"
            ? null
            : formulario.estadoInicial;
        payload.observaciones = separarLineas(formulario.observaciones);
        payload.restricciones = formulario.restricciones;
      }

      const guardado = esEdicion
        ? await equipmentApi.update(equipo.id, payload)
        : await equipmentApi.create(payload);

      toast.success(esEdicion ? "Equipo actualizado" : "Equipo creado");
      onSaved?.(guardado);
    } catch (error) {
      toast.error(error?.message || "No se pudo guardar el equipo");
    } finally {
      setGuardando(false);
    }
  };

  return (
    <>
      <form
        className={`equipment-form ${amplio ? "equipment-form--page" : ""}`}
        onSubmit={enviar}
      >
        <div className="equipment-form-grid">
        <label className="equipment-field equipment-field--placa">
          <span>Placa / código de barras *</span>
          <input
            type="text"
            value={formulario.placa}
            onChange={(evento) => actualizar("placa", evento.target.value)}
            placeholder="Escanea o escribe la placa"
            autoFocus={!esEdicion}
            maxLength={80}
            className={placaInputClass || undefined}
            aria-invalid={placaEstado.estado === "duplicada"}
          />
          {placaEstado.estado !== "idle" && (
            <small
              className={placaStatusClass}
              role={placaEstado.estado === "duplicada" ? "alert" : "status"}
            >
              {placaEstado.estado === "duplicada"
                ? "⛔ "
                : placaEstado.estado === "disponible"
                  ? "✓ "
                  : ""}
              {placaEstado.mensaje}
            </small>
          )}
        </label>

        <label className="equipment-field equipment-field--categoria">
          <span>Categoría *</span>
          <div className="equipment-field-row">
            <select
              value={formulario.categoriaId}
              onChange={(evento) =>
                setFormulario((previo) => ({
                  ...previo,
                  categoriaId: evento.target.value,
                  subcategoriaId: "",
                }))
              }
            >
              <option value="">Selecciona una categoría</option>
              {categorias
                .filter(
                  (categoria) =>
                    categoria.activo || String(categoria._id) === formulario.categoriaId
                )
                .map((categoria) => (
                  <option key={categoria._id} value={categoria._id}>
                    {categoria.nombre}
                    {categoria.activo ? "" : " (desactivada)"}
                  </option>
                ))}
            </select>
            {categoriaSeleccionada?.imagen && (
              <span className="equipment-category-thumb" title="Imagen de la categoría">
                <img
                  src={imagenCategoriaSrc(categoriaSeleccionada, "thumb")}
                  alt={`Imagen de ${categoriaSeleccionada.nombre}`}
                />
              </span>
            )}
            <button
              type="button"
              className="equipment-mini-btn"
              onClick={() => crearCatalogo("categoria")}
              title="Crear categoría"
            >
              +
            </button>
          </div>
        </label>

        <label className="equipment-field equipment-field--ubicacion">
          <span>Ubicación *</span>
          <div className="equipment-field-row">
            <select
              value={formulario.ubicacionId}
              onChange={(evento) => actualizar("ubicacionId", evento.target.value)}
            >
              <option value="">Selecciona una ubicación</option>
              {ubicaciones
                .filter(
                  (ubicacion) =>
                    ubicacion.activo || String(ubicacion._id) === formulario.ubicacionId
                )
                .map((ubicacion) => (
                  <option key={ubicacion._id} value={ubicacion._id}>
                    {ubicacion.nombre}
                    {ubicacion.activo ? "" : " (desactivada)"}
                  </option>
                ))}
            </select>
            <button
              type="button"
              className="equipment-mini-btn"
              onClick={() => crearCatalogo("ubicacion")}
              title="Crear ubicación"
            >
              +
            </button>
          </div>
        </label>

        <div className="equipment-field equipment-field--wide equipment-field--subcategoria">
          <div className="equipment-subcategory-head">
            <span>
              Subcategoría {subcategoriasActivas.length > 0 ? "*" : ""}
            </span>
            {formulario.categoriaId && subcategoriasVisibles.length > 0 && (
              <button
                type="button"
                className="equipment-btn equipment-btn--ghost equipment-btn--sm"
                onClick={() => setModalSubcategoria(true)}
                disabled={guardando}
              >
                + Agregar subcategoría
              </button>
            )}
          </div>

          {!formulario.categoriaId ? (
            <p className="equipment-hint">
              Selecciona una categoría para ver sus subcategorías o crear una
              nueva.
            </p>
          ) : subcategoriasVisibles.length === 0 ? (
            <div className="equipment-subcategory-empty">
              <span>
                Esta categoría todavía no tiene subcategorías. Puedes crear la
                primera aquí mismo, con su imagen genérica.
              </span>
              <button
                type="button"
                className="equipment-btn equipment-btn--sm"
                onClick={() => setModalSubcategoria(true)}
                disabled={guardando}
              >
                + Agregar subcategoría
              </button>
            </div>
          ) : (
            <div className="equipment-subcategory-grid">
              {subcategoriasVisibles.map((subcategoria) => {
                const seleccionada =
                  String(subcategoria._id) === String(formulario.subcategoriaId);
                const imagen = imagenSubcategoriaSrc(subcategoria, "thumb");

                return (
                  <button
                    key={subcategoria._id}
                    type="button"
                    className={`equipment-subcategory-card ${
                      seleccionada ? "equipment-subcategory-card--selected" : ""
                    } ${subcategoria.activo ? "" : "equipment-subcategory-card--inactive"}`}
                    onClick={() => actualizar("subcategoriaId", String(subcategoria._id))}
                    aria-pressed={seleccionada}
                    disabled={!subcategoria.activo && !seleccionada}
                  >
                    <span className="equipment-subcategory-card__media">
                      {imagen ? (
                        <img
                          src={imagen}
                          alt={`Imagen de ${subcategoria.nombre}`}
                        />
                      ) : (
                        <span className="equipment-subcategory-card__placeholder">
                          {subcategoria.nombre.slice(0, 1).toUpperCase()}
                        </span>
                      )}
                    </span>
                    <span className="equipment-subcategory-card__copy">
                      <strong>{subcategoria.nombre}</strong>
                      <small>
                        {subcategoria.activo
                          ? subcategoria.descripcion || "Subcategoría"
                          : "Desactivada"}
                      </small>
                    </span>
                    {seleccionada && (
                      <span className="equipment-subcategory-card__check">✓</span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {subcategoriasVisibles.length > 0 && (
            <p className="equipment-hint">
              La imagen de la subcategoría se usa como imagen genérica del
              equipo. Si no tiene, se hereda la de la categoría.
            </p>
          )}
        </div>

        <div className="equipment-field equipment-field--wide equipment-field--descripcion">
          <span>Descripción técnica</span>
          <p className="equipment-description-inherited">
            {descripcionHeredada || "Sin descripción."}
          </p>
        </div>

        {!esEdicion && (
          <label className="equipment-field equipment-field--estado">
            <span>Estado inicial *</span>
            <select
              value={formulario.estadoInicial}
              onChange={(evento) => actualizar("estadoInicial", evento.target.value)}
            >
              {ESTADOS_INICIALES.map((estado) => (
                <option key={estado.valor} value={estado.valor}>
                  {estado.etiqueta}
                </option>
              ))}
            </select>
          </label>
        )}

        <div className="equipment-field equipment-field--imagen">
          <span>Imagen genérica heredada</span>
          {imagenHeredada ? (
            <div className="equipment-inherited-image">
              <img src={imagenHeredada} alt="Imagen genérica del equipo" />
              <p>
                Imagen de la {origenImagen}. Se cambia una sola vez en{" "}
                <strong>Catalogs</strong>; los equipos no guardan imagen propia.
              </p>
            </div>
          ) : (
            <p className="equipment-hint">
              Esta categoría/subcategoría no tiene imagen genérica. Puedes
              agregarla en <strong>Catalogs</strong>.
            </p>
          )}
        </div>

        {!esEdicion && (
          <>
            <div className="equipment-field equipment-field--wide equipment-field--restricciones">
              <span>Restricciones iniciales</span>

              <div className="equipment-restriction-editor">
                <div className="equipment-restriction-editor__input">
                  <input
                    type="text"
                    value={nuevaRestriccion}
                    onChange={(evento) => setNuevaRestriccion(evento.target.value)}
                    onKeyDown={(evento) => {
                      if (evento.key !== "Enter") return;
                      evento.preventDefault();
                      agregarRestriccion();
                    }}
                    placeholder="Ej. Usar solo en estudio, no en exterior"
                    maxLength={200}
                  />
                  <button
                    type="button"
                    className="equipment-btn equipment-btn--sm"
                    onClick={agregarRestriccion}
                    disabled={guardando || !nuevaRestriccion.trim()}
                  >
                    + Agregar
                  </button>
                </div>

                {formulario.restricciones.length === 0 ? (
                  <p className="equipment-hint">
                    Sin restricciones. Cada una se guarda como una tarjeta y se
                    muestra al solicitar el equipo.
                  </p>
                ) : (
                  <ul className="equipment-restriction-cards">
                    {formulario.restricciones.map((texto) => (
                      <li key={texto} className="equipment-restriction-card">
                        <span>⚠ {texto}</span>
                        <button
                          type="button"
                          onClick={() => quitarRestriccion(texto)}
                          title="Eliminar restricción"
                          aria-label={`Eliminar la restricción: ${texto}`}
                        >
                          <FiX aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <label className="equipment-field equipment-field--observaciones">
              <span>Observaciones iniciales (una por línea)</span>
              <textarea
                rows={3}
                value={formulario.observaciones}
                onChange={(evento) => actualizar("observaciones", evento.target.value)}
                placeholder="Ej. Funciona correctamente con el cable #3"
              />
            </label>
          </>
        )}
      </div>

      <div className="equipment-form-actions">
        <button
          type="submit"
          className="equipment-btn"
          disabled={
            guardando ||
            placaEstado.estado === "verificando" ||
            placaEstado.estado === "duplicada"
          }
        >
          {guardando ? "Guardando..." : esEdicion ? "Guardar cambios" : "Crear equipo"}
        </button>

        {onCancel && (
          <button
            type="button"
            className="equipment-btn equipment-btn--ghost"
            onClick={onCancel}
            disabled={guardando}
          >
            Cancelar
          </button>
        )}
        </div>
      </form>

      {modalSubcategoria && (
        <CatalogFormModal
          tipo="subcategoria"
          categorias={categorias}
          categoriaIdInicial={formulario.categoriaId}
          bloquearCategoria
          onSubmit={crearSubcategoria}
          onClose={() => setModalSubcategoria(false)}
          guardando={guardandoSubcategoria}
        />
      )}
    </>
  );
}

EquipmentForm.propTypes = {
  equipo: PropTypes.object,
  categorias: PropTypes.array,
  subcategorias: PropTypes.array,
  ubicaciones: PropTypes.array,
  onSaved: PropTypes.func,
  onCancel: PropTypes.func,
  onCatalogsRefresh: PropTypes.func,
  amplio: PropTypes.bool,
};
