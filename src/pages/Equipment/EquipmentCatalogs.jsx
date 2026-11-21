import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-hot-toast";
import Swal from "sweetalert2";
import { FiEdit3, FiPlus, FiRefreshCw, FiTrash2 } from "react-icons/fi";

import BaseOperations2 from "../../Components/Body-Section/Bases/BaseOperations2";
import {
  categoriesApi,
  imagenCategoriaSrc,
  imagenSubcategoriaSrc,
  locationsApi,
  subcategoriesApi,
} from "../../api/equipmentCatalogs";
import { useEquipmentCatalogs } from "../../hooks/useEquipmentCatalogs";
import CatalogFormModal from "./CatalogFormModal";
import "./Equipment.css";

const TABS = [
  { id: "categorias", label: "Categorías" },
  { id: "subcategorias", label: "Subcategorías" },
  { id: "ubicaciones", label: "Ubicaciones" },
];

/** CRUD de categorías, subcategorías y ubicaciones. */
export default function EquipmentCatalogs() {
  const [tab, setTab] = useState("categorias");
  const [modal, setModal] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const {
    categorias,
    subcategorias,
    ubicaciones,
    cargando,
    error,
    recargar,
  } = useEquipmentCatalogs();

  const esCategoria = tab === "categorias";
  const esSubcategoria = tab === "subcategorias";
  const esUbicacion = tab === "ubicaciones";

  const items = useMemo(() => {
    if (esCategoria) return categorias;
    if (esSubcategoria) return subcategorias;
    return ubicaciones;
  }, [esCategoria, esSubcategoria, categorias, subcategorias, ubicaciones]);

  const etiqueta = esCategoria
    ? "categoría"
    : esSubcategoria
      ? "subcategoría"
      : "ubicación";

  const api = esCategoria
    ? categoriesApi
    : esSubcategoria
      ? subcategoriesApi
      : locationsApi;

  const guardar = async (payload) => {
    setGuardando(true);
    try {
      if (modal?.item) {
        await api.update(modal.item._id, payload);
      } else {
        await api.create(payload);
      }

      toast.success(
        modal?.item ? `${etiqueta} actualizada` : `${etiqueta} creada`
      );
      setModal(null);
      await recargar();
    } catch (err) {
      toast.error(err?.message || `No se pudo guardar la ${etiqueta}`);
    } finally {
      setGuardando(false);
    }
  };

  const alternarActivo = async (item) => {
    try {
      await api.update(item._id, {
        nombre: item.nombre,
        descripcion: item.descripcion ?? "",
        orden: item.orden ?? 0,
        activo: !item.activo,
        ...(esSubcategoria
          ? { categoriaId: item.categoria?.id ?? item.categoriaId }
          : {}),
      });
      toast.success(item.activo ? "Desactivado" : "Activado");
      await recargar();
    } catch (err) {
      toast.error(err?.message || "No se pudo cambiar el estado");
    }
  };

  const eliminar = async (item) => {
    const resultado = await Swal.fire({
      icon: "warning",
      title: `¿Eliminar la ${etiqueta}?`,
      text:
        esCategoria
          ? `${item.nombre} · ${item.subcategorias ?? 0} subcategoría(s) · ${item.uso ?? 0} equipo(s)`
          : `${item.nombre} · ${item.uso ?? 0} equipo(s)`,
      showCancelButton: true,
      confirmButtonText: "Sí, eliminar",
      cancelButtonText: "Cancelar",
      confirmButtonColor: "#EB464B",
    });

    if (!resultado.isConfirmed) return;

    try {
      await api.remove(item._id);
      toast.success("Eliminado");
      await recargar();
    } catch (err) {
      toast.error(err?.message || "No se pudo eliminar");
    }
  };

  const contenido = (
    <div className="equipment-page">
      <div className="equipment-toolbar">
        <div className="equipment-tabs equipment-tabs--inline">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`equipment-tab ${tab === item.id ? "equipment-tab--active" : ""}`}
              onClick={() => setTab(item.id)}
            >
              {item.label} (
              {item.id === "categorias"
                ? categorias.length
                : item.id === "subcategorias"
                  ? subcategorias.length
                  : ubicaciones.length}
              )
            </button>
          ))}
        </div>

        <div className="equipment-toolbar__spacer" />

        <button
          type="button"
          className="equipment-icon-btn"
          onClick={recargar}
          title="Actualizar"
        >
          <FiRefreshCw />
        </button>

        <button
          type="button"
          className="equipment-btn"
          onClick={() => setModal({ tipo: tab, item: null })}
        >
          <FiPlus /> Nueva {etiqueta}
        </button>
      </div>

      {error && <p className="equipment-error">{error}</p>}

      <div className="equipment-table-wrap">
        <table className="equipment-table">
          <thead>
            <tr>
              <th>Imagen</th>
              {esSubcategoria && <th>Categoría</th>}
              <th>Nombre</th>
              <th>Descripción</th>
              {esCategoria && <th>Subcategorías</th>}
              <th>Equipos</th>
              <th>Estado</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {cargando && items.length === 0 ? (
              <tr>
                <td colSpan={esCategoria ? 8 : 7} className="equipment-empty">
                  Cargando…
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={esCategoria ? 8 : 7} className="equipment-empty">
                  Aún no hay {esCategoria ? "categorías" : esSubcategoria ? "subcategorías" : "ubicaciones"}.
                </td>
              </tr>
            ) : (
              items.map((item) => {
                const imagen = esCategoria
                  ? imagenCategoriaSrc(item, "thumb")
                  : esSubcategoria
                    ? imagenSubcategoriaSrc(item, "thumb")
                    : "";

                return (
                  <tr key={item._id}>
                    <td>
                      {esUbicacion ? (
                        <span aria-hidden="true">📍</span>
                      ) : imagen ? (
                        <img
                          src={imagen}
                          alt={item.nombre}
                          className="equipment-row-thumb__img"
                          loading="lazy"
                        />
                      ) : (
                        <span className="equipment-muted">Sin imagen</span>
                      )}
                    </td>
                    {esSubcategoria && (
                      <td>{item.categoria?.nombre || "Sin categoría"}</td>
                    )}
                    <td>
                      <strong>{item.nombre}</strong>
                    </td>
                    <td>{item.descripcion || "—"}</td>
                    {esCategoria && <td>{item.subcategorias ?? 0}</td>}
                    <td>{item.uso ?? 0}</td>
                    <td>
                      <span
                        className={`equipment-status ${
                          item.activo
                            ? "equipment-status--disponible"
                            : "equipment-status--baja"
                        }`}
                      >
                        {item.activo ? "Activa" : "Desactivada"}
                      </span>
                    </td>
                    <td>
                      <div className="equipment-note-actions">
                        <button
                          type="button"
                          className="equipment-link-btn"
                          onClick={() => setModal({ tipo: tab, item })}
                        >
                          <FiEdit3 /> Editar
                        </button>
                        <button
                          type="button"
                          className="equipment-link-btn"
                          onClick={() => alternarActivo(item)}
                        >
                          {item.activo ? "Desactivar" : "Activar"}
                        </button>
                        <button
                          type="button"
                          className="equipment-link-btn equipment-link-btn--danger"
                          onClick={() => eliminar(item)}
                        >
                          <FiTrash2 /> Eliminar
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <p className="equipment-hint">
        La imagen se sube una sola vez por categoría o subcategoría; los equipos
        la heredan. Una categoría con subcategorías o equipos no se puede
        eliminar: se desactiva.{" "}
        <Link to="/equipment">Volver al inventario</Link>
      </p>

      {modal && (
        <CatalogFormModal
          key={`${modal.tipo}-${modal.item?._id ?? "nuevo"}`}
          tipo={
            modal.tipo === "categorias"
              ? "categoria"
              : modal.tipo === "subcategorias"
                ? "subcategoria"
                : "ubicacion"
          }
          item={modal.item}
          categorias={categorias}
          guardando={guardando}
          onClose={() => setModal(null)}
          onSubmit={guardar}
        />
      )}
    </div>
  );

  return (
    <div className="mainContainer">
      <BaseOperations2 titulo="Catalogs" content={contenido} />
    </div>
  );
}
