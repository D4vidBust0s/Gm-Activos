import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import PropTypes from "prop-types";
import Swal from "sweetalert2";
import { toast } from "react-hot-toast";
import { FiAlertTriangle, FiCheck, FiPlus, FiSearch, FiX } from "react-icons/fi";

import { assignmentsApi } from "../../api/assignments";
import { useEquipmentCatalogs } from "../../hooks/useEquipmentCatalogs";
import { pluralizar } from "../../utils/assignmentView";
import EquipmentThumb from "./EquipmentThumb";
import "./Assignments.css";
import "../Equipment/Equipment.css";

/**
 * Agrega equipos que no fueron solicitados en el Programmer/Requirement.
 * Si la Assignment ya fue aceptada, el backend la reabre y se debe confirmar
 * la entrega de nuevo (almacenista o cédula y PIN del trabajador).
 */
export default function AssignmentAddEquipmentModal({
  assignment,
  onClose,
  onDone,
}) {
  const [busqueda, setBusqueda] = useState("");
  const [categoriaId, setCategoriaId] = useState("");
  const [subcategoriaId, setSubcategoriaId] = useState("");
  const [ubicacionId, setUbicacionId] = useState("");
  const [disponibilidad, setDisponibilidad] = useState("");
  const [equipos, setEquipos] = useState([]);
  const [seleccionados, setSeleccionados] = useState([]);
  const [observaciones, setObservaciones] = useState("");
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState(null);
  const [revision, setRevision] = useState(0);
  const solicitudRef = useRef(0);

  const { categorias, subcategorias, ubicaciones } = useEquipmentCatalogs();

  const reabre = assignment?.estado === "Activa";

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

  const equiposVisibles = useMemo(() => {
    if (disponibilidad === "disponibles") {
      return equipos.filter((equipo) => equipo.asignable);
    }
    if (disponibilidad === "custodia") {
      return equipos.filter((equipo) => equipo.enCustodia);
    }
    if (disponibilidad === "reservados") {
      return equipos.filter((equipo) => Boolean(equipo.reservadoPara));
    }
    return equipos;
  }, [equipos, disponibilidad]);

  const hayFiltros = Boolean(
    busqueda.trim() ||
      categoriaId ||
      subcategoriaId ||
      ubicacionId ||
      disponibilidad
  );

  const limpiarFiltros = () => {
    setBusqueda("");
    setCategoriaId("");
    setSubcategoriaId("");
    setUbicacionId("");
    setDisponibilidad("");
  };

  const cargar = useCallback(async () => {
    if (!assignment?.id) return;
    const solicitud = solicitudRef.current + 1;
    solicitudRef.current = solicitud;

    try {
      const data = await assignmentsApi.getAddableEquipment(assignment.id, {
        q: busqueda.trim(),
        categoriaId,
        subcategoriaId,
        ubicacionId,
      });
      if (solicitudRef.current !== solicitud) return;

      const lista = Array.isArray(data?.equipos) ? data.equipos : [];
      setEquipos(lista);
      setSeleccionados((previos) =>
        previos.map(
          (seleccionado) =>
            lista.find((item) => item.equipoId === seleccionado.equipoId) ??
            seleccionado
        )
      );
      setError(null);
    } catch (err) {
      if (solicitudRef.current !== solicitud) return;
      setEquipos([]);
      setError(
        err?.message || "No se pudieron consultar los equipos disponibles"
      );
    } finally {
      if (solicitudRef.current === solicitud) setCargando(false);
    }
  }, [assignment?.id, busqueda, categoriaId, subcategoriaId, ubicacionId]);

  useEffect(() => {
    setCargando(true);
    const temporizador = setTimeout(cargar, 300);
    return () => clearTimeout(temporizador);
  }, [cargar, revision]);

  const alternar = (equipo) => {
    if (!equipo.asignable) return;
    setSeleccionados((previos) => {
      const existe = previos.some((item) => item.equipoId === equipo.equipoId);
      return existe
        ? previos.filter((item) => item.equipoId !== equipo.equipoId)
        : [...previos, equipo];
    });
  };

  const limpiar = () => setSeleccionados([]);

  const confirmar = async () => {
    setError(null);

    if (seleccionados.length === 0) {
      setError("Selecciona al menos un equipo para agregar.");
      return;
    }

    if (reabre) {
      const confirmacion = await Swal.fire({
        icon: "warning",
        title: "¿Reabrir la Assignment?",
        html: `Se agregarán <strong>${pluralizar(
          seleccionados.length,
          "equipo",
          "equipos"
        )}</strong> y la Assignment volverá a <strong>Pendiente</strong>. Deberás confirmar la entrega de nuevo con el almacenista o con la cédula y el PIN del trabajador.`,
        showCancelButton: true,
        confirmButtonText: "Sí, agregar y reabrir",
        cancelButtonText: "Cancelar",
        confirmButtonColor: "#890000",
      });

      if (!confirmacion.isConfirmed) return;
    }

    setGuardando(true);
    try {
      const respuesta = await assignmentsApi.addEquipment(assignment.id, {
        equipos: seleccionados.map((equipo) => equipo.equipoId),
        observaciones: observaciones.trim(),
      });

      if (respuesta?.reabierta) {
        toast.success(
          "Equipos agregados. La Assignment se reabrió: confirma la nueva entrega."
        );
      } else {
        toast.success("Equipos adicionales agregados a la Assignment.");
      }

      await onDone?.(respuesta);
    } catch (err) {
      setError(err?.message || "No se pudieron agregar los equipos");
      setRevision((valor) => valor + 1);
    } finally {
      setGuardando(false);
    }
  };

  if (!assignment) return null;

  const disponibles = equiposVisibles.filter(
    (equipo) => equipo.asignable
  ).length;

  return (
    <div className="assignment-modal-overlay" role="dialog" aria-modal="true">
      <div className="assignment-modal assignment-modal--add">
        <header className="assignment-modal__head">
          <div>
            <h3>Agregar equipos</h3>
            <p>
              {assignment.codigo} ·{" "}
              {assignment.trabajador?.nombre ||
                assignment.trabajadorNombre ||
                "Trabajador"}
            </p>
          </div>
          <button
            type="button"
            className="assignment-icon-btn"
            onClick={onClose}
            title="Cerrar"
            aria-label="Cerrar"
          >
            <FiX />
          </button>
        </header>

        <div className="assignment-modal__body">
          {reabre && (
            <p className="assignment-warning">
              <FiAlertTriangle /> Esta Assignment ya fue aceptada. Al agregar
              equipos volverá a <strong>Pendiente</strong> y el trabajador
              deberá confirmar la entrega otra vez con el almacenista o con su
              cédula y PIN.
            </p>
          )}

          <div className="assignment-add-toolbar">
            <label className="equipment-search-wrap">
              <FiSearch aria-hidden="true" />
              <input
                type="search"
                className="equipment-search"
                placeholder="Buscar por placa, categoría o descripción…"
                value={busqueda}
                onChange={(evento) => setBusqueda(evento.target.value)}
                aria-label="Buscar equipos disponibles"
                autoFocus
              />
            </label>
            <span className="assignment-add-count">
              {cargando
                ? "Buscando…"
                : `${pluralizar(
                    equiposVisibles.length,
                    "equipo",
                    "equipos"
                  )} · ${pluralizar(disponibles, "disponible", "disponibles")}`}
            </span>
          </div>

          <div className="assignment-add-filters">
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
              value={disponibilidad}
              onChange={(evento) => setDisponibilidad(evento.target.value)}
              aria-label="Filtrar por disponibilidad"
            >
              <option value="">Todo el inventario activo</option>
              <option value="disponibles">Solo disponibles</option>
              <option value="custodia">En custodia</option>
              <option value="reservados">Reservados</option>
            </select>

            {hayFiltros && (
              <button
                type="button"
                className="equipment-btn equipment-btn--ghost equipment-btn--sm"
                onClick={limpiarFiltros}
              >
                Limpiar filtros
              </button>
            )}
          </div>

          <div className="assignment-add-selection">
            <span>
              <strong>
                {pluralizar(seleccionados.length, "equipo", "equipos")}
              </strong>{" "}
              seleccionado{seleccionados.length === 1 ? "" : "s"}
            </span>
            <span className="assignment-add-selection__placas">
              {seleccionados
                .map((equipo) => equipo.placa)
                .filter(Boolean)
                .join(" · ") || "Sin equipos seleccionados"}
            </span>
            {seleccionados.length > 0 && (
              <button
                type="button"
                className="equipment-btn equipment-btn--ghost equipment-btn--sm"
                onClick={limpiar}
              >
                Limpiar
              </button>
            )}
          </div>

          {error && <p className="assignment-error">{error}</p>}

          <div className="assignment-equipment-picker">
            {cargando && equipos.length === 0 ? (
              <p className="assignment-muted">Cargando equipos…</p>
            ) : equiposVisibles.length === 0 ? (
              <p className="assignment-muted">
                No hay equipos que coincidan con los filtros.
              </p>
            ) : (
              equiposVisibles.map((equipo) => {
                const seleccionado = seleccionados.some(
                  (item) => item.equipoId === equipo.equipoId
                );

                return (
                  <label
                    key={equipo.equipoId}
                    className={`assignment-equipment-option${
                      seleccionado ? " assignment-equipment-option--selected" : ""
                    }${
                      equipo.asignable
                        ? ""
                        : " assignment-equipment-option--disabled"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={seleccionado}
                      disabled={!equipo.asignable}
                      onChange={() => alternar(equipo)}
                    />
                    <EquipmentThumb equipo={equipo} />
                    <span className="assignment-equipment-option__body">
                      <strong>{equipo.placa || "Equipo"}</strong>
                      <small>
                        {equipo.descripcion ||
                          [equipo.categoria, equipo.subcategoria]
                            .filter(Boolean)
                            .join(" · ")}
                      </small>
                      {equipo.ubicacion && (
                        <small className="assignment-muted">
                          📍 {equipo.ubicacion}
                        </small>
                      )}
                      {equipo.restricciones?.map((restriccion) => (
                        <small
                          key={restriccion}
                          className="assignment-equipment-restriction"
                        >
                          ⚠ {restriccion}
                        </small>
                      ))}
                      {!equipo.asignable && equipo.motivoNoAsignable && (
                        <small className="assignment-muted">
                          {equipo.motivoNoAsignable}
                        </small>
                      )}
                    </span>
                  </label>
                );
              })
            )}
          </div>

          <label className="assignment-field">
            Observaciones
            <textarea
              rows={2}
              value={observaciones}
              onChange={(evento) => setObservaciones(evento.target.value)}
              placeholder="Motivo por el que se agrega el equipo (opcional)"
            />
          </label>
        </div>

        <footer className="assignment-modal__actions">
          <button
            type="button"
            className="equipment-btn equipment-btn--ghost"
            onClick={onClose}
            disabled={guardando}
          >
            Cancelar
          </button>
          <button
            type="button"
            className="equipment-btn"
            onClick={confirmar}
            disabled={guardando || seleccionados.length === 0}
          >
            {reabre ? <FiPlus /> : <FiCheck />}{" "}
            {guardando
              ? "Agregando…"
              : reabre
                ? "Agregar y reabrir"
                : "Agregar equipos"}
          </button>
        </footer>
      </div>
    </div>
  );
}

AssignmentAddEquipmentModal.propTypes = {
  assignment: PropTypes.object,
  onClose: PropTypes.func,
  onDone: PropTypes.func,
};
