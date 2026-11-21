import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-hot-toast";
import { FiRefreshCw, FiSearch, FiTool } from "react-icons/fi";

import BaseOperations2 from "../../Components/Body-Section/Bases/BaseOperations2";
import { equipmentApi, imagenEquipoSrc } from "../../api/equipment";
import { useEquipment } from "../../hooks/useEquipment";
import { useEquipmentCatalogs } from "../../hooks/useEquipmentCatalogs";
import { getCurrentUserName } from "../../utils/currentUser";
import {
  claseEstado,
  etiquetaEstado,
  formatearFechaHora,
} from "../../utils/equipmentView";
import MaintenanceAttachments from "./MaintenanceAttachments";
import "./Equipment.css";

const fechaHoy = () => {
  const ahora = new Date();
  const local = new Date(
    ahora.getTime() - ahora.getTimezoneOffset() * 60 * 1000
  );
  return local.toISOString().slice(0, 10);
};

const crearFormularioInicial = () => ({
  equipoId: "",
  tipo: "Preventivo",
  descripcion: "",
  requiereSeguimiento: false,
  seguimientoInicio: fechaHoy(),
  adjuntos: [],
});

export default function EquipmentMaintenance() {
  const [busqueda, setBusqueda] = useState("");
  const [categoriaId, setCategoriaId] = useState("");
  const [subcategoriaId, setSubcategoriaId] = useState("");
  const [ubicacionId, setUbicacionId] = useState("");
  const [estado, setEstado] = useState("");
  const [motivoInactivo, setMotivoInactivo] = useState("");
  const [formulario, setFormulario] = useState(crearFormularioInicial);
  const [guardando, setGuardando] = useState(false);

  const hayFiltros = useMemo(
    () =>
      Boolean(
        busqueda.trim() ||
          categoriaId ||
          subcategoriaId ||
          ubicacionId ||
          estado ||
          motivoInactivo
      ),
    [busqueda, categoriaId, subcategoriaId, ubicacionId, estado, motivoInactivo]
  );

  const { equipos, cargando, error, recargar } = useEquipment({
    q: busqueda,
    categoriaId,
    subcategoriaId,
    ubicacionId,
    estado,
    motivoInactivo,
    enabled: hayFiltros,
  });

  const {
    equipos: equiposMantenimiento,
    cargando: cargandoMantenimiento,
    error: errorMantenimiento,
    recargar: recargarMantenimiento,
  } = useEquipment({ motivoInactivo: "Mantenimiento" });

  const { categorias, subcategorias, ubicaciones } = useEquipmentCatalogs();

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

  const equipoSeleccionado = useMemo(
    () => equipos.find((equipo) => equipo.id === formulario.equipoId) || null,
    [equipos, formulario.equipoId]
  );

  const enMantenimiento = useMemo(
    () =>
      equiposMantenimiento.filter(
        (equipo) => equipo.motivoInactivo === "Mantenimiento"
      ),
    [equiposMantenimiento]
  );

  const actualizar = (campo, valor) =>
    setFormulario((previo) => ({ ...previo, [campo]: valor }));

  const quitarSeleccion = () => actualizar("equipoId", "");

  const limpiarFiltros = () => {
    setBusqueda("");
    setCategoriaId("");
    setSubcategoriaId("");
    setUbicacionId("");
    setEstado("");
    setMotivoInactivo("");
    quitarSeleccion();
  };

  const cambiarBusqueda = (valor) => {
    setBusqueda(valor);
    quitarSeleccion();
  };

  const cambiarCategoria = (valor) => {
    setCategoriaId(valor);
    setSubcategoriaId("");
    quitarSeleccion();
  };

  const cambiarSubcategoria = (valor) => {
    setSubcategoriaId(valor);
    quitarSeleccion();
  };

  const cambiarUbicacion = (valor) => {
    setUbicacionId(valor);
    quitarSeleccion();
  };

  const cambiarEstado = (valor) => {
    setEstado(valor);
    if (valor !== "Inactivo") setMotivoInactivo("");
    quitarSeleccion();
  };

  const cambiarMotivo = (valor) => {
    setMotivoInactivo(valor);
    quitarSeleccion();
  };

  const seleccionarEquipo = (equipo) => {
    if (equipo.subEstado !== "Disponible") {
      toast.error(
        "Solo se pueden seleccionar equipos disponibles para mantenimiento"
      );
      return;
    }
    actualizar("equipoId", equipo.id);
  };

  const actualizarTodo = async () => {
    await Promise.all([recargar(), recargarMantenimiento()]);
  };

  const iniciar = async (evento) => {
    evento.preventDefault();

    if (!equipoSeleccionado) {
      toast.error("Selecciona un equipo de la tabla");
      return;
    }

    if (equipoSeleccionado.subEstado !== "Disponible") {
      toast.error("El equipo seleccionado ya no está disponible");
      await recargar();
      quitarSeleccion();
      return;
    }

    if (formulario.requiereSeguimiento && !formulario.seguimientoInicio) {
      toast.error("Indica la fecha de inicio del seguimiento");
      return;
    }

    setGuardando(true);
    try {
      await equipmentApi.startMaintenance(equipoSeleccionado.id, {
        tipo: formulario.tipo,
        descripcion: formulario.descripcion.trim(),
        requiereSeguimiento: formulario.requiereSeguimiento,
        seguimientoInicio: formulario.requiereSeguimiento
          ? new Date(`${formulario.seguimientoInicio}T08:00:00`).toISOString()
          : null,
        adjuntos: formulario.adjuntos,
      });
      toast.success("Mantenimiento iniciado; el equipo quedó inactivo");
      setFormulario(crearFormularioInicial());
      await actualizarTodo();
    } catch (err) {
      toast.error(err?.message || "No se pudo iniciar el mantenimiento");
    } finally {
      setGuardando(false);
    }
  };

  const contenido = (
    <div className="equipment-page equipment-page--maintenance">
      <div className="equipment-panel">
        <div className="equipment-panel__head">
          <h3>
            <FiTool /> Iniciar mantenimiento
          </h3>
          <div className="equipment-note-actions">
            <Link
              to="/equipment/maintenance/activos"
              className="equipment-btn equipment-btn--ghost equipment-btn--sm"
            >
              Ver Activos
            </Link>
            <Link
              to="/equipment/maintenance/monitoring"
              className="equipment-btn equipment-btn--ghost equipment-btn--sm"
            >
              Monitoring
            </Link>
          </div>
        </div>
        <p>
          Busca el equipo, selecciónalo en la tabla y completa los datos. El
          equipo pasa a <strong>Inactivo · Mantenimiento</strong> y no puede
          asignarse hasta que se finalice. No se puede iniciar si tiene reservas
          activas.
        </p>

        <div className="equipment-toolbar equipment-maintenance-filters">
          <label className="equipment-search-wrap">
            <FiSearch aria-hidden="true" />
            <input
              type="search"
              className="equipment-search"
              placeholder="Buscar por placa o descripción…"
              value={busqueda}
              onChange={(evento) => cambiarBusqueda(evento.target.value)}
              aria-label="Buscar equipos para mantenimiento"
            />
          </label>

          <select
            className="equipment-filter"
            value={categoriaId}
            onChange={(evento) => cambiarCategoria(evento.target.value)}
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
            onChange={(evento) => cambiarSubcategoria(evento.target.value)}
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
            onChange={(evento) => cambiarUbicacion(evento.target.value)}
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
            onChange={(evento) => cambiarEstado(evento.target.value)}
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
              onChange={(evento) => cambiarMotivo(evento.target.value)}
              aria-label="Filtrar por motivo de inactividad"
            >
              <option value="">Todos los motivos</option>
              <option value="Mantenimiento">Mantenimiento</option>
              <option value="Protegido">Protegido</option>
              <option value="Baja">Baja</option>
            </select>
          )}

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
            onClick={actualizarTodo}
            title="Actualizar equipos"
          >
            <FiRefreshCw />
          </button>
        </div>

        {error && <p className="equipment-error">{error}</p>}

        <div className="equipment-table-wrap equipment-maintenance-results">
          <table className="equipment-table">
            <thead>
              <tr>
                <th scope="col">Placa</th>
                <th scope="col">Categoría / Subcategoría</th>
                <th scope="col">Ubicación</th>
                <th scope="col">Descripción</th>
                <th scope="col">Estado</th>
                <th scope="col" />
              </tr>
            </thead>
            <tbody>
              {cargando && equipos.length === 0 ? (
                <tr>
                  <td colSpan="6" className="equipment-empty">
                    Cargando equipos…
                  </td>
                </tr>
              ) : equipos.length === 0 ? (
                <tr>
                  <td colSpan="6" className="equipment-empty">
                    {hayFiltros
                      ? "No hay equipos que coincidan con los filtros."
                      : "Escribe una placa o usa un filtro para buscar equipos."}
                  </td>
                </tr>
              ) : (
                equipos.map((equipo) => {
                  const seleccionado = equipo.id === formulario.equipoId;
                  const disponible = equipo.subEstado === "Disponible";

                  return (
                    <tr
                      key={equipo.id}
                      className={seleccionado ? "equipment-row--selected" : ""}
                    >
                      <td>
                        <strong>{equipo.placa}</strong>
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
                        {equipo.descripcion}
                      </td>
                      <td>
                        <span
                          className={`equipment-status ${claseEstado(equipo)}`}
                        >
                          {etiquetaEstado(equipo)}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className={`equipment-btn equipment-btn--sm${
                            seleccionado ? " equipment-btn--ghost" : ""
                          }`}
                          onClick={() => seleccionarEquipo(equipo)}
                          disabled={!disponible || guardando}
                          title={
                            disponible
                              ? "Seleccionar para mantenimiento"
                              : "Solo los equipos disponibles se pueden seleccionar"
                          }
                        >
                          {seleccionado
                            ? "Seleccionado"
                            : disponible
                            ? "Seleccionar"
                            : "No disponible"}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <form className="equipment-form-grid" onSubmit={iniciar}>
          <div className="equipment-field equipment-field--wide">
            <span>Equipo seleccionado</span>
            {equipoSeleccionado ? (
              <div className="equipment-selected">
                <div className="equipment-selected__head">
                  <div className="equipment-selected__identity">
                    <div className="equipment-selected__media">
                      {equipoSeleccionado.imagen ? (
                        <a
                          href={imagenEquipoSrc(equipoSeleccionado, "full")}
                          target="_blank"
                          rel="noreferrer"
                          title="Ver imagen completa"
                        >
                          <img
                            src={imagenEquipoSrc(equipoSeleccionado, "thumb")}
                            alt={`Equipo ${equipoSeleccionado.placa}`}
                          />
                        </a>
                      ) : (
                        <span>Sin imagen</span>
                      )}
                    </div>
                    <div className="equipment-selected__summary">
                      <div className="equipment-selected__title">
                        <strong>
                          {equipoSeleccionado.placa} ·{" "}
                          {etiquetaEstado(equipoSeleccionado)}
                        </strong>
                      </div>
                      <p>{equipoSeleccionado.descripcion}</p>
                      <small>
                        {equipoSeleccionado.categoria?.nombre || "Sin categoría"}
                        {equipoSeleccionado.subcategoria?.nombre
                          ? ` · ${equipoSeleccionado.subcategoria.nombre}`
                          : ""}
                        {equipoSeleccionado.ubicacion?.nombre
                          ? ` · ${equipoSeleccionado.ubicacion.nombre}`
                          : ""}
                      </small>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <p className="equipment-muted">
                Selecciona un equipo disponible en la tabla de resultados.
              </p>
            )}
          </div>

          <label className="equipment-field">
            <span>Tipo</span>
            <select
              value={formulario.tipo}
              onChange={(evento) => actualizar("tipo", evento.target.value)}
            >
              <option value="Preventivo">Preventivo</option>
              <option value="Correctivo">Correctivo</option>
            </select>
          </label>

          <label className="equipment-field">
            <span>Técnico</span>
            <input type="text" value={getCurrentUserName()} readOnly />
            <small>Se registra automáticamente con tu sesión.</small>
          </label>

          <div className="equipment-field equipment-field--wide">
            <span>Descripción / falla reportada</span>
            <textarea
              rows={2}
              value={formulario.descripcion}
              onChange={(evento) => actualizar("descripcion", evento.target.value)}
            />
            <MaintenanceAttachments
              modo="local"
              adjuntos={formulario.adjuntos}
              onChange={(adjuntos) => actualizar("adjuntos", adjuntos)}
              disabled={guardando}
            />
          </div>

          <div className="equipment-field equipment-field--wide">
            <label className="equipment-check">
              <input
                type="checkbox"
                checked={formulario.requiereSeguimiento}
                onChange={(evento) =>
                  actualizar("requiereSeguimiento", evento.target.checked)
                }
              />
              <span>Requiere seguimiento después del mantenimiento</span>
            </label>

            {formulario.requiereSeguimiento && (
              <label className="equipment-followup-date">
                <span>Inicio del seguimiento</span>
                <input
                  type="date"
                  value={formulario.seguimientoInicio}
                  onChange={(evento) =>
                    actualizar("seguimientoInicio", evento.target.value)
                  }
                  required
                />
              </label>
            )}
          </div>

          <div className="equipment-field equipment-field--wide">
            <button
              type="submit"
              className="equipment-btn"
              disabled={
                guardando ||
                !equipoSeleccionado ||
                equipoSeleccionado.subEstado !== "Disponible"
              }
            >
              {guardando ? "Iniciando..." : "Iniciar mantenimiento"}
            </button>
          </div>
        </form>
      </div>

      <div className="equipment-panel">
        <div className="equipment-panel__head">
          <h3>Equipos en mantenimiento ({enMantenimiento.length})</h3>
          <button
            type="button"
            className="equipment-icon-btn"
            onClick={actualizarTodo}
            title="Actualizar"
          >
            <FiRefreshCw />
          </button>
        </div>

        <p>
          Cada equipo se gestiona en <strong>Activos</strong>: progreso,
          evidencias, bitácora, seguimiento y cierre.
        </p>

        {errorMantenimiento && (
          <p className="equipment-error">{errorMantenimiento}</p>
        )}

        <div className="equipment-table-wrap">
          <table className="equipment-table">
            <thead>
              <tr>
                <th>Placa</th>
                <th>Categoría</th>
                <th>Ubicación</th>
                <th>Estado</th>
                <th>Último movimiento</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {cargandoMantenimiento && enMantenimiento.length === 0 ? (
                <tr>
                  <td colSpan="6" className="equipment-empty">
                    Cargando…
                  </td>
                </tr>
              ) : enMantenimiento.length === 0 ? (
                <tr>
                  <td colSpan="6" className="equipment-empty">
                    No hay equipos en mantenimiento.
                  </td>
                </tr>
              ) : (
                enMantenimiento.map((equipo) => (
                  <tr key={equipo.id}>
                    <td>
                      <strong>{equipo.placa}</strong>
                    </td>
                    <td>{equipo.categoria?.nombre || "—"}</td>
                    <td>{equipo.ubicacion?.nombre || "—"}</td>
                    <td>
                      <span className={`equipment-status ${claseEstado(equipo)}`}>
                        {etiquetaEstado(equipo)}
                      </span>
                    </td>
                    <td>
                      {formatearFechaHora(
                        equipo.updatedAt || equipo.createdAt
                      )}
                    </td>
                    <td>
                      <Link
                        to={`/equipment/maintenance/activos?equipo=${equipo.id}`}
                        className="equipment-btn equipment-btn--sm"
                      >
                        Abrir en Activos
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <p className="equipment-hint">
        Revisa los seguimientos activos en{" "}
        <Link to="/equipment/maintenance/monitoring">Monitoring</Link> y los
        equipos en mantenimiento en{" "}
        <Link to="/equipment/maintenance/activos">Activos</Link>.
      </p>
    </div>
  );

  return (
    <div className="mainContainer">
      <BaseOperations2 titulo="Maintenance" content={contenido} />
    </div>
  );
}
