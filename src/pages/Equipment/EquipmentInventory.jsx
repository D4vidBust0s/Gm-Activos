import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-hot-toast";
import {
  FiFileText,
  FiRefreshCw,
  FiSearch,
  FiSettings,
  FiPlus,
} from "react-icons/fi";

import BaseOperations2 from "../../Components/Body-Section/Bases/BaseOperations2";
import { equipmentApi, imagenEquipoSrc } from "../../api/equipment";
import { useEquipment } from "../../hooks/useEquipment";
import { useEquipmentCatalogs } from "../../hooks/useEquipmentCatalogs";
import { getCurrentUserName } from "../../utils/currentUser";
import {
  claseEstado,
  etiquetaEstado,
  restriccionesTexto,
  formatearRangoReserva,
} from "../../utils/equipmentView";
import EquipmentDetailModal from "./EquipmentDetailModal";
import { generarPdfEquipo } from "./equipmentPdf";
import "./Equipment.css";

const TARJETAS = [
  { clave: "total", label: "Total", clase: "total" },
  { clave: "disponibles", label: "Disponibles", clase: "disponible" },
  { clave: "asignados", label: "Asignados", clase: "asignado" },
  { clave: "mantenimiento", label: "Mantenimiento", clase: "mantenimiento" },
  { clave: "protegidos", label: "Protegidos", clase: "protegido" },
  { clave: "baja", label: "De baja", clase: "baja" },
];

export default function EquipmentInventory() {
  const [busqueda, setBusqueda] = useState("");
  const [categoriaId, setCategoriaId] = useState("");
  const [subcategoriaId, setSubcategoriaId] = useState("");
  const [ubicacionId, setUbicacionId] = useState("");
  const [estado, setEstado] = useState("");
  const [motivoInactivo, setMotivoInactivo] = useState("");
  const [custodia, setCustodia] = useState("");
  const [equipoAbiertoId, setEquipoAbiertoId] = useState(null);
  const [descargandoPdfId, setDescargandoPdfId] = useState(null);

  const { equipos, resumen, cargando, error, recargar } = useEquipment({
    q: busqueda,
    categoriaId,
    subcategoriaId,
    ubicacionId,
    estado,
    motivoInactivo,
    custodia,
  });

  const {
    categorias,
    subcategorias,
    ubicaciones,
    recargar: recargarCatalogos,
  } = useEquipmentCatalogs();

  const resumenVisible = resumen ?? {
    total: equipos.length,
    disponibles: 0,
    asignados: 0,
    mantenimiento: 0,
    protegidos: 0,
    baja: 0,
  };

  const subcategoriasFiltradas = useMemo(
    () =>
      subcategorias.filter(
        (subcategoria) =>
          !categoriaId ||
          String(subcategoria.categoria?.id ?? subcategoria.categoriaId) ===
            String(categoriaId)
      ),
    [subcategorias, categoriaId]
  );

  const hayFiltros = useMemo(
    () =>
      Boolean(
        busqueda.trim() ||
          categoriaId ||
          subcategoriaId ||
          ubicacionId ||
          estado ||
          motivoInactivo ||
          custodia
      ),
    [
      busqueda,
      categoriaId,
      subcategoriaId,
      ubicacionId,
      estado,
      motivoInactivo,
      custodia,
    ]
  );

  const limpiarFiltros = () => {
    setBusqueda("");
    setCategoriaId("");
    setSubcategoriaId("");
    setUbicacionId("");
    setEstado("");
    setMotivoInactivo("");
    setCustodia("");
  };

  const descargarPdf = async (equipo) => {
    if (descargandoPdfId) return;

    setDescargandoPdfId(equipo.id);
    const aviso = toast.loading(`Generando reporte PDF de ${equipo.placa}…`);

    try {
      const detalle = await equipmentApi.getById(equipo.id);
      await generarPdfEquipo(detalle, {
        generadoPor: getCurrentUserName("GM-Activos"),
      });
      toast.success("Reporte PDF descargado", { id: aviso });
    } catch (err) {
      console.error("Error al generar el PDF del equipo:", err);
      toast.error(err?.message || "No se pudo generar el reporte PDF", {
        id: aviso,
      });
    } finally {
      setDescargandoPdfId(null);
    }
  };

  const contenido = (
    <div className="equipment-page equipment-page--inventory">
      <div className="equipment-kpis">
        {TARJETAS.map((tarjeta) => (
          <div
            className={`equipment-kpi equipment-kpi--${tarjeta.clase}`}
            key={tarjeta.clave}
          >
            <span>{tarjeta.label}</span>
            <strong>{resumenVisible[tarjeta.clave] ?? 0}</strong>
          </div>
        ))}
      </div>

      <div className="equipment-toolbar">
        <label className="equipment-search-wrap">
          <FiSearch aria-hidden="true" />
          <input
            type="search"
            className="equipment-search"
            placeholder="Buscar por placa, descripción o categoría…"
            value={busqueda}
            onChange={(evento) => setBusqueda(evento.target.value)}
            aria-label="Buscar equipos"
          />
        </label>

        <select
          className="equipment-filter"
          value={categoriaId}
          onChange={(evento) => {
            setCategoriaId(evento.target.value);
            setSubcategoriaId("");
          }}
          aria-label="Filtrar por categoría"
        >
          <option value="">Todas las categorías</option>
          {categorias.map((categoria) => (
            <option key={categoria._id} value={categoria._id}>
              {categoria.nombre}
            </option>
          ))}
        </select>

        <select
          className="equipment-filter"
          value={subcategoriaId}
          onChange={(evento) => setSubcategoriaId(evento.target.value)}
          aria-label="Filtrar por subcategoría"
          disabled={subcategoriasFiltradas.length === 0}
        >
          <option value="">
            {subcategoriasFiltradas.length === 0
              ? "Sin subcategorías"
              : "Todas las subcategorías"}
          </option>
          {subcategoriasFiltradas.map((subcategoria) => (
            <option key={subcategoria._id} value={subcategoria._id}>
              {subcategoria.nombre}
            </option>
          ))}
        </select>

        <select
          className="equipment-filter"
          value={ubicacionId}
          onChange={(evento) => setUbicacionId(evento.target.value)}
          aria-label="Filtrar por ubicación"
        >
          <option value="">Todas las ubicaciones</option>
          {ubicaciones.map((ubicacion) => (
            <option key={ubicacion._id} value={ubicacion._id}>
              {ubicacion.nombre}
            </option>
          ))}
        </select>

        <select
          className="equipment-filter"
          value={estado}
          onChange={(evento) => {
            setEstado(evento.target.value);
            if (evento.target.value !== "Inactivo") setMotivoInactivo("");
          }}
          aria-label="Filtrar por estado"
        >
          <option value="">Todos los estados</option>
          <option value="Activo">Activos</option>
          <option value="Inactivo">Inactivos</option>
        </select>

        {estado === "Inactivo" && (
          <select
            className="equipment-filter"
            value={motivoInactivo}
            onChange={(evento) => setMotivoInactivo(evento.target.value)}
            aria-label="Filtrar por motivo de inactividad"
          >
            <option value="">Todos los motivos</option>
            <option value="Mantenimiento">Mantenimiento</option>
            <option value="Protegido">Protegido</option>
            <option value="Baja">Baja</option>
            <option value="Novedad">Novedad</option>
          </select>
        )}

        <select
          className="equipment-filter"
          value={custodia}
          onChange={(evento) => setCustodia(evento.target.value)}
          aria-label="Filtrar por custodia"
        >
          <option value="">Toda la custodia</option>
          <option value="1">Activos / Asignados</option>
          <option value="0">Sin custodia</option>
        </select>

        {hayFiltros && (
          <button
            type="button"
            className="equipment-btn equipment-btn--ghost equipment-btn--sm"
            onClick={limpiarFiltros}
          >
            Limpiar
          </button>
        )}

        <div className="equipment-toolbar__spacer" />

        <button
          type="button"
          className="equipment-icon-btn"
          onClick={recargar}
          title="Actualizar inventario"
        >
          <FiRefreshCw />
        </button>

        <Link
          to="/equipment/catalogs"
          className="equipment-btn equipment-btn--ghost"
        >
          <FiSettings /> Catálogos
        </Link>

        <Link to="/equipment/new" className="equipment-btn">
          <FiPlus /> Nuevo equipo
        </Link>
      </div>

      {error && <p className="equipment-error">{error}</p>}

      <div className="equipment-table-wrap">
        <table className="equipment-table">
          <thead>
            <tr>
              <th scope="col">Imagen</th>
              <th scope="col">Placa</th>
              <th scope="col">Categoría / Subcategoría</th>
              <th scope="col">Ubicación</th>
              <th scope="col">Descripción</th>
              <th scope="col">Estado</th>
              <th scope="col">Restricciones</th>
              <th scope="col">Reserva / observaciones</th>
              <th scope="col" />
            </tr>
          </thead>
          <tbody>
            {cargando && equipos.length === 0 ? (
              <tr>
                <td colSpan="9" className="equipment-empty">
                  Cargando inventario…
                </td>
              </tr>
            ) : equipos.length === 0 ? (
              <tr>
                <td colSpan="9" className="equipment-empty">
                  {hayFiltros
                    ? "No hay equipos que coincidan con los filtros."
                    : "Aún no hay equipos registrados. Crea el primero o revisa los catálogos."}
                </td>
              </tr>
            ) : (
              equipos.map((equipo) => {
                const restricciones = restriccionesTexto(equipo);
                const reserva = equipo.proximaReserva;

                return (
                  <tr
                    key={equipo.id}
                    className={
                      equipo.motivoInactivo === "Baja" ? "equipment-row--baja" : ""
                    }
                  >
                    <td>
                      <button
                        type="button"
                        className="equipment-row-thumb"
                        onClick={() => setEquipoAbiertoId(equipo.id)}
                        title="Ver ficha del equipo"
                      >
                        {equipo.imagen ? (
                          <img
                            src={imagenEquipoSrc(equipo, "thumb")}
                            alt={`Equipo ${equipo.placa}`}
                            loading="lazy"
                          />
                        ) : (
                          <span aria-hidden="true">📷</span>
                        )}
                      </button>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="equipment-link-btn equipment-link-btn--strong"
                        onClick={() => setEquipoAbiertoId(equipo.id)}
                      >
                        {equipo.placa}
                      </button>
                    </td>
                    <td>
                      {equipo.categoria?.nombre || "—"}
                      {equipo.subcategoria?.nombre && (
                        <small className="equipment-subcategory-label">
                          {equipo.subcategoria.nombre}
                        </small>
                      )}
                    </td>
                    <td>{equipo.ubicacion?.nombre || "—"}</td>
                    <td className="equipment-cell-descripcion">
                      {equipo.descripcion || "—"}
                    </td>
                    <td>
                      <span className={`equipment-status ${claseEstado(equipo)}`}>
                        {equipo.enCustodia
                          ? "Activo / Asignado"
                          : etiquetaEstado(equipo)}
                      </span>
                      {equipo.enCustodia && equipo.custodia?.trabajadorNombre && (
                        <small className="equipment-custody-note">
                          {equipo.custodia.trabajadorNombre}
                        </small>
                      )}
                    </td>
                    <td>
                      {restricciones.length > 0 ? (
                        <span
                          className="equipment-restriction-badge"
                          title={restricciones.join(" · ")}
                        >
                          ⚠ {restricciones.length}
                        </span>
                      ) : (
                        <span className="equipment-muted">—</span>
                      )}
                    </td>
                    <td>
                      {equipo.enCustodia ? (
                        <span className="equipment-reservation">
                          {equipo.custodia?.codigo || "Assignment"}
                          <small>
                            {equipo.custodia?.trabajadorNombre || "En custodia"}
                          </small>
                        </span>
                      ) : reserva ? (
                        <span className="equipment-reservation">
                          {reserva.origenCodigo || reserva.origenTipo}
                          <small>{formatearRangoReserva(reserva)}</small>
                        </span>
                      ) : (
                        <span className="equipment-muted">
                          {equipo.observaciones?.length ?? 0} obs.
                        </span>
                      )}
                    </td>
                    <td>
                      <div className="equipment-row-actions">
                        <button
                          type="button"
                          className="equipment-btn equipment-btn--sm"
                          onClick={() => setEquipoAbiertoId(equipo.id)}
                        >
                          Ver
                        </button>
                        <button
                          type="button"
                          className="equipment-btn equipment-btn--sm equipment-btn--ghost"
                          onClick={() => descargarPdf(equipo)}
                          disabled={descargandoPdfId === equipo.id}
                          title={`Descargar reporte PDF de ${equipo.placa}`}
                        >
                          <FiFileText aria-hidden="true" />{" "}
                          {descargandoPdfId === equipo.id ? "PDF…" : "PDF"}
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

      {equipoAbiertoId && (
        <EquipmentDetailModal
          equipoId={equipoAbiertoId}
          categorias={categorias}
          subcategorias={subcategorias}
          ubicaciones={ubicaciones}
          onCatalogsRefresh={recargarCatalogos}
          onClose={() => setEquipoAbiertoId(null)}
          onChanged={recargar}
        />
      )}
    </div>
  );

  return (
    <div className="mainContainer">
      <BaseOperations2 titulo="Inventory" content={contenido} />
    </div>
  );
}
