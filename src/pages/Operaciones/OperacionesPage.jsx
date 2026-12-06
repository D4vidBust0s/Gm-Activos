import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-hot-toast";
import PropTypes from "prop-types";
import Swal from "sweetalert2";
import {
  FiAlertOctagon,
  FiArrowRight,
  FiCheckCircle,
  FiFileText,
  FiPauseCircle,
  FiRefreshCw,
  FiSearch,
  FiSend,
  FiTrash2,
  FiUsers,
} from "react-icons/fi";

import BaseOperations2 from "../../Components/Body-Section/Bases/BaseOperations2";
import { equipmentApi } from "../../api/equipment";
import { operacionesApi } from "../../api/operaciones";
import { useOperaciones } from "../../context/OperacionesContext";
import { useRealtimeEvent } from "../../hooks/useRealtimeEvent";
import { useRealtimeStatus } from "../../hooks/useRealtimeStatus";
import ActaTurno from "../../Components/Operaciones/ActaTurno";
import PausaMantenimientoModal from "../../Components/Operaciones/PausaMantenimientoModal";
import SeverityBadge from "../../Components/Operaciones/SeverityBadge";
import TurnoEntregaModal from "../../Components/Operaciones/TurnoEntregaModal";
import {
  diaLocalISO,
  diaSiguiente,
  esDelDia,
  etiquetaEstadoTurno,
  filtrarTurnosPorDia,
  formatearDia,
  formatearEdad,
  refPendiente,
  rutaAccion,
  textoVencimiento,
} from "../../utils/operacionesView";
import { formatearFechaHora } from "../../utils/equipmentView";
import "./Operaciones.css";

const EVENTOS = [
  "assignment:changed",
  "equipment:changed",
  "equipment-incident:changed",
  "turno:changed",
];

const PESTANAS = [
  { clave: "turno", label: "Mi turno", Icono: FiUsers },
  { clave: "pendientes", label: "Pendientes", Icono: FiAlertOctagon },
  { clave: "historial", label: "Historial", Icono: FiFileText },
];

const LIMITE_PENDIENTES = 200;
const LIMITE_HISTORIAL = 40;
// Con un día elegido se pide el máximo y el recorte exacto se hace en el cliente.
const LIMITE_HISTORIAL_DIA = 200;

/**
 * Calendario para consultar las actas de un día concreto. El estado es uno
 * solo: la fecha elegida en "Mi turno" también aplica al "Historial".
 */
function FiltroDia({ dia, onCambiar }) {
  const hoy = diaLocalISO();

  return (
    <div
      className="operaciones-day-filter"
      role="group"
      aria-label="Filtrar actas por día de apertura"
    >
      <span className="operaciones-day-filter__label">Día del acta</span>
      <input
        type="date"
        className="equipment-filter operaciones-day-filter__input"
        value={dia}
        onChange={(evento) => onCambiar(evento.target.value)}
        aria-label="Día de apertura del acta"
        title="Día de apertura del acta"
      />
      <button
        type="button"
        className="equipment-btn equipment-btn--ghost equipment-btn--sm"
        onClick={() => onCambiar(hoy)}
        disabled={dia === hoy}
        title="Ver las actas de hoy"
      >
        Hoy
      </button>
      <button
        type="button"
        className="equipment-btn equipment-btn--ghost equipment-btn--sm"
        onClick={() => onCambiar("")}
        disabled={!dia}
        title="Quitar el filtro de fecha"
      >
        Todos
      </button>
    </div>
  );
}

FiltroDia.propTypes = {
  dia: PropTypes.string,
  onCambiar: PropTypes.func.isRequired,
};

export default function OperacionesPage() {
  const { resumen, turno, usuario, recargar } = useOperaciones();

  const [pestana, setPestana] = useState("turno");
  const [pendientes, setPendientes] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);

  const [historial, setHistorial] = useState([]);
  const [severidad, setSeveridad] = useState("");
  const [tipo, setTipo] = useState("");
  const [busqueda, setBusqueda] = useState("");
  // Día de apertura del acta (YYYY-MM-DD). Vacío = todas las fechas.
  const [dia, setDia] = useState("");
  // Por defecto se muestra el tablero completo; el filtro "Solo mis pendientes"
  // queda apagado para no ocultar los pendientes de otros almacenistas.
  const [soloMios, setSoloMios] = useState(false);

  const [entregaAbierta, setEntregaAbierta] = useState(false);
  const [pausa, setPausa] = useState(null);
  const [acta, setActa] = useState(null);
  const [procesando, setProcesando] = useState("");

  const conectado = useRealtimeStatus();

  const cargarPendientes = useCallback(async () => {
    setError(null);
    try {
      const data = await operacionesApi.getPendientes({ limit: LIMITE_PENDIENTES });
      setPendientes(Array.isArray(data?.items) ? data.items : []);
    } catch (err) {
      setError(err?.message || "No se pudieron cargar los pendientes");
    } finally {
      setCargando(false);
    }
  }, []);

  const solicitudHistorialRef = useRef(0);

  const cargarHistorial = useCallback(async () => {
    // Si el día cambia mientras la petición anterior viaja, su respuesta se
    // descarta para no pintar el historial de una fecha que ya no está elegida.
    const solicitud = solicitudHistorialRef.current + 1;
    solicitudHistorialRef.current = solicitud;

    try {
      // El backend expande "hasta" al final de ese día y parsea las fechas como
      // medianoche UTC: se pide hasta el día siguiente y el día exacto se
      // recorta aquí con la zona del navegador.
      const params = { limit: dia ? LIMITE_HISTORIAL_DIA : LIMITE_HISTORIAL };
      if (dia) {
        params.desde = dia;
        params.hasta = diaSiguiente(dia);
      }

      const data = await operacionesApi.getTurnos(params);
      if (solicitudHistorialRef.current !== solicitud) return;
      setHistorial(filtrarTurnosPorDia(data?.turnos, dia));
    } catch {
      if (solicitudHistorialRef.current === solicitud) setHistorial([]);
    }
  }, [dia]);

  const refrescarTodo = useCallback(async () => {
    await Promise.all([cargarPendientes(), cargarHistorial(), recargar()]);
  }, [cargarPendientes, cargarHistorial, recargar]);

  // Un traspaso de turno emite varios eventos seguidos (turno, assignment,
  // equipment). Se agrupan para no disparar 3 peticiones por evento.
  const refrescoRef = useRef(null);
  const refrescarAgendado = useCallback(() => {
    if (refrescoRef.current) clearTimeout(refrescoRef.current);
    refrescoRef.current = setTimeout(() => {
      refrescoRef.current = null;
      refrescarTodo();
    }, 250);
  }, [refrescarTodo]);

  useEffect(() => {
    cargarPendientes();
  }, [cargarPendientes]);

  useEffect(() => {
    cargarHistorial();
  }, [cargarHistorial]);

  useRealtimeEvent(EVENTOS, refrescarAgendado);

  // Tras una desconexión del socket se pierden los eventos: al reconectar se
  // vuelve a pedir todo. El sondeo de respaldo cubre cualquier hueco restante.
  useRealtimeEvent("connect", refrescarTodo);

  useEffect(() => {
    const intervalo = setInterval(refrescarTodo, 45000);
    const alVolver = () => {
      if (document.visibilityState === "visible") refrescarTodo();
    };

    document.addEventListener("visibilitychange", alVolver);
    window.addEventListener("focus", alVolver);

    return () => {
      clearInterval(intervalo);
      if (refrescoRef.current) clearTimeout(refrescoRef.current);
      document.removeEventListener("visibilitychange", alVolver);
      window.removeEventListener("focus", alVolver);
    };
  }, [refrescarTodo]);

  const usuarioId = String(usuario?.id ?? usuario?._id ?? "");

  // El acta y la bandeja "Mi turno" siempre miran solo lo propio, sin importar
  // el filtro del tablero de pendientes.
  const misPendientes = useMemo(() => {
    if (!usuarioId) return pendientes;
    return pendientes.filter(
      (item) =>
        !item.responsable?.id || String(item.responsable.id) === usuarioId
    );
  }, [pendientes, usuarioId]);

  const propios = useMemo(() => {
    if (!soloMios) return pendientes;
    return misPendientes;
  }, [pendientes, soloMios, misPendientes]);

  const visibles = useMemo(() => {
    const texto = busqueda.trim().toLowerCase();

    return propios.filter((item) => {
      if (severidad && item.severidad !== severidad) return false;
      if (tipo && item.tipo !== tipo) return false;
      if (!texto) return true;

      return [item.codigo, item.titulo, item.placa, item.trabajador?.nombre]
        .filter(Boolean)
        .some((valor) => String(valor).toLowerCase().includes(texto));
    });
  }, [propios, severidad, tipo, busqueda]);

  const recibir = async (id) => {
    setProcesando(id);
    try {
      await operacionesApi.recibirTurno(id, {});
      toast.success("Turno recibido. Los pendientes pasan a tu bandeja.");
      await refrescarTodo();
    } catch (err) {
      toast.error(err?.message || "No se pudo recibir el turno");
    } finally {
      setProcesando("");
    }
  };

  const anular = async (turnoObjetivo) => {
    const resultado = await Swal.fire({
      icon: "warning",
      title: "¿Anular el acta?",
      text: "El turno no se transfiere. Usa esta opción solo si el acta se creó por error.",
      input: "textarea",
      inputPlaceholder: "Motivo de la anulación",
      showCancelButton: true,
      confirmButtonText: "Anular",
      cancelButtonText: "Cancelar",
      confirmButtonColor: "#EB464B",
      inputValidator: (valor) =>
        String(valor ?? "").trim() ? undefined : "Escribe el motivo",
    });

    if (!resultado.isConfirmed) return;

    try {
      await operacionesApi.anularTurno(turnoObjetivo.id, {
        motivo: String(resultado.value).trim(),
      });
      toast.success("Acta anulada");
      await refrescarTodo();
    } catch (err) {
      toast.error(err?.message || "No se pudo anular el acta");
    }
  };

  const cerrarActa = async (turnoObjetivo) => {
    const resultado = await Swal.fire({
      icon: "question",
      title: "Cerrar el acta",
      text: "Solo se puede cerrar cuando todos sus pendientes están resueltos.",
      input: "textarea",
      inputPlaceholder: "Nota de cierre (opcional)",
      showCancelButton: true,
      confirmButtonText: "Cerrar acta",
      cancelButtonText: "Cancelar",
    });

    if (!resultado.isConfirmed) return;

    try {
      await operacionesApi.cerrarTurno(turnoObjetivo.id, {
        nota: String(resultado.value ?? "").trim(),
      });
      toast.success("Acta cerrada");
      await refrescarTodo();
    } catch (err) {
      toast.error(err?.message || "No se pudo cerrar el acta");
    }
  };

  const verActa = async (id) => {
    try {
      const data = await operacionesApi.getActa(id);
      setActa(data);
    } catch (err) {
      toast.error(err?.message || "No se pudo generar el acta");
    }
  };

  const justificarPausa = async ({ nota }) => {
    if (!pausa?.equipoId || !pausa?.mantenimientoId) {
      throw new Error("El pendiente no tiene un mantenimiento asociado");
    }
    await equipmentApi.pauseMaintenance(pausa.equipoId, pausa.mantenimientoId, {
      nota,
    });
    await refrescarTodo();
  };

  const actaAbierta = turno?.abierta ?? null;
  const porRecibir = Array.isArray(turno?.porRecibir) ? turno.porRecibir : [];

  // El calendario filtra por abiertoEn, el mismo dato que muestra la tabla.
  const actaAbiertaDelDia = esDelDia(actaAbierta?.abiertoEn, dia)
    ? actaAbierta
    : null;
  const porRecibirDelDia = filtrarTurnosPorDia(porRecibir, dia);

  const contenido = (
    <div className="operaciones-page">
      <div className="operaciones-kpis">
        <div className="operaciones-kpi operaciones-kpi--total">
          <span>Pendientes</span>
          <strong>{resumen?.total ?? 0}</strong>
        </div>
        <div className="operaciones-kpi operaciones-kpi--critica">
          <span>Críticas</span>
          <strong>{resumen?.criticas ?? 0}</strong>
        </div>
        <div className="operaciones-kpi operaciones-kpi--vencida">
          <span>Vencidas</span>
          <strong>{resumen?.vencidas ?? 0}</strong>
        </div>
        <div className="operaciones-kpi">
          <span>Equipos bloqueados</span>
          <strong>{resumen?.equiposBloqueados ?? 0}</strong>
        </div>
        <div className="operaciones-kpi">
          <span>Actas por recibir</span>
          <strong>{resumen?.actasPendientes ?? 0}</strong>
        </div>
      </div>

      <div className="operaciones-tabs">
        {PESTANAS.map(({ clave, label, Icono }) => (
          <button
            key={clave}
            type="button"
            className={`operaciones-tab ${pestana === clave ? "operaciones-tab--activa" : ""}`}
            onClick={() => setPestana(clave)}
          >
            <Icono aria-hidden="true" /> {label}
          </button>
        ))}

        <div className="operaciones-tabs__spacer" />

        <span
          className={`operaciones-live ${
            conectado ? "operaciones-live--ok" : "operaciones-live--off"
          }`}
          title={
            conectado
              ? "Los cambios de otros almacenistas llegan al instante"
              : "Sin conexión en vivo: se refresca con el sondeo y al reconectar"
          }
        >
          <span className="operaciones-live__punto" aria-hidden="true" />
          {conectado ? "Tiempo real" : "Reconectando…"}
        </span>

        <button
          type="button"
          className="equipment-icon-btn"
          title="Actualizar"
          onClick={refrescarTodo}
        >
          <FiRefreshCw />
        </button>
      </div>

      {pestana === "turno" && (
        <div className="operaciones-turno">
          <section className="operaciones-card">
            <header className="operaciones-card__head">
              <div>
                <h3>Mi turno</h3>
                <p>
                  {resumen?.carga?.abiertas ?? 0} frente(s) abiertos · umbral de aviso{" "}
                  {resumen?.carga?.umbral ?? 8}
                </p>
              </div>
              <div className="operaciones-card__acciones">
                <FiltroDia dia={dia} onCambiar={setDia} />
                <button
                  type="button"
                  className="equipment-btn"
                  onClick={() => setEntregaAbierta(true)}
                >
                  <FiSend /> Entregar turno
                </button>
              </div>
            </header>

            {resumen?.carga?.aviso && (
              <p className="operaciones-aviso">
                <FiAlertOctagon aria-hidden="true" />
                {resumen?.carga?.mensaje ||
                  "Tienes varios frentes abiertos: considera entregar el turno con observaciones."}
              </p>
            )}

            {actaAbiertaDelDia ? (
              <div className="operaciones-acta-resumen">
                <div>
                  <strong>Acta {actaAbierta.codigo}</strong>
                  <small>
                    Para {actaAbierta.entrante?.nombre || "sin asignar"} ·{" "}
                    {etiquetaEstadoTurno(actaAbierta.estado)}
                  </small>
                </div>
                <div className="operaciones-acta-resumen__acciones">
                  <button
                    type="button"
                    className="equipment-btn equipment-btn--ghost equipment-btn--sm"
                    onClick={() => verActa(actaAbierta.id)}
                  >
                    <FiFileText /> Ver acta
                  </button>
                  <button
                    type="button"
                    className="equipment-btn equipment-btn--ghost equipment-btn--sm"
                    onClick={() => anular(actaAbierta)}
                  >
                    <FiTrash2 /> Anular
                  </button>
                </div>
              </div>
            ) : (
              <p className="operaciones-vacio">
                {actaAbierta
                  ? `Tu acta abierta (${actaAbierta.codigo}) no es del ${formatearDia(dia)}. Pulsa "Todos" para volver a verla.`
                  : dia
                    ? `No tienes un acta abierta del ${formatearDia(dia)}.`
                    : "No tienes un acta abierta. Al entregar el turno se congela lo que dejas pendiente y el almacenista que recibe hereda la responsabilidad."}
              </p>
            )}

            {porRecibirDelDia.length > 0 ? (
              <div className="operaciones-por-recibir">
                <h4>Actas por recibir</h4>
                {porRecibirDelDia.map((fila) => (
                  <div className="operaciones-por-recibir__item" key={fila.id}>
                    <div>
                      <strong>{fila.codigo}</strong>
                      <small>
                        De {fila.saliente?.nombre || "—"} ·{" "}
                        {formatearFechaHora(fila.abiertoEn)}
                      </small>
                      {fila.observaciones && <p>{fila.observaciones}</p>}
                    </div>
                    <div className="operaciones-acta-resumen__acciones">
                      <button
                        type="button"
                        className="equipment-btn equipment-btn--sm"
                        onClick={() => recibir(fila.id)}
                        disabled={procesando === fila.id}
                      >
                        <FiCheckCircle />{" "}
                        {procesando === fila.id ? "Recibiendo…" : "Recibir turno"}
                      </button>
                      <button
                        type="button"
                        className="equipment-btn equipment-btn--ghost equipment-btn--sm"
                        onClick={() => verActa(fila.id)}
                      >
                        Ver acta
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : dia && porRecibir.length > 0 ? (
              <p className="operaciones-vacio">
                Ninguna de las {porRecibir.length} actas por recibir es del{" "}
                {formatearDia(dia)}.
              </p>
            ) : null}
          </section>

          <section className="operaciones-card">
            <header className="operaciones-card__head">
              <div>
                <h3>Mis pendientes</h3>
                <p>Solo lo que hoy responde a tu nombre.</p>
              </div>
              <Link to="#pendientes" className="equipment-link-btn" onClick={(evento) => { evento.preventDefault(); setPestana("pendientes"); }}>
                Ver todos <FiArrowRight />
              </Link>
            </header>

            {misPendientes.length === 0 ? (
              <p className="operaciones-vacio">No tienes pendientes abiertos.</p>
            ) : (
              <ul className="operaciones-mini-lista">
                {misPendientes.slice(0, 6).map((item) => (
                  <li key={`${item.tipo}-${refPendiente(item)}`}>
                    <div>
                      <strong>{item.titulo || item.codigo}</strong>
                      <small>
                        {item.tipo} · {textoVencimiento(item)}
                      </small>
                    </div>
                    <SeverityBadge item={item} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {pestana === "pendientes" && (
        <section className="operaciones-card">
          <header className="operaciones-card__head">
            <div>
              <h3>Tablero de pendientes</h3>
              <p>
                Custodias, mantenimientos, seguimientos y casos ordenados por
                severidad.
              </p>
            </div>
          </header>

          <div className="operaciones-filtros">
            <label className="equipment-search-wrap">
              <FiSearch aria-hidden="true" />
              <input
                type="search"
                className="equipment-search"
                placeholder="Buscar por código, placa o trabajador…"
                value={busqueda}
                onChange={(evento) => setBusqueda(evento.target.value)}
              />
            </label>

            <select
              className="equipment-filter"
              value={severidad}
              onChange={(evento) => setSeveridad(evento.target.value)}
            >
              <option value="">Todas las severidades</option>
              <option value="critica">Crítica</option>
              <option value="vencida">Vencida</option>
              <option value="por_vencer">Por vencer</option>
              <option value="en_tiempo">En tiempo</option>
            </select>

            <select
              className="equipment-filter"
              value={tipo}
              onChange={(evento) => setTipo(evento.target.value)}
            >
              <option value="">Todos los tipos</option>
              <option value="Assignment">Assignments</option>
              <option value="Mantenimiento">Mantenimientos</option>
              <option value="Seguimiento">Seguimientos</option>
              <option value="Caso">Casos especiales</option>
            </select>

            <label className="operaciones-check">
              <input
                type="checkbox"
                checked={soloMios}
                onChange={(evento) => setSoloMios(evento.target.checked)}
              />
              Solo mis pendientes
            </label>
          </div>

          {error && <p className="equipment-error">{error}</p>}

          <div className="equipment-table-wrap">
            <table className="equipment-table">
              <thead>
                <tr>
                  <th>Severidad</th>
                  <th>Tipo</th>
                  <th>Pendiente</th>
                  <th>Trabajador</th>
                  <th>Responsable</th>
                  <th>Antigüedad</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {cargando ? (
                  <tr>
                    <td colSpan="7" className="equipment-empty">
                      Cargando pendientes…
                    </td>
                  </tr>
                ) : visibles.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="equipment-empty">
                      No hay pendientes con estos filtros.
                    </td>
                  </tr>
                ) : (
                  visibles.map((item) => (
                    <tr key={`${item.tipo}-${refPendiente(item)}`}>
                      <td>
                        <SeverityBadge item={item} />
                      </td>
                      <td>{item.tipo}</td>
                      <td>
                        <strong>{item.codigo || item.placa || "—"}</strong>
                        <small className="equipment-subcategory-label">
                          {item.titulo}
                        </small>
                      </td>
                      <td>{item.trabajador?.nombre || "—"}</td>
                      <td>{item.responsable?.nombre || "Sin asignar"}</td>
                      <td>
                        {formatearEdad(item.horasAbiertas)}
                        <small className="equipment-subcategory-label">
                          {textoVencimiento(item)}
                        </small>
                      </td>
                      <td>
                        <div className="assignment-row-actions">
                          {(item.tipo === "Mantenimiento" ||
                            item.tipo === "Seguimiento") &&
                            item.mantenimientoId && (
                              <button
                                type="button"
                                className="equipment-icon-btn"
                                title="Justificar pausa"
                                onClick={() => setPausa(item)}
                              >
                                <FiPauseCircle />
                              </button>
                            )}
                          <Link
                            to={rutaAccion(item)}
                            className="equipment-btn equipment-btn--sm equipment-btn--ghost"
                          >
                            Ir <FiArrowRight />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {pestana === "historial" && (
        <section className="operaciones-card">
          <header className="operaciones-card__head">
            <div>
              <h3>Historial de turnos</h3>
              <p>Actas entregadas, recibidas y cerradas.</p>
            </div>
            <FiltroDia dia={dia} onCambiar={setDia} />
          </header>

          <div className="equipment-table-wrap">
            <table className="equipment-table">
              <thead>
                <tr>
                  <th>Código</th>
                  <th>Entrega</th>
                  <th>Recibe</th>
                  <th>Estado</th>
                  <th>Pendientes</th>
                  <th>Abierta</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {historial.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="equipment-empty">
                      {dia
                        ? `No hay turnos abiertos el ${formatearDia(dia)}.`
                        : "Todavía no hay turnos registrados."}
                    </td>
                  </tr>
                ) : (
                  historial.map((fila) => {
                    const abiertos = (fila.items ?? []).filter(
                      (item) => item.incluido && !item.cerradoAntesDeRecibir
                    ).length;

                    return (
                      <tr key={fila.id}>
                        <td>
                          <strong>{fila.codigo}</strong>
                        </td>
                        <td>{fila.saliente?.nombre || "—"}</td>
                        <td>{fila.entrante?.nombre || "—"}</td>
                        <td>
                          {etiquetaEstadoTurno(fila.estado)}
                        </td>
                        <td>{fila.resumen?.total ?? abiertos}</td>
                        <td>{formatearFechaHora(fila.abiertoEn)}</td>
                        <td>
                          <div className="assignment-row-actions">
                            <button
                              type="button"
                              className="equipment-btn equipment-btn--ghost equipment-btn--sm"
                              onClick={() => verActa(fila.id)}
                            >
                              Acta
                            </button>
                            {fila.estado === "Recibido" && (
                              <button
                                type="button"
                                className="equipment-icon-btn"
                                title="Cerrar acta"
                                onClick={() => cerrarActa(fila)}
                              >
                                <FiCheckCircle />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {acta && (
        <div className="operaciones-acta-overlay">
          <div className="operaciones-acta-modal">
            <ActaTurno acta={acta} onCerrar={() => setActa(null)} />
          </div>
        </div>
      )}

      {entregaAbierta && (
        <TurnoEntregaModal
          pendientes={misPendientes}
          onClose={() => setEntregaAbierta(false)}
          onCreado={() => refrescarTodo()}
        />
      )}

      {pausa && (
        <PausaMantenimientoModal
          item={pausa}
          onClose={() => setPausa(null)}
          onDone={justificarPausa}
        />
      )}
    </div>
  );

  return (
    <div className="mainContainer">
      <BaseOperations2 titulo="Operaciones" content={contenido} />
    </div>
  );
}
