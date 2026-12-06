import { useCallback, useEffect, useMemo, useState } from "react";
import Swal from "sweetalert2";
import { toast } from "react-hot-toast";
import {
  FiAlertTriangle,
  FiCheckCircle,
  FiRefreshCw,
  FiSearch,
  FiTool,
} from "react-icons/fi";

import BaseOperations2 from "../../Components/Body-Section/Bases/BaseOperations2";
import { incidentsApi } from "../../api/incidents";
import { useRealtimeEvent } from "../../hooks/useRealtimeEvent";
import { formatearFechaHora } from "../../utils/equipmentView";
import "./Assignments.css";
import "../Equipment/Equipment.css";

const FILTROS = [
  { value: "", label: "Todos" },
  { value: "Abierto", label: "Abiertos" },
  { value: "En seguimiento", label: "En seguimiento" },
  { value: "Cerrado", label: "Cerrados" },
];

const CAMPOS_BUSQUEDA = [
  { value: "", label: "Todo" },
  { value: "placa", label: "Placa" },
  { value: "trabajador", label: "Trabajador" },
  { value: "origen", label: "Origin" },
  { value: "descripcion", label: "Descripción" },
  { value: "notas", label: "Notas" },
];

const TIPOS = [
  { value: "", label: "Todos los tipos" },
  { value: "Daño", label: "Daño" },
  { value: "Pérdida", label: "Pérdida" },
  { value: "Otro", label: "Otro" },
];

const ORIGENES = [
  { value: "", label: "Todos los orígenes" },
  { value: "Programmer", label: "Programmer" },
  { value: "Requirement", label: "Requirement" },
];

const RESULTADOS = [
  { value: "", label: "Todos los resultados" },
  { value: "Sin resolver", label: "Sin resolver" },
  { value: "Disponible", label: "Disponible" },
  { value: "Baja", label: "Baja" },
];

const fechaLocalISO = (fecha = new Date()) => {
  const local = new Date(fecha.getTime() - fecha.getTimezoneOffset() * 60 * 1000);
  return local.toISOString().slice(0, 10);
};

const sumarDias = (dias) => {
  const fecha = new Date();
  fecha.setDate(fecha.getDate() + dias);
  return fechaLocalISO(fecha);
};

export default function AssignmentCases() {
  const hoy = fechaLocalISO();
  const [estado, setEstado] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [campo, setCampo] = useState("");
  const [tipo, setTipo] = useState("");
  const [origenTipo, setOrigenTipo] = useState("");
  const [resultado, setResultado] = useState("");
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [incidentes, setIncidentes] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [notas, setNotas] = useState({});
  const [guardando, setGuardando] = useState(false);

  const hayFiltros = Boolean(
    busqueda.trim() ||
      campo ||
      estado ||
      tipo ||
      origenTipo ||
      resultado ||
      desde ||
      hasta
  );

  const limpiarFiltros = () => {
    setBusqueda("");
    setCampo("");
    setEstado("");
    setTipo("");
    setOrigenTipo("");
    setResultado("");
    setDesde("");
    setHasta("");
  };

  const cargar = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      const data = await incidentsApi.getAll({
        estado: estado || undefined,
        q: busqueda.trim() || undefined,
        campo: busqueda.trim() ? campo || undefined : undefined,
        tipo: tipo || undefined,
        origenTipo: origenTipo || undefined,
        resultado: resultado || undefined,
        desde: desde || undefined,
        hasta: hasta || undefined,
      });
      setIncidentes(Array.isArray(data?.incidentes) ? data.incidentes : []);
    } catch (err) {
      setError(err?.message || "No se pudieron cargar los casos especiales");
    } finally {
      setCargando(false);
    }
  }, [
    estado,
    busqueda,
    campo,
    tipo,
    origenTipo,
    resultado,
    desde,
    hasta,
  ]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  useRealtimeEvent("equipment-incident:changed", cargar);
  useRealtimeEvent("equipment:changed", cargar);

  const resumen = useMemo(
    () => ({
      total: incidentes.length,
      abiertos: incidentes.filter((item) => item.estado === "Abierto").length,
      seguimiento: incidentes.filter((item) => item.estado === "En seguimiento")
        .length,
      cerrados: incidentes.filter((item) => item.estado === "Cerrado").length,
    }),
    [incidentes]
  );

  const agregarNota = async (incidente) => {
    const texto = String(notas[incidente.id] ?? "").trim();
    if (!texto) {
      toast.error("Escribe la nota de seguimiento");
      return;
    }

    setGuardando(true);
    try {
      await incidentsApi.addNote(incidente.id, texto);
      setNotas((previas) => ({ ...previas, [incidente.id]: "" }));
      toast.success("Nota agregada");
      await cargar();
    } catch (err) {
      toast.error(err?.message || "No se pudo agregar la nota");
    } finally {
      setGuardando(false);
    }
  };

  const cerrar = async (incidente) => {
    const resultado = await Swal.fire({
      icon: "question",
      title: "Cerrar caso especial",
      html: `
        <div style="text-align:left">
          <label style="display:block;margin-bottom:6px;font-weight:600">Resultado del equipo</label>
          <select id="swal-resultado" class="swal2-select" style="width:100%;margin-bottom:12px">
            <option value="Disponible">Disponible (vuelve al inventario)</option>
            <option value="Baja">Baja (no vuelve a estar disponible)</option>
          </select>
          <label style="display:block;margin-bottom:6px;font-weight:600">Nota de cierre</label>
          <textarea id="swal-nota" class="swal2-textarea" placeholder="Qué se resolvió"></textarea>
        </div>
      `,
      showCancelButton: true,
      confirmButtonText: "Cerrar caso",
      cancelButtonText: "Cancelar",
      confirmButtonColor: "#890000",
      preConfirm: () => {
        const resultadoSeleccionado =
          document.getElementById("swal-resultado")?.value;
        const nota = document.getElementById("swal-nota")?.value ?? "";

        if (!nota.trim()) {
          Swal.showValidationMessage("Escribe la nota de cierre");
          return false;
        }

        return { resultado: resultadoSeleccionado, nota: nota.trim() };
      },
    });

    if (!resultado.isConfirmed) return;

    setGuardando(true);
    try {
      await incidentsApi.close(incidente.id, resultado.value);
      toast.success("Caso cerrado");
      await cargar();
    } catch (err) {
      toast.error(err?.message || "No se pudo cerrar el caso");
    } finally {
      setGuardando(false);
    }
  };

  const contenido = (
    <div className="equipment-page assignments-page--cases">
      <div className="assignments-kpis">
        <div className="equipment-kpi equipment-kpi--total">
          <span>Total</span>
          <strong>{resumen.total}</strong>
        </div>
        <div className="equipment-kpi equipment-kpi--mantenimiento">
          <span>Abiertos</span>
          <strong>{resumen.abiertos}</strong>
        </div>
        <div className="equipment-kpi equipment-kpi--asignado">
          <span>En seguimiento</span>
          <strong>{resumen.seguimiento}</strong>
        </div>
        <div className="equipment-kpi equipment-kpi--disponible">
          <span>Cerrados</span>
          <strong>{resumen.cerrados}</strong>
        </div>
      </div>

      <div className="assignment-cases-filters">
        <div className="equipment-toolbar">
          <label className="equipment-search-wrap">
          <FiSearch aria-hidden="true" />
          <input
            type="search"
            className="equipment-search"
            placeholder="Buscar casos…"
            value={busqueda}
            onChange={(evento) => setBusqueda(evento.target.value)}
            aria-label="Buscar casos especiales"
          />
        </label>

        <select
          className="equipment-filter"
          value={campo}
          onChange={(evento) => setCampo(evento.target.value)}
          aria-label="Campo de búsqueda"
          title="Campo donde se busca el texto"
        >
          {CAMPOS_BUSQUEDA.map((opcion) => (
            <option key={opcion.value} value={opcion.value}>
              {opcion.value ? `Buscar en ${opcion.label}` : "Buscar en todo"}
            </option>
          ))}
        </select>

        <select
          className="equipment-filter"
          value={estado}
          onChange={(evento) => setEstado(evento.target.value)}
          aria-label="Filtrar por estado"
        >
          {FILTROS.map((filtro) => (
            <option key={filtro.value} value={filtro.value}>
              {filtro.label}
            </option>
          ))}
        </select>

        <select
          className="equipment-filter"
          value={tipo}
          onChange={(evento) => setTipo(evento.target.value)}
          aria-label="Filtrar por tipo de novedad"
        >
          {TIPOS.map((opcion) => (
            <option key={opcion.value} value={opcion.value}>
              {opcion.label}
            </option>
          ))}
        </select>

        <select
          className="equipment-filter"
          value={origenTipo}
          onChange={(evento) => setOrigenTipo(evento.target.value)}
          aria-label="Filtrar por tipo de origin"
        >
          {ORIGENES.map((opcion) => (
            <option key={opcion.value} value={opcion.value}>
              {opcion.label}
            </option>
          ))}
        </select>

        <select
          className="equipment-filter"
          value={resultado}
          onChange={(evento) => setResultado(evento.target.value)}
          aria-label="Filtrar por resultado"
        >
          {RESULTADOS.map((opcion) => (
            <option key={opcion.value} value={opcion.value}>
              {opcion.label}
            </option>
          ))}
          </select>
        </div>

        <div className="equipment-toolbar">
          <div className="assignment-cases-dates">
          <input
            type="date"
            className="equipment-filter"
            value={desde}
            onChange={(evento) => setDesde(evento.target.value)}
            aria-label="Reportado desde"
            title="Fecha reportada desde"
          />
          <input
            type="date"
            className="equipment-filter"
            value={hasta}
            onChange={(evento) => setHasta(evento.target.value)}
            aria-label="Reportado hasta"
            title="Fecha reportada hasta"
          />
          <button
            type="button"
            className="equipment-btn equipment-btn--ghost equipment-btn--sm"
            onClick={() => {
              setDesde(hoy);
              setHasta(hoy);
            }}
            disabled={desde === hoy && hasta === hoy}
          >
            Hoy
          </button>
          <button
            type="button"
            className="equipment-btn equipment-btn--ghost equipment-btn--sm"
            onClick={() => {
              setDesde(sumarDias(-6));
              setHasta(hoy);
            }}
            disabled={desde === sumarDias(-6) && hasta === hoy}
          >
            7 días
          </button>
        </div>

        {hayFiltros && (
          <button
            type="button"
            className="equipment-btn equipment-btn--ghost equipment-btn--sm"
            onClick={limpiarFiltros}
          >
            Limpiar filtros
          </button>
        )}

        <div className="equipment-toolbar__spacer" />

        <span className="assignment-cases-count">
          {cargando ? "Cargando…" : `${resumen.total} casos`}
        </span>

          <button
            type="button"
            className="equipment-icon-btn"
            onClick={cargar}
            title="Actualizar"
          >
            <FiRefreshCw />
          </button>
        </div>
      </div>

      {error && <p className="equipment-error">{error}</p>}

      {cargando && incidentes.length === 0 ? (
        <p className="assignment-muted">Cargando casos especiales…</p>
      ) : incidentes.length === 0 ? (
        <p className="assignment-muted">
          No hay casos especiales con estos filtros. Se crean desde un cierre
          con novedad.
        </p>
      ) : (
        <div className="assignment-cases-grid">
          {incidentes.map((incidente) => (
            <article className="assignment-case-card" key={incidente.id}>
              <header>
                <div>
                  <strong>{incidente.placa || "Equipo"}</strong>
                  <small>{incidente.descripcion}</small>
                </div>
                <span
                  className={`assignment-status assignment-status--${
                    incidente.estado === "Cerrado"
                      ? "cerrada"
                      : incidente.estado === "En seguimiento"
                        ? "activa"
                        : "pendiente"
                  }`}
                >
                  {incidente.estado}
                </span>
              </header>

              <div className="assignment-case-meta">
                <span>
                  <small>Tipo</small>
                  {incidente.tipo}
                </span>
                <span>
                  <small>Trabajador</small>
                  {incidente.trabajador?.nombre || "—"}
                </span>
                <span title={incidente.origen?.nombre || ""}>
                  <small>Origin</small>
                  {incidente.origen?.codigo || incidente.origen?.nombre || "—"}
                </span>
                <span>
                  <small>Reportado</small>
                  {formatearFechaHora(incidente.reportadoEn)}
                </span>
              </div>

              {incidente.notas?.length > 0 && (
                <ul className="assignment-case-notes">
                  {incidente.notas.map((nota) => (
                    <li key={nota.id}>
                      <p>{nota.texto}</p>
                      <small>
                        {nota.por} · {formatearFechaHora(nota.el)}
                      </small>
                    </li>
                  ))}
                </ul>
              )}

              {incidente.estado !== "Cerrado" ? (
                <div className="assignment-case-actions">
                  <textarea
                    rows={2}
                    placeholder="Nueva nota de seguimiento"
                    value={notas[incidente.id] ?? ""}
                    onChange={(evento) =>
                      setNotas((previas) => ({
                        ...previas,
                        [incidente.id]: evento.target.value,
                      }))
                    }
                  />
                  <button
                    type="button"
                    className="equipment-btn equipment-btn--ghost equipment-btn--sm"
                    disabled={guardando}
                    onClick={() => agregarNota(incidente)}
                  >
                    <FiTool /> Agregar nota
                  </button>
                  <button
                    type="button"
                    className="equipment-btn equipment-btn--sm"
                    disabled={guardando}
                    onClick={() => cerrar(incidente)}
                  >
                    <FiCheckCircle /> Cerrar caso
                  </button>
                </div>
              ) : (
                <p className="assignment-muted">
                  {incidente.resolucion?.resultado
                    ? `Cerrado como ${incidente.resolucion.resultado}`
                    : "Cerrado"}
                  {incidente.resolucion?.nota
                    ? ` · ${incidente.resolucion.nota}`
                    : ""}
                </p>
              )}
            </article>
          ))}
        </div>
      )}

      {resumen.abiertos > 0 && (
        <p className="assignment-warning">
          <FiAlertTriangle /> Los equipos con caso abierto están en estado
          Novedad y no se pueden asignar ni mantener hasta cerrar el caso.
        </p>
      )}
    </div>
  );

  return (
    <div className="mainContainer">
      <BaseOperations2 titulo="Special Cases" content={contenido} />
    </div>
  );
}
