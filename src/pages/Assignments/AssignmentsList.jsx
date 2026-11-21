import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import Swal from "sweetalert2";
import { toast } from "react-hot-toast";
import {
  FiAlertTriangle,
  FiCheck,
  FiDownload,
  FiEye,
  FiPlus,
  FiRefreshCw,
  FiSearch,
  FiXCircle,
} from "react-icons/fi";

import BaseOperations2 from "../../Components/Body-Section/Bases/BaseOperations2";
import { assignmentsApi } from "../../api/assignments";
import { useAssignments } from "../../hooks/useAssignments";
import {
  claseEstadoAssignment,
  etiquetaEstadoAssignment,
  formatearFechaHoraAssignment,
  formatearOrigen,
  resumenDesdeAssignments,
} from "../../utils/assignmentView";
import AssignmentAcceptModal from "./AssignmentAcceptModal";
import AssignmentDownloadModal from "./AssignmentDownloadModal";
import AssignmentDetailModal from "./AssignmentDetailModal";
import "./Assignments.css";
import "../Equipment/Equipment.css";

const TARJETAS = [
  { clave: "pendientes", label: "Pendientes", clase: "pendiente" },
  { clave: "activas", label: "Activas", clase: "asignado" },
  { clave: "equiposEnCustodia", label: "Equipos en custodia", clase: "total" },
  { clave: "novedadesAbiertas", label: "Novedades abiertas", clase: "mantenimiento" },
];

const fechaLocalISO = (fecha = new Date()) => {
  const local = new Date(fecha.getTime() - fecha.getTimezoneOffset() * 60 * 1000);
  return local.toISOString().slice(0, 10);
};

export default function AssignmentsList() {
  const hoy = fechaLocalISO();
  const [estado, setEstado] = useState("Actuales");
  const [origenTipo, setOrigenTipo] = useState("");
  const [evento, setEvento] = useState("");
  const [eventos, setEventos] = useState([]);
  const [busqueda, setBusqueda] = useState("");
  const [dia, setDia] = useState(hoy);
  const [detalleId, setDetalleId] = useState(null);
  const [aceptar, setAceptar] = useState(null);
  const [descargar, setDescargar] = useState(null);
  const solicitudEventosRef = useRef(0);

  const { assignments, resumen, cargando, error, recargar } = useAssignments({
    estado,
    origenTipo,
    evento,
    q: busqueda,
    desde: dia,
    hasta: dia,
  });

  const cargarEventos = useCallback(async () => {
    const solicitud = solicitudEventosRef.current + 1;
    solicitudEventosRef.current = solicitud;

    try {
      const params = {};
      if (dia) {
        params.desde = dia;
        params.hasta = dia;
      }
      if (estado) params.estado = estado;
      if (origenTipo) params.origenTipo = origenTipo;

      const data = await assignmentsApi.getEvents(params);
      if (solicitudEventosRef.current !== solicitud) return;
      setEventos(Array.isArray(data?.eventos) ? data.eventos : []);
    } catch {
      if (solicitudEventosRef.current === solicitud) setEventos([]);
    }
  }, [dia, estado, origenTipo]);

  useEffect(() => {
    cargarEventos();
  }, [cargarEventos]);

  useEffect(() => {
    if (evento && !eventos.some((item) => item.nombre === evento)) {
      setEvento("");
    }
  }, [evento, eventos]);

  const resumenVisible = useMemo(() => {
    const local = resumenDesdeAssignments(assignments);
    return {
      ...local,
      equiposEnCustodia: resumen?.equiposEnCustodia ?? 0,
      novedadesAbiertas: resumen?.novedadesAbiertas ?? 0,
    };
  }, [assignments, resumen]);

  const confirmar = (assignment) => {
    setAceptar(assignment);
  };

  const abrirDescarga = (assignment) => {
    setDescargar(assignment);
  };

  const anular = async (assignment) => {
    const resultado = await Swal.fire({
      icon: "warning",
      title: "¿Anular la Assignment?",
      text: "Los equipos quedarán libres, pero la reserva del requerimiento seguirá activa.",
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
      await assignmentsApi.cancel(assignment.id, {
        motivo: String(resultado.value).trim(),
      });
      toast.success("Assignment anulada");
      await recargar();
      if (detalleId === assignment.id) setDetalleId(null);
    } catch (err) {
      toast.error(err?.message || "No se pudo anular la Assignment");
    }
  };

  const actualizarTodo = async () => {
    await Promise.all([recargar(), cargarEventos()]);
  };

  const contenido = (
    <div className="assignments-page">
      <div className="assignments-kpis">
        {TARJETAS.map((tarjeta) => (
          <div className={`equipment-kpi equipment-kpi--${tarjeta.clase}`} key={tarjeta.clave}>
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
            placeholder="Buscar por código, trabajador, origin o placa…"
            value={busqueda}
            onChange={(evento) => setBusqueda(evento.target.value)}
            aria-label="Buscar Assignments"
          />
        </label>

        <select
          className="equipment-filter"
          value={estado}
          onChange={(evento) => setEstado(evento.target.value)}
          aria-label="Filtrar por estado"
        >
          <option value="Actuales">Actuales</option>
          <option value="Pendiente">Pendientes</option>
          <option value="Activa">Activas</option>
          <option value="Cerrada">Cerradas</option>
          <option value="Anulada">Anuladas</option>
          <option value="">Todas</option>
        </select>

        <select
          className="equipment-filter"
          value={origenTipo}
          onChange={(evento) => setOrigenTipo(evento.target.value)}
          aria-label="Filtrar por origen"
        >
          <option value="">Todos los orígenes</option>
          <option value="Programmer">Programmer</option>
          <option value="Requirement">Requirement</option>
        </select>

        <select
          className="equipment-filter equipment-filter--event"
          value={evento}
          onChange={(seleccion) => setEvento(seleccion.target.value)}
          aria-label="Filtrar por evento"
          title="Filtrar por evento"
        >
          <option value="">Todos los eventos</option>
          {eventos.map((item) => (
            <option key={`${item.tipo}-${item.id}`} value={item.nombre}>
              {item.nombre}
            </option>
          ))}
        </select>

        <div className="assignment-day-filter">
          <input
            type="date"
            className="equipment-filter"
            value={dia}
            onChange={(evento) => setDia(evento.target.value)}
            aria-label="Filtrar por día"
            title="Filtrar por día"
          />
          <button
            type="button"
            className="equipment-btn equipment-btn--ghost equipment-btn--sm"
            onClick={() => setDia(hoy)}
            disabled={dia === hoy}
          >
            Hoy
          </button>
          <button
            type="button"
            className="equipment-btn equipment-btn--ghost equipment-btn--sm"
            onClick={() => setDia("")}
            disabled={!dia}
          >
            Todos
          </button>
        </div>

        <div className="equipment-toolbar__spacer" />

        <button
          type="button"
          className="equipment-icon-btn"
          onClick={actualizarTodo}
          title="Actualizar Assignments"
        >
          <FiRefreshCw />
        </button>

        <Link to="/assignments/new" className="equipment-btn">
          <FiPlus /> Nueva Assignment
        </Link>
      </div>

      {error && <p className="equipment-error">{error}</p>}

      <div className="equipment-table-wrap">
        <table className="equipment-table">
          <thead>
            <tr>
              <th scope="col">Código</th>
              <th scope="col">Trabajador</th>
              <th scope="col">Origin</th>
              <th scope="col">Equipos</th>
              <th scope="col">Estado</th>
              <th scope="col">Creada</th>
              <th scope="col">Aceptación</th>
              <th scope="col">Descarga</th>
              <th scope="col" />
            </tr>
          </thead>
          <tbody>
            {cargando && assignments.length === 0 ? (
              <tr>
                <td colSpan="9" className="equipment-empty">
                  Cargando Assignments…
                </td>
              </tr>
            ) : assignments.length === 0 ? (
              <tr>
                <td colSpan="9" className="equipment-empty">
                  {dia
                    ? "No hay Assignments para el día seleccionado con estos filtros."
                    : "No hay Assignments con estos filtros."}{" "}
                  Crea una desde un Programmer o Requirement aprobado/agendado.
                </td>
              </tr>
            ) : (
              assignments.map((assignment) => (
                <tr key={assignment.id}>
                  <td>
                    <button
                      type="button"
                      className="equipment-link-btn equipment-link-btn--strong"
                      onClick={() => setDetalleId(assignment.id)}
                    >
                      {assignment.codigo}
                    </button>
                  </td>
                  <td>
                    {assignment.trabajador?.nombre || "—"}
                    <small className="equipment-subcategory-label">
                      {assignment.trabajador?.cargo || ""}
                    </small>
                  </td>
                  <td>
                    {formatearOrigen(assignment)}
                    <small className="equipment-subcategory-label">
                      {assignment.origen?.estado || ""}
                    </small>
                  </td>
                  <td>{assignment.equipos?.length ?? 0}</td>
                  <td>
                    <span
                      className={`assignment-status ${claseEstadoAssignment(
                        assignment
                      )}`}
                    >
                      {etiquetaEstadoAssignment(assignment)}
                    </span>
                  </td>
                  <td>{formatearFechaHoraAssignment(assignment.creadaEn)}</td>
                  <td>
                    {assignment.aceptacion?.estado === "Aceptada"
                      ? assignment.aceptacion?.registradaPor || "Aceptada"
                      : "Pendiente"}
                  </td>
                  <td>
                    {assignment.descarga?.resultado ? (
                      <span
                        className={
                          assignment.descarga.resultado === "Con novedad"
                            ? "assignment-result assignment-result--warning"
                            : "assignment-result"
                        }
                      >
                        {assignment.descarga.resultado === "Con novedad" ? (
                          <FiAlertTriangle />
                        ) : null}
                        {assignment.descarga.resultado}
                      </span>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td>
                    <div className="assignment-row-actions">
                      <button
                        type="button"
                        className="equipment-icon-btn"
                        title="Ver detalle"
                        onClick={() => setDetalleId(assignment.id)}
                      >
                        <FiEye />
                      </button>

                      {assignment.estado === "Pendiente" && (
                        <>
                          <button
                            type="button"
                            className="equipment-btn equipment-btn--sm"
                            onClick={() => confirmar(assignment)}
                          >
                            <FiCheck /> Confirmar
                          </button>
                          <button
                            type="button"
                            className="equipment-icon-btn"
                            title="Anular"
                            onClick={() => anular(assignment)}
                          >
                            <FiXCircle />
                          </button>
                        </>
                      )}

                      {assignment.estado === "Activa" && (
                        <button
                          type="button"
                          className="equipment-btn equipment-btn--sm"
                          onClick={() => abrirDescarga(assignment)}
                        >
                          <FiDownload /> Descargar
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {detalleId && (
        <AssignmentDetailModal
          assignmentId={detalleId}
          onClose={() => setDetalleId(null)}
          onChanged={actualizarTodo}
          onAccept={(assignment) => {
            setDetalleId(null);
            setAceptar(assignment);
          }}
          onDownload={(assignment) => {
            setDetalleId(null);
            setDescargar(assignment);
          }}
        />
      )}

      {aceptar && (
        <AssignmentAcceptModal
          assignment={aceptar}
          onClose={() => setAceptar(null)}
          onDone={async () => {
            setAceptar(null);
            await actualizarTodo();
          }}
        />
      )}

      {descargar && (
        <AssignmentDownloadModal
          assignment={descargar}
          onClose={() => setDescargar(null)}
          onDone={async () => {
            setDescargar(null);
            await actualizarTodo();
          }}
        />
      )}
    </div>
  );

  return (
    <div className="mainContainer">
      <BaseOperations2 titulo="Assignments" content={contenido} />
    </div>
  );
}
