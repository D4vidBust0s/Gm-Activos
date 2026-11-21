import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FiPackage,
  FiClipboard,
  FiMessageSquare,
  FiSettings,
  FiTool,
  FiPlus,
} from 'react-icons/fi';

import { useChat } from '../../context/ChatContext';
import { groupsApi } from '../../api/groups';
import { equipmentApi } from '../../api/equipment';
import { useRealtimeEvent } from '../../hooks/useRealtimeEvent';
import { puedeUsarHerramientas } from '../../config/access';
import './Dashboard.css';

const ACCESOS_EQUIPMENT = [
  {
    to: '/equipment',
    titulo: 'Inventory',
    detalle: 'Equipos, estados, imágenes y hoja de vida',
    Icono: FiPackage,
  },
  {
    to: '/equipment/new',
    titulo: 'New Equipment',
    detalle: 'Alta de equipos protegidos o disponibles',
    Icono: FiPlus,
  },
  {
    to: '/equipment/catalogs',
    titulo: 'Catalogs',
    detalle: 'Categorías y ubicaciones administrables',
    Icono: FiSettings,
  },
  {
    to: '/equipment/maintenance',
    titulo: 'Maintenance',
    detalle: 'Equipos en mantenimiento y su historial',
    Icono: FiTool,
  },
];

const ACCESOS_TOOLS = [
  {
    to: '/tasks',
    titulo: 'Notas personales',
    detalle: 'Tus tareas y recordatorios',
    Icono: FiClipboard,
  },
  {
    to: '/chat',
    titulo: 'Chat',
    detalle: 'Comunicación con el canal',
    Icono: FiMessageSquare,
  },
];

const KPI_INICIAL = {
  total: 0,
  disponibles: 0,
  asignados: 0,
  mantenimiento: 0,
  protegidos: 0,
  baja: 0,
};

const KPI_LABELS = [
  ['total', 'Total'],
  ['disponibles', 'Disponibles'],
  ['asignados', 'Asignados'],
  ['mantenimiento', 'Mantenimiento'],
  ['protegidos', 'Protegidos'],
  ['baja', 'De baja'],
];

export default function DashboardPage() {
  const { socket } = useChat();

  const [usuario, setUsuario] = useState(null);
  const [estadoApi, setEstadoApi] = useState('verificando');
  const [socketConectado, setSocketConectado] = useState(socket?.connected ?? false);
  const [resumen, setResumen] = useState(KPI_INICIAL);

  useEffect(() => {
    try {
      const guardado = localStorage.getItem('userAuth');
      setUsuario(guardado ? JSON.parse(guardado) : null);
    } catch {
      setUsuario(null);
    }
  }, []);

  useEffect(() => {
    let vigente = true;

    groupsApi
      .getAll()
      .then(() => {
        if (vigente) setEstadoApi('conectada');
      })
      .catch(() => {
        if (vigente) setEstadoApi('sin-conexion');
      });

    return () => {
      vigente = false;
    };
  }, []);

  const cargarResumen = () => {
    equipmentApi
      .getResumen()
      .then((data) => setResumen({ ...KPI_INICIAL, ...(data ?? {}) }))
      .catch(() => {});
  };

  useEffect(() => {
    cargarResumen();
  }, []);

  useRealtimeEvent('equipment:changed', cargarResumen);

  useEffect(() => {
    if (!socket) return undefined;

    const conectado = () => setSocketConectado(true);
    const desconectado = () => setSocketConectado(false);

    socket.on('connect', conectado);
    socket.on('disconnect', desconectado);
    setSocketConectado(socket.connected);

    return () => {
      socket.off('connect', conectado);
      socket.off('disconnect', desconectado);
    };
  }, [socket]);

  const nombre =
    [usuario?.nombres, usuario?.apellidos].filter(Boolean).join(' ') || 'Almacén';
  const rol = usuario?.rol || 'Almacenista';
  const puedeTools = puedeUsarHerramientas(usuario);
  const accesos = puedeTools
    ? [...ACCESOS_EQUIPMENT, ...ACCESOS_TOOLS]
    : ACCESOS_EQUIPMENT;

  return (
    <section className="dashboard">
      <header className="dashboard__header">
        <span className="dashboard__eyebrow">GM-Activos</span>
        <h1 className="dashboard__title">Panel de inventario</h1>
        <p className="dashboard__welcome">
          Hola, <strong>{nombre}</strong> · {rol}
          {!puedeTools && ' · acceso a Equipment'}
        </p>
      </header>

      <div className="dashboard__kpis">
        {KPI_LABELS.map(([clave, etiqueta]) => (
          <div className={`dashboard__kpi dashboard__kpi--${clave}`} key={clave}>
            <span>{etiqueta}</span>
            <strong>{resumen[clave] ?? 0}</strong>
          </div>
        ))}
      </div>

      <div className="dashboard__cards">
        {accesos.map(({ to, titulo, detalle, Icono }) => (
          <Link key={to} to={to} className="dashboard__card">
            <span className="dashboard__card-icon" aria-hidden="true">
              <Icono />
            </span>
            <span className="dashboard__card-title">{titulo}</span>
            <span className="dashboard__card-detail">{detalle}</span>
          </Link>
        ))}
      </div>

      <div className="dashboard__status">
        <h2 className="dashboard__status-title">Estado del sistema</h2>

        <ul className="dashboard__status-list">
          <li className={`dashboard__status-item dashboard__status-item--${estadoApi}`}>
            <span className="dashboard__dot" aria-hidden="true" />
            <span>
              API{' '}
              {estadoApi === 'verificando' && 'verificando…'}
              {estadoApi === 'conectada' && 'conectada'}
              {estadoApi === 'sin-conexion' && 'sin conexión'}
            </span>
          </li>

          <li
            className={`dashboard__status-item ${
              socketConectado
                ? 'dashboard__status-item--conectada'
                : 'dashboard__status-item--sin-conexion'
            }`}
          >
            <span className="dashboard__dot" aria-hidden="true" />
            <span>Tiempo real {socketConectado ? 'conectado' : 'desconectado'}</span>
          </li>
        </ul>

        <p className="dashboard__hint">
          {resumen.mantenimiento > 0
            ? `${resumen.mantenimiento} equipo(s) en mantenimiento requieren seguimiento.`
            : 'Sin equipos en mantenimiento pendientes.'}
        </p>
      </div>
    </section>
  );
}
