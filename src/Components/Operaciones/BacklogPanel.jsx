import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FiArrowRight, FiInbox } from "react-icons/fi";

import { operacionesApi } from "../../api/operaciones";
import { useOperaciones } from "../../context/OperacionesContext";
import { useRealtimeEvent } from "../../hooks/useRealtimeEvent";
import { textoVencimiento } from "../../utils/operacionesView";
import SeverityBadge from "./SeverityBadge";
import "./BacklogPanel.css";

const EVENTOS = [
  "assignment:changed",
  "equipment:changed",
  "equipment-incident:changed",
  "turno:changed",
];

/**
 * Panel de pendientes del dashboard: tres números grandes y el top de cierres
 * más urgentes. Se alimenta del mismo resumen que la campana del Top.
 */
export default function BacklogPanel() {
  const { resumen } = useOperaciones();
  const [items, setItems] = useState([]);
  const [cargando, setCargando] = useState(true);

  const cargar = () => {
    operacionesApi
      .getPendientes({ limit: 5 })
      .then((data) => setItems(Array.isArray(data?.items) ? data.items : []))
      .catch(() => setItems([]))
      .finally(() => setCargando(false));
  };

  useEffect(() => {
    cargar();
  }, []);

  useRealtimeEvent(EVENTOS, cargar);

  const criticas = Number(resumen?.criticas) || 0;
  const vencidas = Number(resumen?.vencidas) || 0;
  const equiposBloqueados = Number(resumen?.equiposBloqueados) || 0;
  const actas = Number(resumen?.actasPendientes) || 0;

  return (
    <section className="operaciones-backlog">
      <header className="operaciones-backlog__head">
        <div>
          <h2>Pendientes operativos</h2>
          <p>Cierres de equipos y mantenimientos que hoy frenan la disponibilidad.</p>
        </div>
        <Link to="/operaciones" className="operaciones-backlog__ver">
          Ver tablero <FiArrowRight aria-hidden="true" />
        </Link>
      </header>

      <div className="operaciones-backlog__kpis">
        <div className="operaciones-backlog__kpi operaciones-backlog__kpi--critica">
          <span>Críticas</span>
          <strong>{criticas}</strong>
        </div>
        <div className="operaciones-backlog__kpi operaciones-backlog__kpi--vencida">
          <span>Vencidas</span>
          <strong>{vencidas}</strong>
        </div>
        <div className="operaciones-backlog__kpi">
          <span>Equipos bloqueados</span>
          <strong>{equiposBloqueados}</strong>
        </div>
        <div className="operaciones-backlog__kpi">
          <span>Actas por recibir</span>
          <strong>{actas}</strong>
        </div>
      </div>

      <ul className="operaciones-backlog__lista">
        {cargando && items.length === 0 ? (
          <li className="operaciones-backlog__vacio">Cargando pendientes…</li>
        ) : items.length === 0 ? (
          <li className="operaciones-backlog__vacio">
            <FiInbox aria-hidden="true" /> Todo al día. No hay cierres pendientes.
          </li>
        ) : (
          items.map((item) => (
            <li key={`${item.tipo}-${item.id}`} className="operaciones-backlog__item">
              <div className="operaciones-backlog__item-info">
                <strong>{item.titulo || item.codigo}</strong>
                <small>
                  {item.tipo} · {textoVencimiento(item)}
                </small>
              </div>
              <SeverityBadge item={item} />
            </li>
          ))
        )}
      </ul>

      <p className="operaciones-backlog__pie">
        Un almacenista puede despachar varios requerimientos a la vez; lo que se
        controla es que ningún cierre quede vencido sin acta.
      </p>
    </section>
  );
}
