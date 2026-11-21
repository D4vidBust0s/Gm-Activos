import { useCallback, useEffect, useState } from "react";
import PropTypes from "prop-types";
import { toast } from "react-hot-toast";
import Swal from "sweetalert2";
import { FiEdit3, FiRefreshCw, FiX } from "react-icons/fi";

import { equipmentApi, imagenEquipoSrc } from "../../api/equipment";
import {
  claseEstado,
  etiquetaEstado,
  formatearFechaHora,
  restriccionesTexto,
} from "../../utils/equipmentView";
import EquipmentForm from "./EquipmentForm";
import EquipmentHistory from "./EquipmentHistory";
import MaintenanceAttachments from "./MaintenanceAttachments";
import "./Equipment.css";

const TABS = [
  { id: "datos", label: "Datos" },
  { id: "estado", label: "Estado" },
  { id: "hoja", label: "Hoja de vida" },
  { id: "observaciones", label: "Observaciones" },
  { id: "restricciones", label: "Restricciones" },
  { id: "mantenimientos", label: "Mantenimientos" },
  { id: "reservas", label: "Reservas" },
];

export default function EquipmentDetailModal({
  equipoId,
  onClose,
  onChanged,
  categorias = [],
  subcategorias = [],
  ubicaciones = [],
  onCatalogsRefresh,
}) {
  const [equipo, setEquipo] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [tab, setTab] = useState("datos");
  const [editando, setEditando] = useState(false);
  const [estadoNuevo, setEstadoNuevo] = useState("Activo");
  const [motivoNuevo, setMotivoNuevo] = useState("Protegido");
  const [notaEstado, setNotaEstado] = useState("");
  const [nuevaObservacion, setNuevaObservacion] = useState("");
  const [nuevaRestriccion, setNuevaRestriccion] = useState("");
  const [guardando, setGuardando] = useState(false);

  const recargar = useCallback(async () => {
    if (!equipoId) return;
    setCargando(true);
    setError(null);
    try {
      const data = await equipmentApi.getById(equipoId);
      setEquipo(data);
      setEstadoNuevo(data?.estado === "Activo" ? "Activo" : "Inactivo");
      setMotivoNuevo(data?.motivoInactivo || "Protegido");
    } catch (err) {
      setError(err?.message || "No se pudo cargar el equipo");
    } finally {
      setCargando(false);
    }
  }, [equipoId]);

  useEffect(() => {
    recargar();
  }, [recargar]);

  const refrescar = async () => {
    await recargar();
    onChanged?.();
  };

  const aplicarEstado = async () => {
    setGuardando(true);
    try {
      await equipmentApi.changeState(equipo.id, {
        estado: estadoNuevo,
        motivoInactivo: estadoNuevo === "Inactivo" ? motivoNuevo : null,
        nota: notaEstado.trim(),
      });
      toast.success("Estado actualizado");
      setNotaEstado("");
      await refrescar();
    } catch (err) {
      toast.error(err?.message || "No se pudo cambiar el estado");
    } finally {
      setGuardando(false);
    }
  };

  const agregarObservacion = async (evento) => {
    evento.preventDefault();
    if (!nuevaObservacion.trim()) return;

    setGuardando(true);
    try {
      await equipmentApi.addObservation(equipo.id, {
        texto: nuevaObservacion.trim(),
      });
      setNuevaObservacion("");
      toast.success("Observación agregada");
      await refrescar();
    } catch (err) {
      toast.error(err?.message || "No se pudo agregar la observación");
    } finally {
      setGuardando(false);
    }
  };

  const editarObservacion = async (observacion) => {
    const resultado = await Swal.fire({
      title: "Editar observación",
      input: "textarea",
      inputValue: observacion.texto,
      showCancelButton: true,
      confirmButtonText: "Guardar",
      cancelButtonText: "Cancelar",
      confirmButtonColor: "#890000",
      inputValidator: (valor) =>
        !String(valor ?? "").trim() ? "Escribe la observación" : null,
    });

    if (!resultado.isConfirmed) return;

    try {
      await equipmentApi.updateObservation(equipo.id, observacion.id, {
        texto: String(resultado.value).trim(),
      });
      toast.success("Observación actualizada");
      await refrescar();
    } catch (err) {
      toast.error(err?.message || "No se pudo editar la observación");
    }
  };

  const eliminarObservacion = async (observacion) => {
    const resultado = await Swal.fire({
      icon: "warning",
      title: "¿Eliminar la observación?",
      text: observacion.texto,
      showCancelButton: true,
      confirmButtonText: "Sí, eliminar",
      cancelButtonText: "Cancelar",
      confirmButtonColor: "#EB464B",
    });

    if (!resultado.isConfirmed) return;

    try {
      await equipmentApi.deleteObservation(equipo.id, observacion.id);
      toast.success("Observación eliminada");
      await refrescar();
    } catch (err) {
      toast.error(err?.message || "No se pudo eliminar la observación");
    }
  };

  const agregarRestriccion = async (evento) => {
    evento.preventDefault();
    if (!nuevaRestriccion.trim()) return;

    setGuardando(true);
    try {
      await equipmentApi.addRestriction(equipo.id, {
        texto: nuevaRestriccion.trim(),
      });
      setNuevaRestriccion("");
      toast.success("Restricción agregada");
      await refrescar();
    } catch (err) {
      toast.error(err?.message || "No se pudo agregar la restricción");
    } finally {
      setGuardando(false);
    }
  };

  const eliminarRestriccion = async (restriccion) => {
    const resultado = await Swal.fire({
      icon: "warning",
      title: "¿Eliminar la restricción?",
      text: restriccion.texto,
      showCancelButton: true,
      confirmButtonText: "Sí, eliminar",
      cancelButtonText: "Cancelar",
      confirmButtonColor: "#EB464B",
    });

    if (!resultado.isConfirmed) return;

    try {
      await equipmentApi.deleteRestriction(equipo.id, restriccion.id);
      toast.success("Restricción eliminada");
      await refrescar();
    } catch (err) {
      toast.error(err?.message || "No se pudo eliminar la restricción");
    }
  };

  const finalizarMantenimiento = async (mantenimiento) => {
    const resultado = await Swal.fire({
      title: "Finalizar mantenimiento",
      input: "select",
      inputOptions: {
        Disponible: "Equipo disponible",
        Baja: "Dar de baja",
      },
      inputValue: "Disponible",
      inputLabel: "Resultado",
      showCancelButton: true,
      confirmButtonText: "Finalizar",
      cancelButtonText: "Cancelar",
      confirmButtonColor: "#890000",
    });

    if (!resultado.isConfirmed) return;

    try {
      await equipmentApi.finishMaintenance(equipo.id, mantenimiento.id, {
        resultado: resultado.value,
      });
      toast.success("Mantenimiento finalizado");
      await refrescar();
    } catch (err) {
      toast.error(err?.message || "No se pudo finalizar el mantenimiento");
    }
  };

  const cerrarSeguimiento = async (mantenimiento) => {
    const resultado = await Swal.fire({
      title: "Cerrar seguimiento",
      input: "textarea",
      inputLabel: "Nota de cierre",
      inputPlaceholder: "Qué se verificó y cómo quedó el equipo",
      showCancelButton: true,
      confirmButtonText: "Cerrar seguimiento",
      cancelButtonText: "Cancelar",
      confirmButtonColor: "#890000",
      inputValidator: (valor) =>
        String(valor ?? "").trim() ? undefined : "Escribe una nota de cierre",
    });

    if (!resultado.isConfirmed) return;

    try {
      await equipmentApi.closeMaintenanceFollowup(
        equipo.id,
        mantenimiento.id,
        String(resultado.value).trim()
      );
      toast.success("Seguimiento cerrado");
      await refrescar();
    } catch (err) {
      toast.error(err?.message || "No se pudo cerrar el seguimiento");
    }
  };

  return (
    <div className="equipment-modal-backdrop" onMouseDown={onClose}>
      <div
        className="equipment-modal"
        role="dialog"
        aria-modal="true"
        onMouseDown={(evento) => evento.stopPropagation()}
      >
        <header className="equipment-modal__head">
          <div className="equipment-modal__identity">
            {equipo?.imagen && (
              <a
                href={imagenEquipoSrc(equipo, "full")}
                target="_blank"
                rel="noreferrer"
                className="equipment-modal__thumb"
              >
                <img
                  src={imagenEquipoSrc(equipo, "thumb")}
                  alt={`Equipo ${equipo?.placa}`}
                />
              </a>
            )}

            <div>
              <h3>{equipo?.placa || "Equipo"}</h3>
              <p>
                {equipo?.descripcion ||
                  equipo?.subcategoria?.nombre ||
                  "Sin descripción"}
              </p>
              {equipo && (
                <span className={`equipment-status ${claseEstado(equipo)}`}>
                  {etiquetaEstado(equipo)}
                </span>
              )}
            </div>
          </div>

          <div className="equipment-modal__actions">
            <button
              type="button"
              className="equipment-icon-btn"
              onClick={refrescar}
              title="Actualizar"
            >
              <FiRefreshCw />
            </button>
            <button
              type="button"
              className="equipment-icon-btn"
              onClick={onClose}
              title="Cerrar"
            >
              <FiX />
            </button>
          </div>
        </header>

        <nav className="equipment-tabs" aria-label="Secciones del equipo">
          {TABS.map((item) => (
            <button
              type="button"
              key={item.id}
              className={`equipment-tab ${tab === item.id ? "equipment-tab--active" : ""}`}
              onClick={() => setTab(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="equipment-modal__body">
          {cargando && <p className="equipment-empty">Cargando equipo…</p>}
          {error && <p className="equipment-error">{error}</p>}

          {!cargando && !error && equipo && (
            <>
              {tab === "datos" &&
                (editando ? (
                  <EquipmentForm
                    equipo={equipo}
                    categorias={categorias}
                    subcategorias={subcategorias}
                    ubicaciones={ubicaciones}
                    onCatalogsRefresh={onCatalogsRefresh}
                    onCancel={() => setEditando(false)}
                    onSaved={async () => {
                      setEditando(false);
                      await refrescar();
                    }}
                  />
                ) : (
                  <div className="equipment-detail-grid">
                    <div>
                      <span className="equipment-detail-label">Categoría</span>
                      <strong>{equipo.categoria?.nombre || "Sin categoría"}</strong>
                    </div>
                    <div>
                      <span className="equipment-detail-label">Subcategoría</span>
                      <strong>{equipo.subcategoria?.nombre || "Sin subcategoría"}</strong>
                    </div>
                    <div>
                      <span className="equipment-detail-label">Ubicación</span>
                      <strong>{equipo.ubicacion?.nombre || "Sin ubicación"}</strong>
                    </div>
                    <div>
                      <span className="equipment-detail-label">Estado</span>
                      <strong>{etiquetaEstado(equipo)}</strong>
                    </div>
                    {equipo.imagen && (
                      <div>
                        <span className="equipment-detail-label">Imagen</span>
                        <strong>
                          Genérica de la{" "}
                          {equipo.imagen.origen === "subcategoria"
                            ? "subcategoría"
                            : "categoría"}
                        </strong>
                      </div>
                    )}
                    <div>
                      <span className="equipment-detail-label">Creado</span>
                      <strong>{formatearFechaHora(equipo.createdAt)}</strong>
                    </div>
                    <div className="equipment-detail-grid__wide">
                      <span className="equipment-detail-label">
                        Descripción técnica
                      </span>
                      <p>{equipo.descripcion || "—"}</p>
                    </div>

                    {equipo.restricciones?.length > 0 && (
                      <div className="equipment-detail-grid__wide equipment-restriction-callout">
                        <span>⚠ Restricciones</span>
                        <ul>
                          {restriccionesTexto(equipo).map((texto) => (
                            <li key={texto}>{texto}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <button
                      type="button"
                      className="equipment-btn"
                      onClick={() => setEditando(true)}
                    >
                      <FiEdit3 /> Editar datos
                    </button>
                  </div>
                ))}

              {tab === "estado" && (
                <div className="equipment-state-panel">
                  <div className="equipment-state-summary">
                    <span className={`equipment-status ${claseEstado(equipo)}`}>
                      {etiquetaEstado(equipo)}
                    </span>
                    <p>
                      Un equipo Asignado se libera automáticamente al rechazar o
                      reabrir el requerimiento. Un equipo de baja conserva su hoja
                      de vida.
                    </p>
                  </div>

                  {equipo.motivoInactivo === "Baja" ? (
                    <p className="equipment-error">
                      Este equipo está dado de baja y no se puede reactivar.
                    </p>
                  ) : equipo.motivoInactivo === "Mantenimiento" ? (
                    <p className="equipment-error">
                      Este equipo está en mantenimiento. Gestiónalo desde
                      Maintenance → Activos.
                    </p>
                  ) : (
                    <div className="equipment-form-grid">
                      <label className="equipment-field">
                        <span>Nuevo estado</span>
                        <select
                          value={estadoNuevo}
                          onChange={(evento) => setEstadoNuevo(evento.target.value)}
                        >
                          <option value="Activo">Activo</option>
                          <option value="Inactivo">Inactivo</option>
                        </select>
                      </label>

                      {estadoNuevo === "Inactivo" && (
                        <label className="equipment-field">
                          <span>Motivo</span>
                          <select
                            value={motivoNuevo}
                            onChange={(evento) => setMotivoNuevo(evento.target.value)}
                          >
                            <option value="Protegido">Protegido</option>
                            <option value="Baja">Baja</option>
                          </select>
                        </label>
                      )}

                      <label className="equipment-field equipment-field--wide">
                        <span>Nota del cambio (opcional)</span>
                        <textarea
                          rows={2}
                          value={notaEstado}
                          onChange={(evento) => setNotaEstado(evento.target.value)}
                        />
                      </label>

                      <button
                        type="button"
                        className="equipment-btn"
                        onClick={aplicarEstado}
                        disabled={guardando}
                      >
                        Aplicar cambio
                      </button>
                    </div>
                  )}
                </div>
              )}

              {tab === "hoja" && (
                <EquipmentHistory historial={equipo.hojaDeVida} />
              )}

              {tab === "observaciones" && (
                <div className="equipment-list-panel">
                  <form className="equipment-inline-form" onSubmit={agregarObservacion}>
                    <input
                      type="text"
                      value={nuevaObservacion}
                      onChange={(evento) => setNuevaObservacion(evento.target.value)}
                      placeholder="Nueva observación del almacén"
                    />
                    <button
                      type="submit"
                      className="equipment-btn"
                      disabled={guardando || !nuevaObservacion.trim()}
                    >
                      Agregar
                    </button>
                  </form>

                  {equipo.observaciones?.length === 0 && (
                    <p className="equipment-empty">Sin observaciones.</p>
                  )}

                  <ul className="equipment-note-list">
                    {equipo.observaciones?.map((observacion) => (
                      <li key={observacion.id}>
                        <p>{observacion.texto}</p>
                        <small>
                          {observacion.por || "Almacén"} ·{" "}
                          {formatearFechaHora(observacion.creadoEn)}
                        </small>
                        <div className="equipment-note-actions">
                          <button
                            type="button"
                            className="equipment-link-btn"
                            onClick={() => editarObservacion(observacion)}
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            className="equipment-link-btn equipment-link-btn--danger"
                            onClick={() => eliminarObservacion(observacion)}
                          >
                            Eliminar
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {tab === "restricciones" && (
                <div className="equipment-list-panel">
                  <div className="equipment-restriction-callout">
                    <span>⚠ Las restricciones se muestran al asignar este equipo.</span>
                  </div>

                  <form className="equipment-inline-form" onSubmit={agregarRestriccion}>
                    <input
                      type="text"
                      value={nuevaRestriccion}
                      onChange={(evento) => setNuevaRestriccion(evento.target.value)}
                      placeholder="Ej. Usar solo en estudio, no en exterior"
                    />
                    <button
                      type="submit"
                      className="equipment-btn"
                      disabled={guardando || !nuevaRestriccion.trim()}
                    >
                      Agregar
                    </button>
                  </form>

                  {equipo.restricciones?.length === 0 && (
                    <p className="equipment-empty">Sin restricciones.</p>
                  )}

                  <ul className="equipment-note-list equipment-note-list--warning">
                    {equipo.restricciones?.map((restriccion) => (
                      <li key={restriccion.id}>
                        <p>⚠ {restriccion.texto}</p>
                        <small>
                          {restriccion.por || "Almacén"} ·{" "}
                          {formatearFechaHora(restriccion.creadoEn)}
                        </small>
                        <div className="equipment-note-actions">
                          <button
                            type="button"
                            className="equipment-link-btn equipment-link-btn--danger"
                            onClick={() => eliminarRestriccion(restriccion)}
                          >
                            Eliminar
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {tab === "mantenimientos" && (
                <div className="equipment-list-panel">
                  {(equipo.mantenimientos ?? []).length === 0 ? (
                    <p className="equipment-empty">Sin mantenimientos registrados.</p>
                  ) : (
                    <ul className="equipment-note-list">
                      {equipo.mantenimientos.map((mantenimiento) => (
                        <li key={mantenimiento.id}>
                          <p>
                            <strong>{mantenimiento.tipo}</strong> ·{" "}
                            {mantenimiento.descripcion || "Sin descripción"}
                          </p>
                          <small>
                            Técnico: {mantenimiento.tecnico || "Sin asignar"} ·{" "}
                            {mantenimiento.estado} ·{" "}
                            {formatearFechaHora(
                              mantenimiento.finalizadoEn || mantenimiento.iniciadoEn
                            )}
                          </small>
                          <small>
                            Iniciado:{" "}
                            {formatearFechaHora(mantenimiento.iniciadoEn)}
                            {mantenimiento.finalizadoEn
                              ? ` · Finalizado: ${formatearFechaHora(
                                  mantenimiento.finalizadoEn
                                )}`
                              : ""}
                          </small>
                          {mantenimiento.resultado && (
                            <small>
                              Resultado: {mantenimiento.resultado}
                            </small>
                          )}

                          {mantenimiento.seguimiento && (
                            <div className="maintenance-followup">
                              <div className="maintenance-followup__head">
                                <strong>
                                  Seguimiento · {mantenimiento.seguimiento.estado}
                                </strong>
                                {mantenimiento.seguimiento.estado ===
                                  "Pendiente" && (
                                  <button
                                    type="button"
                                    className="equipment-link-btn"
                                    onClick={() => cerrarSeguimiento(mantenimiento)}
                                  >
                                    Cerrar seguimiento
                                  </button>
                                )}
                              </div>
                              <small>
                                Inicio:{" "}
                                {formatearFechaHora(
                                  mantenimiento.seguimiento.inicio
                                )}
                                {mantenimiento.seguimiento.fin
                                  ? ` · Cierre: ${formatearFechaHora(
                                      mantenimiento.seguimiento.fin
                                    )}`
                                  : ""}
                              </small>
                              {mantenimiento.seguimiento.nota && (
                                <small>
                                  Nota: {mantenimiento.seguimiento.nota}
                                </small>
                              )}
                            </div>
                          )}

                          <MaintenanceAttachments
                            modo="remoto"
                            equipoId={equipo.id}
                            mantenimientoId={mantenimiento.id}
                            adjuntos={mantenimiento.adjuntos ?? []}
                            onReload={refrescar}
                          />

                          {mantenimiento.estado === "En proceso" && (
                            <div className="equipment-note-actions">
                              <button
                                type="button"
                                className="equipment-link-btn"
                                onClick={() => finalizarMantenimiento(mantenimiento)}
                              >
                                Finalizar
                              </button>
                            </div>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {tab === "reservas" && (
                <div className="equipment-list-panel">
                  {equipo.custodia ? (
                    <div className="equipment-custody-panel">
                      <div className="equipment-custody-panel__head">
                        <strong>Activo / Asignado</strong>
                        <span className="equipment-status equipment-status--asignado">
                          {equipo.custodia.estado || "Asignada"}
                        </span>
                      </div>
                      <p>
                        Assignment <strong>{equipo.custodia.codigo}</strong> ·{" "}
                        {equipo.custodia.trabajadorNombre || "Trabajador"}
                      </p>
                      <small>
                        Desde {formatearFechaHora(equipo.custodia.desde)}. El
                        equipo no puede reservarse en otro requerimiento hasta
                        que se descargue.
                      </small>
                    </div>
                  ) : (
                    <p className="equipment-empty">
                      El equipo no tiene una Assignment activa.
                    </p>
                  )}

                  {(equipo.reservasActivas ?? []).length === 0 ? (
                    <p className="equipment-empty">Sin reservas activas.</p>
                  ) : (
                    <ul className="equipment-note-list">
                      {equipo.reservasActivas.map((reserva) => (
                        <li key={reserva.id}>
                          <p>
                            <strong>{reserva.origenCodigo || reserva.origenTipo}</strong>{" "}
                            · {reserva.origenNombre}
                          </p>
                          <small>
                            {formatearFechaHora(reserva.inicio)} →{" "}
                            {formatearFechaHora(reserva.fin)}
                          </small>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

EquipmentDetailModal.propTypes = {
  equipoId: PropTypes.string,
  onClose: PropTypes.func,
  onChanged: PropTypes.func,
  categorias: PropTypes.array,
  subcategorias: PropTypes.array,
  ubicaciones: PropTypes.array,
  onCatalogsRefresh: PropTypes.func,
};
