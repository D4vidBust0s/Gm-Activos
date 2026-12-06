import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "react-hot-toast";
import Swal from "sweetalert2";
import {
  FiChevronDown,
  FiChevronUp,
  FiEye,
  FiRefreshCw,
  FiSearch,
  FiTool,
} from "react-icons/fi";

import BaseOperations2 from "../../Components/Body-Section/Bases/BaseOperations2";
import {
  equipmentApi,
  imagenEquipoSrc,
  maintenanceAttachmentSrc,
} from "../../api/equipment";
import { useEquipment } from "../../hooks/useEquipment";
import {
  claseEstado,
  etiquetaEstado,
  formatearFechaHora,
  restriccionesTexto,
} from "../../utils/equipmentView";
import MaintenanceAttachments from "./MaintenanceAttachments";
import MaintenancePhotoViewer from "./MaintenancePhotoViewer";
import SeverityBadge from "../../Components/Operaciones/SeverityBadge";
import PausaMantenimientoModal from "../../Components/Operaciones/PausaMantenimientoModal";
import "./Equipment.css";

const ordenarMantenimientos = (lista = []) =>
  lista
    .slice()
    .sort(
      (a, b) =>
        new Date(b.finalizadoEn || b.iniciadoEn || 0) -
        new Date(a.finalizadoEn || a.iniciadoEn || 0)
    );

const mantenimientoAbierto = (lista = []) =>
  ordenarMantenimientos(lista).find((item) => item.estado === "En proceso") ||
  null;

export default function EquipmentMaintenanceActivos() {
  const [parametros, setParametros] = useSearchParams();
  const [busqueda, setBusqueda] = useState("");
  const [seleccionadoId, setSeleccionadoId] = useState("");
  const [detalle, setDetalle] = useState(null);
  const [cargandoDetalle, setCargandoDetalle] = useState(false);
  const [errorDetalle, setErrorDetalle] = useState(null);
  const [paso, setPaso] = useState("");
  const [pasoAvance, setPasoAvance] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [visorFotos, setVisorFotos] = useState(null);
  const [timelineAbiertos, setTimelineAbiertos] = useState({});
  const [pausaItem, setPausaItem] = useState(null);
  const detalleRef = useRef(null);

  const {
    equipos,
    cargando,
    error,
    recargar,
  } = useEquipment({ motivoInactivo: "Mantenimiento" });

  const filtrados = useMemo(() => {
    const texto = busqueda.trim().toLowerCase();
    if (!texto) return equipos;
    return equipos.filter(
      (equipo) =>
        String(equipo.placa ?? "").toLowerCase().includes(texto) ||
        String(equipo.descripcion ?? "").toLowerCase().includes(texto)
    );
  }, [equipos, busqueda]);

  const abierto = useMemo(
    () => mantenimientoAbierto(detalle?.mantenimientos),
    [detalle]
  );

  const pasosAbierto = abierto?.pasos ?? [];
  const bitacoraSinAvance =
    pasosAbierto.length > 0 &&
    pasosAbierto.every((item) => item.avance == null);

  const timelineExpandido = (mantenimiento) =>
    timelineAbiertos[mantenimiento.id] ??
    mantenimiento.estado === "En proceso";

  const alternarTimeline = (mantenimiento) => {
    setTimelineAbiertos((prev) => {
      const actual =
        prev[mantenimiento.id] ??
        (mantenimiento.estado === "En proceso");
      return { ...prev, [mantenimiento.id]: !actual };
    });
  };

  const ultimo = useMemo(
    () => ordenarMantenimientos(detalle?.mantenimientos)[0] ?? null,
    [detalle]
  );

  const avanceNumero = Number(pasoAvance);
  const avanceValido =
    pasoAvance !== "" &&
    Number.isFinite(avanceNumero) &&
    avanceNumero >= 0 &&
    avanceNumero <= 100;
  const progresoActual = Number(abierto?.progreso) || 0;

  useEffect(() => {
    if (!abierto) {
      setPasoAvance("");
      return;
    }

    setPasoAvance(
      String(Math.min(100, (Number(abierto.progreso) || 0) + 10))
    );
  }, [abierto]);

  const cargarDetalle = useCallback(async () => {
    if (!seleccionadoId) {
      setDetalle(null);
      setErrorDetalle(null);
      return;
    }

    setCargandoDetalle(true);
    setErrorDetalle(null);
    try {
      const data = await equipmentApi.getById(seleccionadoId);
      if (data?.motivoInactivo !== "Mantenimiento") {
        setDetalle(null);
        setSeleccionadoId("");
        setParametros({}, { replace: true });
        toast.error("Ese equipo ya no está en mantenimiento");
        return;
      }
      setDetalle(data);
    } catch (err) {
      setDetalle(null);
      setErrorDetalle(err?.message || "No se pudo cargar el equipo");
    } finally {
      setCargandoDetalle(false);
    }
  }, [seleccionadoId, setParametros]);

  const justificarPausa = async ({ nota }) => {
    if (!detalle?.id || !pausaItem?.id) {
      throw new Error("No se pudo identificar el mantenimiento");
    }

    await equipmentApi.pauseMaintenance(detalle.id, pausaItem.id, { nota });
    await cargarDetalle();
  };

  useEffect(() => {
    const id = parametros.get("equipo") ?? "";
    setSeleccionadoId(id);
  }, [parametros]);
  useEffect(() => {
    cargarDetalle();
  }, [cargarDetalle]);

  useEffect(() => {
    if (seleccionadoId) {
      detalleRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    }
  }, [seleccionadoId]);

  useEffect(() => {
    setTimelineAbiertos({});
  }, [detalle?.id]);

  const abrir = (equipo) => {
    if (seleccionadoId === equipo.id) {
      setSeleccionadoId("");
      setDetalle(null);
      setErrorDetalle(null);
      setParametros({}, { replace: true });
      return;
    }

    setDetalle(null);
    setErrorDetalle(null);
    setSeleccionadoId(equipo.id);
    setParametros({ equipo: equipo.id }, { replace: true });
  };

  const refrescar = async () => {
    await recargar();
    await cargarDetalle();
  };

  const agregarPaso = async (evento) => {
    evento.preventDefault();
    if (!abierto || !paso.trim() || !avanceValido) return;

    setGuardando(true);
    try {
      await equipmentApi.addMaintenanceStep(
        detalle.id,
        abierto.id,
        paso.trim(),
        Math.round(avanceNumero)
      );
      setPaso("");
      toast.success(
        `Paso registrado · Progreso ${Math.round(avanceNumero)}%`
      );
      await refrescar();
    } catch (err) {
      toast.error(err?.message || "No se pudo registrar el paso");
    } finally {
      setGuardando(false);
    }
  };

  const editarPaso = async (item) => {
    if (!abierto) return;

    const resultado = await Swal.fire({
      title: "Editar paso",
      html: `
        <label class="maintenance-swal-field">
          <span>Descripción del paso</span>
          <textarea id="swal-paso-texto" rows="3"></textarea>
        </label>
        <label class="maintenance-swal-field">
          <span>Avance acumulado (%)</span>
          <input id="swal-paso-avance" type="number" min="0" max="100" step="1" />
        </label>
      `,
      didOpen: () => {
        const textoInput = document.getElementById("swal-paso-texto");
        const avanceInput = document.getElementById("swal-paso-avance");
        if (textoInput) textoInput.value = item.texto;
        if (avanceInput) {
          avanceInput.value = item.avance ?? abierto.progreso ?? 0;
        }
      },
      preConfirm: () => {
        const textoInput = document.getElementById("swal-paso-texto");
        const avanceInput = document.getElementById("swal-paso-avance");
        const textoPaso = String(textoInput?.value ?? "").trim();
        const avance = Number(avanceInput?.value);

        if (!textoPaso) {
          Swal.showValidationMessage("Escribe el paso");
          return false;
        }
        if (!Number.isFinite(avance) || avance < 0 || avance > 100) {
          Swal.showValidationMessage("El avance debe estar entre 0 y 100");
          return false;
        }

        return { texto: textoPaso, avance: Math.round(avance) };
      },
      showCancelButton: true,
      confirmButtonText: "Guardar",
      cancelButtonText: "Cancelar",
      confirmButtonColor: "#890000",
    });

    if (!resultado.isConfirmed) return;

    setGuardando(true);
    try {
      await equipmentApi.updateMaintenanceStep(
        detalle.id,
        abierto.id,
        item.id,
        resultado.value.texto,
        resultado.value.avance
      );
      toast.success("Paso actualizado");
      await refrescar();
    } catch (err) {
      toast.error(err?.message || "No se pudo editar el paso");
    } finally {
      setGuardando(false);
    }
  };

  const eliminarPaso = async (item) => {
    if (!abierto) return;

    const confirmacion = await Swal.fire({
      title: "Eliminar paso",
      text: "También se eliminarán las imágenes del paso.",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Eliminar",
      cancelButtonText: "Cancelar",
      confirmButtonColor: "#890000",
    });

    if (!confirmacion.isConfirmed) return;

    setGuardando(true);
    try {
      await equipmentApi.deleteMaintenanceStep(
        detalle.id,
        abierto.id,
        item.id
      );
      toast.success("Paso eliminado");
      await refrescar();
    } catch (err) {
      toast.error(err?.message || "No se pudo eliminar el paso");
    } finally {
      setGuardando(false);
    }
  };

  const finalizar = async (mantenimiento) => {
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
      confirmButtonText: "Continuar",
      cancelButtonText: "Cancelar",
      confirmButtonColor: "#890000",
    });

    if (!resultado.isConfirmed) return;

    const descripcion = await Swal.fire({
      title: "Descripción final",
      input: "textarea",
      inputValue: mantenimiento.descripcion ?? "",
      inputLabel: "Resumen de lo realizado",
      showCancelButton: true,
      confirmButtonText: "Finalizar",
      cancelButtonText: "Cancelar",
      confirmButtonColor: "#890000",
    });

    if (!descripcion.isConfirmed) return;

    setGuardando(true);
    try {
      await equipmentApi.finishMaintenance(detalle.id, mantenimiento.id, {
        resultado: resultado.value,
        descripcion: String(descripcion.value ?? "").trim(),
      });
      toast.success("Mantenimiento finalizado; historial guardado");
      setSeleccionadoId("");
      setParametros({}, { replace: true });
      await recargar();
    } catch (err) {
      toast.error(err?.message || "No se pudo finalizar el mantenimiento");
    } finally {
      setGuardando(false);
    }
  };

  const sacar = async (mantenimiento) => {
    const confirmacion = await Swal.fire({
      title: "Sacar de mantenimiento",
      html:
        "Se cerrará el mantenimiento como <strong>Disponible</strong> y el equipo quedará activo. " +
        "El historial se conserva.",
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Sacar y activar",
      cancelButtonText: "Cancelar",
      confirmButtonColor: "#890000",
    });

    if (!confirmacion.isConfirmed) return;

    setGuardando(true);
    try {
      await equipmentApi.finishMaintenance(detalle.id, mantenimiento.id, {
        resultado: "Disponible",
        descripcion: mantenimiento.descripcion,
      });
      toast.success("Equipo fuera de mantenimiento; historial guardado");
      setSeleccionadoId("");
      setParametros({}, { replace: true });
      await recargar();
    } catch (err) {
      toast.error(err?.message || "No se pudo sacar de mantenimiento");
    } finally {
      setGuardando(false);
    }
  };

  const cerrarSeguimiento = async (mantenimiento) => {
    const resultado = await Swal.fire({
      title: "Cerrar seguimiento",
      input: "textarea",
      inputLabel: "Nota de cierre",
      showCancelButton: true,
      confirmButtonText: "Cerrar seguimiento",
      cancelButtonText: "Cancelar",
      confirmButtonColor: "#890000",
      inputValidator: (valor) =>
        String(valor ?? "").trim() ? undefined : "Escribe una nota de cierre",
    });

    if (!resultado.isConfirmed) return;

    setGuardando(true);
    try {
      await equipmentApi.closeMaintenanceFollowup(
        detalle.id,
        mantenimiento.id,
        String(resultado.value).trim()
      );
      toast.success("Seguimiento cerrado");
      await refrescar();
    } catch (err) {
      toast.error(err?.message || "No se pudo cerrar el seguimiento");
    } finally {
      setGuardando(false);
    }
  };

  const restricciones = restriccionesTexto(detalle);

  const fotosDelPaso = (mantenimientoId, item) =>
    (item.adjuntos ?? []).map((adjunto) => ({
      id: adjunto.id,
      nombre: adjunto.nombre,
      src: maintenanceAttachmentSrc(detalle.id, mantenimientoId, adjunto.id),
    }));

  const verFotosPaso = (mantenimiento, item, numeroPaso, indice = 0) => {
    const fotos = fotosDelPaso(mantenimiento.id, item);
    if (fotos.length === 0) return;
    setVisorFotos({
      fotos,
      indice,
      pasoNumero: numeroPaso,
      pasoTexto: item.texto,
    });
  };

  const contenido = (
    <div className="equipment-page equipment-page--maintenance">
      <div className="equipment-panel">
        <div className="equipment-panel__head">
          <h3>
            <FiTool /> Equipos en mantenimiento
          </h3>
          <button
            type="button"
            className="equipment-icon-btn"
            onClick={refrescar}
            title="Actualizar"
          >
            <FiRefreshCw />
          </button>
        </div>

        <p>
          Abre un equipo para ver su estado, progreso, evidencias, bitácora y
          línea de tiempo. Desde aquí se finaliza o se saca de mantenimiento.
        </p>

        <div className="equipment-toolbar">
          <label className="equipment-search-wrap">
            <FiSearch aria-hidden="true" />
            <input
              type="search"
              className="equipment-search"
              placeholder="Buscar por placa o descripción…"
              value={busqueda}
              onChange={(evento) => setBusqueda(evento.target.value)}
            />
          </label>
          <div className="equipment-toolbar__spacer" />
          <Link
            to="/equipment/maintenance"
            className="equipment-btn equipment-btn--ghost equipment-btn--sm"
          >
            Iniciar mantenimiento
          </Link>
          <Link
            to="/equipment/maintenance/monitoring"
            className="equipment-btn equipment-btn--ghost equipment-btn--sm"
          >
            Monitoring
          </Link>
        </div>

        {error && <p className="equipment-error">{error}</p>}

        <div className="equipment-table-wrap equipment-maintenance-results">
          <table className="equipment-table">
            <thead>
              <tr>
                <th>Placa</th>
                <th>Categoría / Subcategoría</th>
                <th>Ubicación</th>
                <th>Descripción</th>
                <th>Estado</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {cargando && filtrados.length === 0 ? (
                <tr>
                  <td colSpan="6" className="equipment-empty">
                    Cargando equipos…
                  </td>
                </tr>
              ) : filtrados.length === 0 ? (
                <tr>
                  <td colSpan="6" className="equipment-empty">
                    No hay equipos en mantenimiento.
                  </td>
                </tr>
              ) : (
                filtrados.map((equipo) => {
                  const progreso = equipo.progresoMantenimiento;
                  const tieneProgreso =
                    progreso !== null &&
                    progreso !== undefined &&
                    Number.isFinite(Number(progreso));
                  const expandido = equipo.id === seleccionadoId;

                  return (
                    <Fragment key={equipo.id}>
                      <tr
                        className={
                          expandido ? "equipment-row--selected" : ""
                        }
                        onClick={() => abrir(equipo)}
                        style={{ cursor: "pointer" }}
                        title={expandido ? "Ocultar detalle" : "Ver detalle"}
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
                            className="equipment-btn equipment-btn--sm"
                            onClick={(evento) => {
                              evento.stopPropagation();
                              abrir(equipo);
                            }}
                          >
                            {expandido ? "Ocultar detalle" : "Ver detalle"}
                          </button>
                        </td>
                      </tr>

                      {tieneProgreso && (
                        <tr
                          className={`equipment-progress-row${
                            expandido
                              ? " equipment-progress-row--selected"
                              : ""
                          }`}
                          onClick={() => abrir(equipo)}
                          style={{ cursor: "pointer" }}
                          title={
                            expandido ? "Ocultar detalle" : "Ver detalle"
                          }
                        >
                          <td colSpan="6">
                            <div className="maintenance-progress maintenance-progress--list">
                              <div className="maintenance-progress__bar">
                                <span
                                  style={{
                                    width: `${Math.min(
                                      100,
                                      Math.max(0, Number(progreso))
                                    )}%`,
                                  }}
                                />
                              </div>
                              <p className="maintenance-progress__hint">
                                <strong>{Number(progreso)}%</strong> · Progreso
                                del mantenimiento
                              </p>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

      {seleccionadoId && (
        <div className="maintenance-inline-detail" ref={detalleRef}>
          {cargandoDetalle && !detalle ? (
            <p className="equipment-empty">Cargando detalle del equipo…</p>
          ) : errorDetalle ? (
            <p className="equipment-error">{errorDetalle}</p>
          ) : detalle ? (
            <>
              <div className="maintenance-detail-head">
                {detalle.imagen ? (
                  <a
                    href={imagenEquipoSrc(detalle, "full")}
                    target="_blank"
                    rel="noreferrer"
                    className="maintenance-detail-media"
                  >
                    <img
                      src={imagenEquipoSrc(detalle, "thumb")}
                      alt={`Equipo ${detalle.placa}`}
                    />
                  </a>
                ) : (
                  <div className="maintenance-detail-media maintenance-detail-media--empty">
                    Sin imagen
                  </div>
                )}

                <div className="maintenance-detail-identity">
                  <strong>{detalle.placa}</strong>
                  <p>{detalle.descripcion}</p>
                  <small>
                    {detalle.categoria?.nombre || "Sin categoría"}
                    {detalle.subcategoria?.nombre
                      ? ` · ${detalle.subcategoria.nombre}`
                      : ""}
                    {detalle.ubicacion?.nombre
                      ? ` · ${detalle.ubicacion.nombre}`
                      : ""}
                  </small>
                </div>
              </div>

              <div className="maintenance-status-grid">
                <div>
                  <span>Estado del equipo</span>
                  <strong>
                    <span className={`equipment-status ${claseEstado(detalle)}`}>
                      {etiquetaEstado(detalle)}
                    </span>
                  </strong>
                </div>
                <div>
                  <span>Estado del mantenimiento</span>
                  <strong>
                    {abierto
                      ? abierto.estado
                      : ultimo
                      ? ultimo.estado
                      : "Sin registro"}
                  </strong>
                </div>
                <div>
                  <span>Estado del seguimiento</span>
                  <strong>
                    {abierto?.seguimiento?.estado ||
                      ultimo?.seguimiento?.estado ||
                      "Sin seguimiento"}
                  </strong>
                </div>
                <div>
                  <span>Progreso</span>
                  <strong>
                    {abierto
                      ? `${abierto.progreso ?? 0}%`
                      : ultimo
                      ? `${ultimo.progreso ?? 0}%`
                      : "—"}
                  </strong>
                </div>
              </div>

              {restricciones.length > 0 && (
                <div className="equipment-restriction-callout">
                  <span>⚠ Restricciones</span>
                  <ul>
                    {restricciones.map((texto) => (
                      <li key={texto}>{texto}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="maintenance-detail-actions">
                {abierto ? (
                  <>
                    <button
                      type="button"
                      className="equipment-btn"
                      onClick={() => finalizar(abierto)}
                      disabled={guardando}
                    >
                      Finalizar mantenimiento
                    </button>
                    <button
                      type="button"
                      className="equipment-btn equipment-btn--ghost"
                      onClick={() => sacar(abierto)}
                      disabled={guardando}
                    >
                      Sacar de mantenimiento
                    </button>
                    {abierto.seguimiento?.estado === "Pendiente" && (
                      <button
                        type="button"
                        className="equipment-btn equipment-btn--ghost"
                        onClick={() => cerrarSeguimiento(abierto)}
                        disabled={guardando}
                      >
                        Cerrar seguimiento
                      </button>
                    )}
                  </>
                ) : (
                  <p className="equipment-error">
                    No hay un mantenimiento en proceso. Revisa la línea de tiempo;
                    no se puede finalizar ni sacar hasta regularizar el registro.
                  </p>
                )}
              </div>

              <div className="maintenance-detail-sections">
                <div className="maintenance-steps">
                  <h4>Bitácora del mantenimiento en curso</h4>
                {abierto ? (
                  <>
                    <p className="maintenance-steps__context">
                      {abierto.tipo} · Iniciado{" "}
                      {formatearFechaHora(abierto.iniciadoEn)} ·{" "}
                      {abierto.iniciadoPor || "Sin registrar"} ·{" "}
                      {pasosAbierto.length}{" "}
                      {pasosAbierto.length === 1 ? "paso" : "pasos"}
                    </p>
                    <form className="maintenance-step-form" onSubmit={agregarPaso}>
                      <textarea
                        rows={2}
                        placeholder="Describe el paso realizado…"
                        value={paso}
                        onChange={(evento) => setPaso(evento.target.value)}
                      />
                      <label className="maintenance-step-form__avance">
                        <span>Avance al cerrar este paso (%)</span>
                        <input
                          type="number"
                          min="0"
                          max="100"
                          step="1"
                          value={pasoAvance}
                          onChange={(evento) =>
                            setPasoAvance(evento.target.value)
                          }
                          aria-label="Avance acumulado en porcentaje"
                        />
                        <small className="maintenance-step-form__current">
                          Actual: {progresoActual}%
                        </small>
                      </label>
                      <button
                        type="submit"
                        className="equipment-btn equipment-btn--sm"
                        disabled={guardando || !paso.trim() || !avanceValido}
                      >
                        Agregar paso
                      </button>
                      <small className="maintenance-step-form__hint">
                        Se sugiere +10% sobre el avance actual. La barra se
                        calcula con el % del último paso; no se arrastra.
                      </small>
                    </form>
                    {bitacoraSinAvance && (
                      <p className="equipment-hint maintenance-steps__legacy">
                        Los pasos antiguos no tienen % registrado: por ahora
                        suman 10% cada uno. Edítalos para fijar su avance real.
                      </p>
                    )}
                    {(abierto.pasos ?? []).length === 0 ? (
                      <p className="equipment-empty">
                        Aún no hay pasos registrados.
                      </p>
                    ) : (
                      <ol className="maintenance-step-tree">
                        {abierto.pasos.map((item, indice) => (
                          <li
                            key={item.id}
                            className="maintenance-step-tree__item"
                          >
                            <span
                              className="maintenance-step-tree__number"
                              aria-label={`Paso ${indice + 1}`}
                            >
                              {indice + 1}
                            </span>
                            <div className="maintenance-step-tree__body">
                              <div className="maintenance-step-tree__body-head">
                                <p>{item.texto}</p>
                                <span
                                  className={`maintenance-step-avance${
                                    item.avance == null
                                      ? " maintenance-step-avance--empty"
                                      : ""
                                  }`}
                                  title="Avance acumulado reportado"
                                >
                                  {item.avance == null
                                    ? "Sin %"
                                    : `${item.avance}%`}
                                </span>
                                <div className="maintenance-step-tree__actions">
                                  <button
                                    type="button"
                                    className="equipment-link-btn"
                                    onClick={() => editarPaso(item)}
                                    disabled={guardando}
                                  >
                                    Editar
                                  </button>
                                  <button
                                    type="button"
                                    className="equipment-link-btn equipment-link-btn--danger"
                                    onClick={() => eliminarPaso(item)}
                                    disabled={guardando}
                                  >
                                    Eliminar
                                  </button>
                                </div>
                              </div>
                              <small>
                                {item.por || "Almacén"} ·{" "}
                                {formatearFechaHora(item.creadoEn)}
                              </small>
                              <MaintenanceAttachments
                                modo="remoto"
                                equipoId={detalle.id}
                                mantenimientoId={abierto.id}
                                pasoId={item.id}
                                adjuntos={item.adjuntos ?? []}
                                onReload={refrescar}
                                disabled={guardando}
                                soloImagenes
                                titulo="Imágenes del paso"
                              />
                            </div>
                          </li>
                        ))}
                      </ol>
                    )}
                  </>
                ) : (
                  <p className="equipment-empty">
                    No hay mantenimiento en curso. Las bitácoras de los
                    mantenimientos finalizados están dentro de cada registro de
                    la línea de tiempo.
                  </p>
                )}
              </div>

              <div className="maintenance-timeline">
                <h4>Línea de tiempo de mantenimientos</h4>
                {(detalle.mantenimientos ?? []).length === 0 ? (
                  <p className="equipment-empty">
                    Sin mantenimientos registrados.
                  </p>
                ) : (
                  <ol className="maintenance-tree">
                    {ordenarMantenimientos(detalle.mantenimientos).map(
                      (mantenimiento) => {
                        const expandido = timelineExpandido(mantenimiento);
                        const contenidoId = `mantenimiento-timeline-${mantenimiento.id}`;
                        const totalPasos = (mantenimiento.pasos ?? []).length;

                        return (
                          <li
                            key={mantenimiento.id}
                            className="maintenance-tree__item"
                          >
                            <button
                              type="button"
                              className="maintenance-tree__node"
                              onClick={() => alternarTimeline(mantenimiento)}
                              aria-expanded={expandido}
                              aria-controls={contenidoId}
                              title={
                                expandido
                                  ? "Ocultar mantenimiento"
                                  : "Mostrar mantenimiento"
                              }
                            >
                              <span
                                className="maintenance-tree__node-dot"
                                aria-hidden="true"
                              />
                            </button>
                            <article className="maintenance-tree__content">
                              <div
                                className="maintenance-timeline__head"
                                onClick={() => alternarTimeline(mantenimiento)}
                                style={{ cursor: "pointer" }}
                                title={
                                  expandido
                                    ? "Ocultar mantenimiento"
                                    : "Mostrar mantenimiento"
                                }
                              >
                                <div className="maintenance-timeline__head-main">
                                  <strong>{mantenimiento.tipo}</strong>
                                  <small className="maintenance-timeline__meta">
                                    Iniciado{" "}
                                    {formatearFechaHora(
                                      mantenimiento.iniciadoEn
                                    )}{" "}
                                    · {totalPasos}{" "}
                                    {totalPasos === 1 ? "paso" : "pasos"}
                                  </small>
                                </div>
                                <div className="maintenance-timeline__head-right">
                                  <span
                                    className={`equipment-status ${
                                      mantenimiento.estado === "En proceso"
                                        ? "equipment-status--mantenimiento"
                                        : "equipment-status--disponible"
                                    }`}
                                  >
                                    {mantenimiento.estado}
                                  </span>
                                  <span
                                    className="maintenance-timeline__chevron"
                                    aria-hidden="true"
                                  >
                                    {expandido ? (
                                      <FiChevronUp />
                                    ) : (
                                      <FiChevronDown />
                                    )}
                                  </span>
                                </div>
                              </div>
                              <div
                                id={contenidoId}
                                className="maintenance-timeline__body"
                                hidden={!expandido}
                              >
                                <p>
                                  {mantenimiento.descripcion ||
                                    "Sin descripción"}
                                </p>
                            {mantenimiento.estado === "En proceso" &&
                              mantenimiento.operacionMantenimiento && (
                                <div className="maintenance-operacion">
                                  <SeverityBadge
                                    item={{
                                      severidad:
                                        mantenimiento.operacionMantenimiento
                                          .severidad,
                                      venceEn:
                                        mantenimiento.operacionMantenimiento
                                          .venceEn,
                                      horasVencidas:
                                        mantenimiento.operacionMantenimiento
                                          .horasVencidas,
                                      estancado:
                                        mantenimiento.operacionMantenimiento
                                          .estancado,
                                    }}
                                    mostrarVencimiento
                                  />
                                  <small>
                                    Responsable:{" "}
                                    {mantenimiento.responsable?.nombre ||
                                      mantenimiento.iniciadoPor ||
                                      "Sin asignar"}
                                  </small>
                                  <button
                                    type="button"
                                    className="equipment-btn equipment-btn--ghost equipment-btn--sm"
                                    onClick={() => setPausaItem(mantenimiento)}
                                  >
                                    Justificar pausa
                                  </button>
                                </div>
                              )}
                            <small>
                              Iniciado por:{" "}
                              {mantenimiento.iniciadoPor || "Sin registrar"} ·{" "}
                              {formatearFechaHora(mantenimiento.iniciadoEn)}
                            </small>
                            {mantenimiento.finalizadoPor && (
                              <small>
                                Finalizado por: {mantenimiento.finalizadoPor} ·{" "}
                                {formatearFechaHora(mantenimiento.finalizadoEn)}
                              </small>
                            )}
                            {mantenimiento.resultado && (
                              <small>
                                Resultado: {mantenimiento.resultado}
                              </small>
                            )}

                            {totalPasos === 0 && (
                              <p className="maintenance-timeline__empty-steps">
                                Sin pasos registrados en este mantenimiento.
                              </p>
                            )}

                            {totalPasos > 0 && (
                              <div className="maintenance-tree__branch">
                                <span className="maintenance-tree__branch-label">
                                  Bitácora de este mantenimiento ({totalPasos}{" "}
                                  {totalPasos === 1 ? "paso" : "pasos"})
                                </span>
                                <ol className="maintenance-step-tree">
                                  {mantenimiento.pasos.map((item, indice) => (
                                    <li
                                      key={item.id}
                                      className="maintenance-step-tree__item"
                                    >
                                      <span
                                        className="maintenance-step-tree__number"
                                        aria-label={`Paso ${indice + 1}`}
                                      >
                                        {indice + 1}
                                      </span>
                                      <div className="maintenance-step-tree__body">
                                        <div className="maintenance-step-tree__body-head">
                                          <p>{item.texto}</p>
                                          <span
                                            className={`maintenance-step-avance${
                                              item.avance == null
                                                ? " maintenance-step-avance--empty"
                                                : ""
                                            }`}
                                            title="Avance acumulado reportado"
                                          >
                                            {item.avance == null
                                              ? "Sin %"
                                              : `${item.avance}%`}
                                          </span>
                                          <div className="maintenance-step-tree__actions">
                                            {(item.adjuntos ?? []).length > 0 ? (
                                              <button
                                                type="button"
                                                className="equipment-link-btn maintenance-step-photo-link"
                                                onClick={() =>
                                                  verFotosPaso(
                                                    mantenimiento,
                                                    item,
                                                    indice + 1
                                                  )
                                                }
                                                title="Ver la foto de este paso"
                                              >
                                                <FiEye aria-hidden="true" /> Ver
                                                foto
                                                {(item.adjuntos ?? []).length > 1
                                                  ? `s (${
                                                      (item.adjuntos ?? []).length
                                                    })`
                                                  : ""}
                                              </button>
                                            ) : (
                                              <span
                                                className="maintenance-step-no-photo"
                                                title="Este paso no tiene fotos registradas"
                                              >
                                                Sin foto
                                              </span>
                                            )}
                                          </div>
                                        </div>
                                        <small>
                                          {item.por || "Almacén"} ·{" "}
                                          {formatearFechaHora(item.creadoEn)}
                                        </small>
                                        {(item.adjuntos ?? []).length > 0 && (
                                          <div className="maintenance-step-images">
                                            {item.adjuntos.map(
                                              (adjunto, indiceFoto) => (
                                                <button
                                                  type="button"
                                                  key={adjunto.id}
                                                  className="maintenance-step-images__button"
                                                  onClick={() =>
                                                    verFotosPaso(
                                                      mantenimiento,
                                                      item,
                                                      indice + 1,
                                                      indiceFoto
                                                    )
                                                  }
                                                  title={`Ver foto: ${adjunto.nombre}`}
                                                  aria-label={`Ver foto ${
                                                    indiceFoto + 1
                                                  } del paso ${indice + 1}`}
                                                >
                                                  <img
                                                    src={maintenanceAttachmentSrc(
                                                      detalle.id,
                                                      mantenimiento.id,
                                                      adjunto.id
                                                    )}
                                                    alt={adjunto.nombre}
                                                  />
                                                  <span>
                                                    <FiEye aria-hidden="true" />{" "}
                                                    Ver foto
                                                  </span>
                                                </button>
                                              )
                                            )}
                                          </div>
                                        )}
                                      </div>
                                    </li>
                                  ))}
                                </ol>
                              </div>
                            )}

                            {mantenimiento.seguimiento && (
                              <div className="maintenance-tree__branch">
                                <span className="maintenance-tree__branch-label">
                                  Seguimiento
                                </span>
                                <div className="maintenance-followup">
                                  <div className="maintenance-followup__head">
                                    <strong>
                                      Seguimiento ·{" "}
                                      {mantenimiento.seguimiento.estado}
                                    </strong>
                                    {mantenimiento.seguimiento.estado ===
                                      "Pendiente" && (
                                      <button
                                        type="button"
                                        className="equipment-link-btn"
                                        onClick={() =>
                                          cerrarSeguimiento(mantenimiento)
                                        }
                                        disabled={guardando}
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
                                  {(mantenimiento.seguimiento.anotaciones ?? [])
                                    .length > 0 && (
                                    <ul className="maintenance-notes">
                                      {mantenimiento.seguimiento.anotaciones.map(
                                        (nota, indice) => (
                                          <li key={nota.id}>
                                            <span className="maintenance-note-number">
                                              {indice + 1}
                                            </span>
                                            <div>
                                              <p>{nota.texto}</p>
                                              <small>
                                                {nota.por || "Almacén"} ·{" "}
                                                {formatearFechaHora(
                                                  nota.creadoEn
                                                )}
                                              </small>
                                            </div>
                                          </li>
                                        )
                                      )}
                                    </ul>
                                  )}
                                </div>
                              </div>
                            )}

                            <div className="maintenance-tree__branch maintenance-tree__branch--evidence">
                              <span className="maintenance-tree__branch-label">
                                Evidencias y adjuntos
                              </span>
                              <MaintenanceAttachments
                                modo="remoto"
                                equipoId={detalle.id}
                                mantenimientoId={mantenimiento.id}
                                adjuntos={mantenimiento.adjuntos ?? []}
                                onReload={refrescar}
                                disabled={guardando}
                              />
                            </div>

                            <div className="maintenance-progress maintenance-progress--record">
                              <div className="maintenance-progress__bar">
                                <span
                                  style={{
                                    width: `${Math.min(
                                      100,
                                      Math.max(
                                        0,
                                        Number(mantenimiento.progreso) || 0
                                      )
                                    )}%`,
                                  }}
                                />
                              </div>
                              <p className="maintenance-progress__hint">
                                <strong>
                                  {mantenimiento.progreso ?? 0}%
                                </strong>{" "}
                                ·{" "}
                                {mantenimiento.estado === "Finalizado"
                                  ? "Progreso final del mantenimiento"
                                  : "Progreso del mantenimiento"}
                              </p>
                            </div>
                              </div>
                            </article>
                          </li>
                        );
                      }
                    )}
                  </ol>
                )}
              </div>
              </div>
            </>
          ) : null}
        </div>
      )}
      </div>

      <p className="equipment-hint">
        Vuelve a <Link to="/equipment/maintenance">Maintenance</Link> para
        iniciar otro mantenimiento o revisa{" "}
        <Link to="/equipment/maintenance/monitoring">Monitoring</Link>.
      </p>

      {visorFotos && (
        <MaintenancePhotoViewer
          fotos={visorFotos.fotos}
          indiceInicial={visorFotos.indice}
          pasoNumero={visorFotos.pasoNumero}
          pasoTexto={visorFotos.pasoTexto}
          onClose={() => setVisorFotos(null)}
        />
      )}

      {pausaItem && (
        <PausaMantenimientoModal
          item={{
            ...pausaItem,
            titulo: `${detalle?.placa || "Equipo"} · ${
              pausaItem.descripcion || "mantenimiento"
            }`,
          }}
          onClose={() => setPausaItem(null)}
          onDone={justificarPausa}
        />
      )}
    </div>
  );

  return (
    <div className="mainContainer">
      <BaseOperations2 titulo="Activos" content={contenido} />
    </div>
  );
}
