import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import PropTypes from "prop-types";
import { toast } from "react-hot-toast";
import Swal from "sweetalert2";
import { FiActivity, FiRefreshCw, FiSearch } from "react-icons/fi";

import BaseOperations2 from "../../Components/Body-Section/Bases/BaseOperations2";
import { equipmentApi, imagenEquipoSrc } from "../../api/equipment";
import { useRealtimeEvent } from "../../hooks/useRealtimeEvent";
import SeverityBadge from "../../Components/Operaciones/SeverityBadge";
import {
  formatearFechaHora,
} from "../../utils/equipmentView";
import "./Equipment.css";

function MonitoringCard({ seguimiento, onChanged, onClose }) {  const [nota, setNota] = useState("");
  const [guardando, setGuardando] = useState(false);

  const agregarNota = async (evento) => {
    evento.preventDefault();
    if (!nota.trim()) return;

    setGuardando(true);
    try {
      await equipmentApi.addFollowupNote(
        seguimiento.equipoId,
        seguimiento.mantenimientoId,
        nota.trim()
      );
      setNota("");
      toast.success("Anotación registrada");
      await onChanged();
    } catch (err) {
      toast.error(err?.message || "No se pudo registrar la anotación");
    } finally {
      setGuardando(false);
    }
  };

  const anotaciones = seguimiento.seguimiento?.anotaciones ?? [];

  return (
    <article className="monitoring-card">
      <div className="monitoring-card__head">
        {seguimiento.imagen ? (
          <img
            src={imagenEquipoSrc(seguimiento, "thumb")}
            alt={`Equipo ${seguimiento.placa}`}
            className="monitoring-card__media"
          />
        ) : (
          <div className="monitoring-card__media monitoring-card__media--empty">
            Sin imagen
          </div>
        )}

        <div className="monitoring-card__identity">
          <div>
            <strong>{seguimiento.placa}</strong>
            <span className="equipment-status equipment-status--mantenimiento">
              Seguimiento pendiente
            </span>
            {seguimiento.operacionSeguimiento && (
              <SeverityBadge
                item={{
                  severidad: seguimiento.operacionSeguimiento.severidad,
                  venceEn: seguimiento.operacionSeguimiento.venceEn,
                  horasVencidas: seguimiento.operacionSeguimiento.horasVencidas,
                }}
                mostrarVencimiento
              />
            )}
          </div>
          <p>{seguimiento.descripcion}</p>
          <small>
            {seguimiento.categoria?.nombre || "Sin categoría"}
            {seguimiento.subcategoria?.nombre
              ? ` · ${seguimiento.subcategoria.nombre}`
              : ""}
            {seguimiento.ubicacion?.nombre
              ? ` · ${seguimiento.ubicacion.nombre}`
              : ""}
          </small>
        </div>

        <div className="monitoring-card__actions">
          <Link
            to={`/equipment/maintenance/activos?equipo=${seguimiento.equipoId}`}
            className="equipment-btn equipment-btn--ghost equipment-btn--sm"
          >
            Ver en Activos
          </Link>
          <button
            type="button"
            className="equipment-btn equipment-btn--ghost equipment-btn--sm"
            onClick={() => onClose(seguimiento)}
          >
            Cerrar seguimiento
          </button>
        </div>
      </div>

      <dl className="monitoring-card__data">
        <div>
          <dt>Mantenimiento</dt>
          <dd>
            {seguimiento.tipo || "—"}
            {seguimiento.mantenimientoDescripcion
              ? ` · ${seguimiento.mantenimientoDescripcion}`
              : ""}
          </dd>
        </div>
        <div>
          <dt>Iniciado por</dt>
          <dd>{seguimiento.iniciadoPor || "Sin registrar"}</dd>
        </div>
        <div>
          <dt>Inicio del seguimiento</dt>
          <dd>{formatearFechaHora(seguimiento.inicio)}</dd>
        </div>
        <div>
          <dt>Progreso</dt>
          <dd>{seguimiento.progreso ?? 0}%</dd>
        </div>
      </dl>

      <div className="monitoring-card__notes">
        <h4>Anotaciones ({anotaciones.length})</h4>
        {anotaciones.length === 0 ? (
          <p className="equipment-empty">Sin anotaciones todavía.</p>
        ) : (
          <ul className="maintenance-notes">
            {anotaciones.map((anotacion, indice) => (
              <li key={anotacion.id}>
                <span className="maintenance-note-number">{indice + 1}</span>
                <div>
                  <p>{anotacion.texto}</p>
                  <small>
                    {anotacion.por || "Almacén"} ·{" "}
                    {formatearFechaHora(anotacion.creadoEn)}
                  </small>
                </div>
              </li>
            ))}
          </ul>
        )}

        <form className="monitoring-note-form" onSubmit={agregarNota}>
          <textarea
            rows={2}
            placeholder="Escribe una anotación del seguimiento…"
            value={nota}
            onChange={(evento) => setNota(evento.target.value)}
          />
          <button
            type="submit"
            className="equipment-btn equipment-btn--sm"
            disabled={guardando || !nota.trim()}
          >
            {guardando ? "Guardando…" : "Agregar anotación"}
          </button>
        </form>
      </div>
    </article>
  );
}

MonitoringCard.propTypes = {
  seguimiento: PropTypes.shape({
    equipoId: PropTypes.string,
    mantenimientoId: PropTypes.string,
    placa: PropTypes.string,
    descripcion: PropTypes.string,
    imagen: PropTypes.object,
    categoria: PropTypes.object,
    subcategoria: PropTypes.object,
    ubicacion: PropTypes.object,
    tipo: PropTypes.string,
    mantenimientoDescripcion: PropTypes.string,
    iniciadoPor: PropTypes.string,
    inicio: PropTypes.string,
    progreso: PropTypes.number,
    seguimiento: PropTypes.shape({
      anotaciones: PropTypes.array,
    }),
    operacionSeguimiento: PropTypes.shape({
      severidad: PropTypes.string,
      venceEn: PropTypes.string,
      horasVencidas: PropTypes.number,
    }),
  }).isRequired,
  onChanged: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired,
};

export default function EquipmentMaintenanceMonitoring() {
  const [seguimientos, setSeguimientos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [busqueda, setBusqueda] = useState("");

  const cargar = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      const data = await equipmentApi.getFollowups();
      setSeguimientos(data?.seguimientos ?? []);
    } catch (err) {
      setError(err?.message || "No se pudieron cargar los seguimientos");
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  useRealtimeEvent("equipment:changed", cargar);

  const filtrados = seguimientos.filter((seguimiento) =>
    String(seguimiento.placa ?? "")
      .toLowerCase()
      .includes(busqueda.trim().toLowerCase())
  );

  const cerrar = async (seguimiento) => {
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

    try {
      await equipmentApi.closeMaintenanceFollowup(
        seguimiento.equipoId,
        seguimiento.mantenimientoId,
        String(resultado.value).trim()
      );
      toast.success("Seguimiento cerrado");
      await cargar();
    } catch (err) {
      toast.error(err?.message || "No se pudo cerrar el seguimiento");
    }
  };

  const contenido = (
    <div className="equipment-page equipment-page--maintenance">
      <div className="equipment-panel">
        <div className="equipment-panel__head">
          <h3>
            <FiActivity /> Monitoring
          </h3>
          <button
            type="button"
            className="equipment-icon-btn"
            onClick={cargar}
            title="Actualizar seguimientos"
          >
            <FiRefreshCw />
          </button>
        </div>

        <p>
          Seguimientos activos después de un mantenimiento. Cada anotación queda
          firmada con el almacenista de la sesión y la fecha/hora del servidor.
        </p>

        <div className="equipment-toolbar">
          <label className="equipment-search-wrap">
            <FiSearch aria-hidden="true" />
            <input
              type="search"
              className="equipment-search"
              placeholder="Buscar por placa…"
              value={busqueda}
              onChange={(evento) => setBusqueda(evento.target.value)}
            />
          </label>
          <div className="equipment-toolbar__spacer" />
          <Link
            to="/equipment/maintenance/activos"
            className="equipment-btn equipment-btn--ghost equipment-btn--sm"
          >
            Ver Activos
          </Link>
          <Link
            to="/equipment/maintenance"
            className="equipment-btn equipment-btn--ghost equipment-btn--sm"
          >
            Maintenance
          </Link>
        </div>

        {error && <p className="equipment-error">{error}</p>}

        {cargando && seguimientos.length === 0 ? (
          <p className="equipment-empty">Cargando seguimientos…</p>
        ) : filtrados.length === 0 ? (
          <p className="equipment-empty">Sin seguimientos activos.</p>
        ) : (
          <div className="monitoring-grid">
            {filtrados.map((seguimiento) => (
              <MonitoringCard
                key={seguimiento.mantenimientoId}
                seguimiento={seguimiento}
                onChanged={cargar}
                onClose={cerrar}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="mainContainer">
      <BaseOperations2 titulo="Monitoring" content={contenido} />
    </div>
  );
}
