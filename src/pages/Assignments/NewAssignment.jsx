import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "react-hot-toast";
import {
  FiCheck,
  FiClock,
  FiRefreshCw,
  FiSearch,
  FiUser,
} from "react-icons/fi";

import BaseOperations2 from "../../Components/Body-Section/Bases/BaseOperations2";
import { assignmentsApi } from "../../api/assignments";
import {
  useEligibleOrigin,
  useEligibleOrigins,
} from "../../hooks/useEligibleOrigins";
import {
  formatearFechaAssignment,
  pluralizar,
} from "../../utils/assignmentView";
import AssignmentAcceptModal from "./AssignmentAcceptModal";
import BloqueoEntregaModal from "../../Components/Operaciones/BloqueoEntregaModal";
import EquipmentThumb from "./EquipmentThumb";
import "./Assignments.css";
import "../Equipment/Equipment.css";

const fechaLocal = (fecha = new Date()) => {
  const local = new Date(fecha.getTime() - fecha.getTimezoneOffset() * 60 * 1000);
  return local.toISOString().slice(0, 10);
};

const sumarDias = (dias) => {
  const fecha = new Date();
  fecha.setDate(fecha.getDate() + dias);
  return fechaLocal(fecha);
};

export default function NewAssignment() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [origenTipo, setOrigenTipo] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [desde, setDesde] = useState(fechaLocal());
  const [hasta, setHasta] = useState(sumarDias(30));
  const [seleccionado, setSeleccionado] = useState(null);
  const [trabajadorId, setTrabajadorId] = useState("");
  const [equiposSeleccionados, setEquiposSeleccionados] = useState([]);
  const [observaciones, setObservaciones] = useState("");
  const [creando, setCreando] = useState(false);
  const [creada, setCreada] = useState(null);
  const [mostrarAceptacion, setMostrarAceptacion] = useState(false);
  const [error, setError] = useState(null);
  const [bloqueo, setBloqueo] = useState(null);

  // El aviso de aprobación abre esta pantalla con el origen ya elegido.
  const origenTipoParam = searchParams.get("origenTipo");
  const origenIdParam = searchParams.get("origenId");
  const paramsAplicadosRef = useRef("");

  const { origenes, cargando, error: errorOrigenes, recargar } =
    useEligibleOrigins({
      desde,
      hasta,
      origenTipo,
      q: busqueda,
    });

  useEffect(() => {
    const clave = `${origenTipoParam ?? ""}:${origenIdParam ?? ""}`;
    if (!origenTipoParam || !origenIdParam) return;
    if (paramsAplicadosRef.current === clave) return;

    const existe = origenes.some(
      (origen) => origen.tipo === origenTipoParam && origen.id === origenIdParam
    );
    if (!existe) return;

    paramsAplicadosRef.current = clave;
    setSeleccionado({ tipo: origenTipoParam, id: origenIdParam });
  }, [origenes, origenTipoParam, origenIdParam]);

  const {
    data: detalle,
    cargando: cargandoDetalle,
    error: errorDetalle,
    estadoError: estadoErrorDetalle,
    recargar: recargarDetalle,
  } = useEligibleOrigin(seleccionado?.tipo, seleccionado?.id);

  useEffect(() => {
    setTrabajadorId("");
    setEquiposSeleccionados([]);
    setObservaciones("");
    setError(null);
  }, [seleccionado?.tipo, seleccionado?.id]);

  // El origen pudo eliminarse, rechazarse o reabrirse mientras el formulario
  // estaba abierto. Se limpia la selección para no enviar una entrega obsoleta.
  useEffect(() => {
    if (!seleccionado || cargandoDetalle) return;

    if (estadoErrorDetalle === 404) {
      setSeleccionado(null);
      toast.error(
        "El Programmer/Requirement fue eliminado en GM Citytv. Elige otro."
      );
      recargar();
      return;
    }

    if (estadoErrorDetalle === 409) {
      setSeleccionado(null);
      toast.error(
        "El Programmer/Requirement ya no está aprobado o fue reabierto. Elige otro."
      );
      recargar();
    }
  }, [estadoErrorDetalle, cargandoDetalle, seleccionado, recargar]);

  // Si el detalle se refresca, descarta equipos o trabajador que ya no estén
  // disponibles para evitar enviar una selección obsoleta al backend.
  useEffect(() => {
    if (!detalle) return;

    const asignables = new Set(
      (detalle.equipos ?? [])
        .filter((equipo) => equipo.asignable)
        .map((equipo) => equipo.equipoId)
    );

    setEquiposSeleccionados((previos) => {
      const siguientes = previos.filter((id) => asignables.has(id));
      return siguientes.length === previos.length ? previos : siguientes;
    });

    setTrabajadorId((previo) => {
      if (!previo) return previo;
      const sigueDisponible = (detalle.trabajadores ?? []).some(
        (trabajador) => trabajador.id === previo && !trabajador.yaAsignado
      );
      return sigueDisponible ? previo : "";
    });
  }, [detalle]);

  // Al corregir el formulario desaparece el error anterior.
  useEffect(() => {
    setError(null);
  }, [trabajadorId, equiposSeleccionados, observaciones]);

  const trabajadoresDisponibles = useMemo(
    () =>
      (detalle?.trabajadores ?? []).filter((trabajador) => !trabajador.yaAsignado),
    [detalle]
  );

  const equiposDisponibles = useMemo(
    () => (detalle?.equipos ?? []).filter((equipo) => equipo.asignable),
    [detalle]
  );

  const equiposOrdenados = useMemo(
    () =>
      [...(detalle?.equipos ?? [])].sort((a, b) => {
        const porDisponibilidad =
          Number(Boolean(b.asignable)) - Number(Boolean(a.asignable));
        if (porDisponibilidad !== 0) return porDisponibilidad;
        return String(a.placa ?? "").localeCompare(String(b.placa ?? ""));
      }),
    [detalle]
  );

  const trabajadorSeleccionado = useMemo(
    () =>
      (detalle?.trabajadores ?? []).find(
        (trabajador) => trabajador.id === trabajadorId
      ) ?? null,
    [detalle, trabajadorId]
  );

  const formularioCompleto = Boolean(
    seleccionado &&
      trabajadorId &&
      equiposSeleccionados.length > 0 &&
      trabajadoresDisponibles.length > 0
  );

  const alternarEquipo = (equipoId) => {
    setEquiposSeleccionados((previos) =>
      previos.includes(equipoId)
        ? previos.filter((id) => id !== equipoId)
        : [...previos, equipoId]
    );
  };

  const crear = async (evento, autorizacion = null) => {
    if (evento?.preventDefault) evento.preventDefault();
    setError(null);

    if (!seleccionado) {
      setError("Selecciona un Programmer o Requirement.");
      return;
    }
    if (!trabajadorId) {
      setError("Selecciona el trabajador que recibirá los equipos.");
      return;
    }
    if (equiposSeleccionados.length === 0) {
      setError("Selecciona al menos un equipo.");
      return;
    }

    setCreando(true);
    try {
      const respuesta = await assignmentsApi.create({
        origenTipo: seleccionado.tipo,
        origenId: seleccionado.id,
        trabajadorId,
        equipos: equiposSeleccionados,
        observaciones: observaciones.trim(),
        ...(autorizacion ? { autorizacion } : {}),
      });

      setBloqueo(null);
      setCreada(respuesta?.assignment ?? null);
      setMostrarAceptacion(true);

      if (respuesta?.avisoCarga?.aviso) {
        toast(respuesta.avisoCarga.mensaje, { icon: "⚠️", duration: 7000 });
      }

      toast.success("Assignment creada. Confirma la entrega con el código.");
    } catch (err) {
      const data = err?.response?.data;
      if (data?.bloqueo || data?.codigo) {
        setBloqueo(err);
        return;
      }

      setError(err?.message || "No se pudo crear la Assignment");
    } finally {
      setCreando(false);
    }
  };

  const contenido = (
    <div className="assignments-page assignments-page--new">
      <div className="assignments-banner">
        <FiClock />
        <div>
          <strong>Confirmación de la entrega</strong>
          <p>
            Al confirmar, el almacenista puede registrar la recepción a su
            nombre o validar la cédula y el PIN de 4 dígitos del trabajador. La
            aceptación desde la app móvil queda pendiente de vincularse.
          </p>
        </div>
      </div>

      {creada ? (
        <section className="assignment-created-panel">
          <h3>Assignment {creada.codigo} creada</h3>
          <p>
            {creada.trabajador?.nombre || creada.trabajadorNombre} ·{" "}
            {pluralizar(creada.equipos?.length ?? 0, "equipo", "equipos")}.
            Queda pendiente hasta confirmar la entrega.
          </p>
          <div className="assignment-inline-actions">
            <button
              type="button"
              className="equipment-btn"
              onClick={() => setMostrarAceptacion(true)}
            >
              <FiCheck /> Confirmar entrega
            </button>
            <button
              type="button"
              className="equipment-btn equipment-btn--ghost"
              onClick={() => navigate("/assignments")}
            >
              Ir a Current
            </button>
            <button
              type="button"
              className="equipment-btn equipment-btn--ghost"
              onClick={() => {
                setCreada(null);
                setMostrarAceptacion(false);
                setSeleccionado(null);
                recargar();
              }}
            >
              Crear otra
            </button>
          </div>
        </section>
      ) : (
        <div className="assignments-new-layout">
          <section className="assignments-origin-panel">
            <div className="assignments-panel-head">
              <h3>Requerimientos elegibles</h3>
              <button
                type="button"
                className="equipment-icon-btn"
                onClick={recargar}
                title="Actualizar"
              >
                <FiRefreshCw />
              </button>
            </div>

            <div className="assignments-origin-filters">
              <label className="equipment-search-wrap">
                <FiSearch aria-hidden="true" />
                <input
                  type="search"
                  className="equipment-search"
                  placeholder="Buscar por código o nombre…"
                  value={busqueda}
                  onChange={(evento) => setBusqueda(evento.target.value)}
                />
              </label>

              <select
                className="equipment-filter"
                value={origenTipo}
                onChange={(evento) => setOrigenTipo(evento.target.value)}
                aria-label="Tipo de origen"
              >
                <option value="">Todos</option>
                <option value="Programmer">Programmer</option>
                <option value="Requirement">Requirement</option>
              </select>

              <input
                type="date"
                className="equipment-filter"
                value={desde}
                onChange={(evento) => setDesde(evento.target.value)}
                aria-label="Desde"
              />
              <input
                type="date"
                className="equipment-filter"
                value={hasta}
                onChange={(evento) => setHasta(evento.target.value)}
                aria-label="Hasta"
              />
            </div>

            {errorOrigenes && <p className="equipment-error">{errorOrigenes}</p>}

            <div className="assignments-origin-list">
              {cargando && origenes.length === 0 ? (
                <p className="assignment-muted">Cargando requerimientos…</p>
              ) : origenes.length === 0 ? (
                <p className="assignment-muted">
                  No hay Programmer/Requirement aprobados o agendados en este
                  rango de fechas.
                </p>
              ) : (
                origenes.map((origen) => {
                  const activo =
                    seleccionado?.tipo === origen.tipo &&
                    seleccionado?.id === origen.id;

                  return (
                    <button
                      type="button"
                      key={`${origen.tipo}-${origen.id}`}
                      className={`assignment-origin-card${
                        activo ? " assignment-origin-card--active" : ""
                      }`}
                      onClick={() =>
                        setSeleccionado({ tipo: origen.tipo, id: origen.id })
                      }
                    >
                      <div className="assignment-origin-card__head">
                        <strong>{origen.codigo || origen.nombre}</strong>
                        <span className="assignment-chip">{origen.estado}</span>
                      </div>
                      <span className="assignment-origin-card__title">
                        {origen.nombre}
                      </span>
                      <small>
                        {formatearFechaAssignment(origen.fecha)} ·{" "}
                        {pluralizar(origen.personal, "persona", "personas")} ·{" "}
                        {pluralizar(
                          origen.equiposReservados,
                          "equipo reservado",
                          "equipos reservados"
                        )}
                      </small>
                      <small>
                        {origen.equiposEnCustodia} en custodia ·{" "}
                        {origen.equiposPendientes} pendientes
                      </small>
                      {!origen.listo && (
                        <span className="assignment-warning assignment-warning--sm">
                          Sin equipos o personal pendiente
                        </span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </section>

          <section className="assignments-assign-panel">
            {!seleccionado ? (
              <div className="assignment-empty-panel">
                <FiUser />
                <h3>Selecciona un requerimiento</h3>
                <p>
                  Verás su personal asignado y los equipos reservados que aún no
                  tienen una Assignment.
                </p>
              </div>
            ) : cargandoDetalle ? (
              <p className="assignment-muted">Cargando el requerimiento…</p>
            ) : errorDetalle ? (
              <p className="equipment-error">{errorDetalle}</p>
            ) : detalle ? (
              <form className="assignment-form" onSubmit={crear}>
                <div className="assignments-panel-head">
                  <div>
                    <h3>{detalle.origen.codigo || detalle.origen.nombre}</h3>
                    <p className="assignment-muted">
                      {detalle.origen.nombre} ·{" "}
                      {formatearFechaAssignment(detalle.origen.fecha)}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="equipment-icon-btn"
                    onClick={recargarDetalle}
                    title="Actualizar"
                  >
                    <FiRefreshCw />
                  </button>
                </div>

                <label className="assignment-field">
                  Trabajador
                  <select
                    value={trabajadorId}
                    onChange={(evento) => setTrabajadorId(evento.target.value)}
                  >
                    <option value="">Selecciona el trabajador…</option>
                    {trabajadoresDisponibles.map((trabajador) => (
                      <option key={trabajador.id} value={trabajador.id}>
                        {trabajador.nombre} · {trabajador.cargo}
                        {trabajador.grupoNombre
                          ? ` · ${trabajador.grupoNombre}`
                          : ""}
                      </option>
                    ))}
                  </select>
                </label>

                {trabajadoresDisponibles.length === 0 && (
                  <p className="assignment-warning">
                    Todos los trabajadores de este requerimiento ya tienen una
                    Assignment activa.
                  </p>
                )}

                <div className="assignment-field">
                  <span>Equipos reservados</span>
                  <div className="assignment-field__hint">
                    <span>
                      {pluralizar(
                        equiposSeleccionados.length,
                        "seleccionado",
                        "seleccionados"
                      )}
                    </span>
                    <span>
                      {pluralizar(
                        equiposDisponibles.length,
                        "disponible",
                        "disponibles"
                      )}
                    </span>
                  </div>
                  <div className="assignment-equipment-picker">
                    {equiposOrdenados.map((equipo) => {
                      const seleccionadoEquipo = equiposSeleccionados.includes(
                        equipo.equipoId
                      );

                      return (
                        <label
                          key={equipo.equipoId}
                          className={`assignment-equipment-option${
                            seleccionadoEquipo
                              ? " assignment-equipment-option--selected"
                              : ""
                          }${
                            equipo.asignable
                              ? ""
                              : " assignment-equipment-option--disabled"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={seleccionadoEquipo}
                            disabled={!equipo.asignable}
                            onChange={() => alternarEquipo(equipo.equipoId)}
                          />
                          <EquipmentThumb equipo={equipo} />
                          <span className="assignment-equipment-option__body">
                            <strong>{equipo.placa}</strong>
                            <small>
                              {equipo.descripcion || equipo.categoria}
                            </small>
                            {equipo.restricciones?.map((restriccion) => (
                              <small
                                key={restriccion}
                                className="assignment-equipment-restriction"
                              >
                                ⚠ {restriccion}
                              </small>
                            ))}
                            {!equipo.asignable && (
                              <small className="assignment-muted">
                                {equipo.motivoNoAsignable}
                              </small>
                            )}
                            {equipo.enCustodia && equipo.trabajadorNombre && (
                              <small className="assignment-muted">
                                En custodia de {equipo.trabajadorNombre}
                              </small>
                            )}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                  {equiposDisponibles.length === 0 && (
                    <p className="assignment-warning">
                      Este requerimiento no tiene equipos reservados disponibles
                      para asignar.
                    </p>
                  )}
                </div>

                <label className="assignment-field">
                  Observaciones
                  <textarea
                    rows={2}
                    value={observaciones}
                    onChange={(evento) => setObservaciones(evento.target.value)}
                    placeholder="Opcional"
                  />
                </label>

                <div className="assignment-selection-summary">
                  <span>
                    <FiUser />{" "}
                    {trabajadorSeleccionado?.nombre ||
                      (trabajadorId
                        ? "Trabajador seleccionado"
                        : "Sin trabajador seleccionado")}
                  </span>
                  <span>
                    <FiCheck />{" "}
                    {pluralizar(
                      equiposSeleccionados.length,
                      "equipo seleccionado",
                      "equipos seleccionados"
                    )}
                  </span>
                </div>

                {error && <p className="assignment-error">{error}</p>}

                <div className="assignment-inline-actions">
                  <button
                    type="submit"
                    className="equipment-btn"
                    disabled={creando || !formularioCompleto}
                    title={
                      formularioCompleto
                        ? undefined
                        : "Selecciona un trabajador y al menos un equipo"
                    }
                  >
                    <FiCheck /> {creando ? "Creando…" : "Crear Assignment"}
                  </button>
                  <button
                    type="button"
                    className="equipment-btn equipment-btn--ghost"
                    onClick={() => setSeleccionado(null)}
                  >
                    Limpiar
                  </button>
                </div>
              </form>
            ) : null}
          </section>
        </div>
      )}

      {creada && mostrarAceptacion && (
        <AssignmentAcceptModal
          assignment={creada}
          onClose={() => setMostrarAceptacion(false)}
          onDone={() => navigate("/assignments")}
        />
      )}

      {bloqueo && (
        <BloqueoEntregaModal
          error={bloqueo}
          onClose={() => setBloqueo(null)}
          onAutorizado={(autorizacion) => {
            setBloqueo(null);
            crear(null, autorizacion);
          }}
        />
      )}
    </div>
  );

  return (
    <div className="mainContainer">
      <BaseOperations2 titulo="New Assignment" content={contenido} />
    </div>
  );
}
