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

export default function AssignmentCases() {
  const [estado, setEstado] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [incidentes, setIncidentes] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [notas, setNotas] = useState({});
  const [guardando, setGuardando] = useState(false);

  const cargar = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      const data = await incidentsApi.getAll({
        estado: estado || undefined,
        q: busqueda.trim() || undefined,
      });
      setIncidentes(Array.isArray(data?.incidentes) ? data.incidentes : []);
    } catch (err) {
      setError(err?.message || "No se pudieron cargar los casos especiales");
    } finally {
      setCargando(false);
    }
  }, [estado, busqueda]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  useRealtimeEvent("equipment-incident:changed", cargar);
  useRealtimeEvent("equipment:changed", cargar);

  const resumen = useMemo(
    () => ({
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
    <div className="assignments-page assignments-page--cases">
      <div className="assignments-kpis">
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

      <div className="equipment-toolbar">
        <label className="equipment-search-wrap">
          <FiSearch aria-hidden="true" />
          <input
            type="search"
            className="equipment-search"
            placeholder="Buscar por placa, trabajador, origin o descripción…"
            value={busqueda}
            onChange={(evento) => setBusqueda(evento.target.value)}
          />
        </label>

        <select
          className="equipment-filter"
          value={estado}
          onChange={(evento) => setEstado(evento.target.value)}
          aria-label="Filtrar casos"
        >
          {FILTROS.map((filtro) => (
            <option key={filtro.value} value={filtro.value}>
              {filtro.label}
            </option>
          ))}
        </select>

        <div className="equipment-toolbar__spacer" />

        <button
          type="button"
          className="equipment-icon-btn"
          onClick={cargar}
          title="Actualizar"
        >
          <FiRefreshCw />
        </button>
      </div>

      {error && <p className="equipment-error">{error}</p>}

      {cargando && incidentes.length === 0 ? (
        <p className="assignment-muted">Cargando casos especiales…</p>
      ) : incidentes.length === 0 ? (
        <p className="assignment-muted">
          No hay casos especiales con estos filtros. Se crean desde una descarga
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
                <span>
                  <small>Origin</small>
                  {incidente.origen?.codigo || "—"}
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
