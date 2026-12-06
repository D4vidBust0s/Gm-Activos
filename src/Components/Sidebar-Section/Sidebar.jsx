import { Link, useLocation } from 'react-router-dom'
import { useState, useEffect } from 'react'
import PropTypes from 'prop-types'
import Swal from 'sweetalert2'
import { useChat } from '../../context/ChatContext'
import { useOperaciones } from '../../context/OperacionesContext'
import styled from 'styled-components'

/* Estilos */
import './Sidebar.scss'

/* Imagenes */
import logo from '../../assets/Logo-Dashboard.png'
import chat from '../../assets/chat.svg'
import home from '../../assets/home.svg'
import task from '../../assets/task.svg'
import logOut from '../../assets/logOut.svg'
import arrow from '../../assets/arrow.svg'
import layerPlus from '../../assets/layer-plus.svg'
import tools2 from '../../assets/tools2.svg'
import employee from '../../assets/employee.svg'
import plan from '../../assets/plan.svg'
import gear from '../../assets/gear.svg'
import inquiries from '../../assets/inquiries.svg'

/**
 * Sidebar de GM-Activos.
 *
 * Misma piel y mismo comportamiento que GM Citytv (acordeón exclusivo, riel de
 * iconos al colapsar, auto-apertura según la ruta), pero con el árbol de este
 * sistema: Equipment (opción madre) y Tools.
 */
function Sidebar({
  onLogout,
  collapsed = false,
  onToggleCollapsed,
  puedeTools = true,
  puedeAssignments = true,
}) {
  const location = useLocation();
  const [activeMenu, setActiveMenu] = useState(null);

  // Contador de mensajes no leídos del chat corporativo
  const { totalNoLeidos, limpiarContadorGlobal, cerrarSesionSocket } = useChat();

  // Pendientes operativos: alimentan el badge del menú de Operaciones
  const { resumen: resumenOperaciones } = useOperaciones();
  const pendientesCriticos =
    (Number(resumenOperaciones?.criticas) || 0) +
    (Number(resumenOperaciones?.vencidas) || 0);

  // Manejo de acordeón con auto-colapso exclusivo
  const toggleMenu = (menuName) => {
    setActiveMenu((prev) => (prev === menuName ? null : menuName));
  };

  // Con la sidebar colapsada, el clic en un icono restaura el panel y abre esa sección
  const handleGroupClick = (menuName) => {
    if (collapsed) {
      if (onToggleCollapsed) onToggleCollapsed();
      setActiveMenu(menuName);
      return;
    }
    toggleMenu(menuName);
  };

  // Determinar si una ruta está activa
  const isPathActive = (path) => {
    if (path === '/' && location.pathname === '/') return true;
    if (path !== '/' && (location.pathname === path || location.pathname.startsWith(path + '/'))) {
      return true;
    }
    return false;
  };

  // Apertura contextual del acordeón según la ruta actual
  useEffect(() => {
    const path = location.pathname;

    if (path.startsWith('/equipment/maintenance')) {
      setActiveMenu('maintenance');
    } else if (path.startsWith('/operaciones')) {
      setActiveMenu('operaciones');
    } else if (path.startsWith('/equipment')) {
      setActiveMenu('equipment');
    } else if (path.startsWith('/assignments')) {
      setActiveMenu('assignments');
    } else if (path.startsWith('/tasks') || path.startsWith('/chat')) {
      setActiveMenu('tools');
    }
  }, [location.pathname]);

  // Manejador centralizado para el cierre de sesión limpio (con confirmación previa)
  const handleLogoutClick = async () => {
    const result = await Swal.fire({
      icon: 'question',
      title: '¿Cerrar sesión?',
      text: 'Tu sesión actual se cerrará y volverás a la pantalla de inicio de sesión.',
      showCancelButton: true,
      confirmButtonText: 'Sí, cerrar sesión',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#EB464B',
      cancelButtonColor: '#890000',
      reverseButtons: true,
      footer: '<h6>Gestión Manager Activos</h6>',
    });

    // Cancelar, Esc o clic fuera: la sesión se mantiene intacta
    if (!result.isConfirmed) return;

    try {
      cerrarSesionSocket(); // Avisamos al servidor que el usuario cerró sesión
    } catch (error) {
      console.error('No se pudo notificar el cierre de sesión al socket:', error);
    }

    if (onLogout) {
      onLogout(); // La sesión se cierra pase lo que pase con el socket
    }
  };

  const equipmentActive =
    isPathActive('/equipment') &&
    !location.pathname.startsWith('/equipment/maintenance');
  const maintenanceActive = location.pathname.startsWith(
    '/equipment/maintenance'
  );

  return (
    <div className={`Sidebar${collapsed ? ' Sidebar--collapsed' : ''}`} id="app-sidebar">
      <div className="Sidebar__contentLogo flex">
        <img src={logo} alt="Logo" />
      </div>

      {/* MENÚ AUXILIAR */}
      <div className="menuAux">
        {puedeTools && (
          <span className={`menuAux__item ${isPathActive('/chat') ? 'menuAux__item--active' : ''}`} style={{ position: 'relative' }}>
            <Link to="/chat" onClick={() => limpiarContadorGlobal()}>
              <img src={chat} alt="chat" />
              {totalNoLeidos > 0 && <SidebarBadge>{totalNoLeidos}</SidebarBadge>}
            </Link>
          </span>
        )}

        <span className={`menuAux__item ${isPathActive('/') ? 'menuAux__item--active' : ''}`}>
          <Link to="/">
            <img src={home} alt="home" />
          </Link>
        </span>

        {puedeTools && (
          <span className={`menuAux__item ${isPathActive('/tasks') ? 'menuAux__item--active' : ''}`}>
            <Link to="/tasks">
              <img src={task} alt="task" />
            </Link>
          </span>
        )}

        <span
          className="menuAux__item"
          onClick={handleLogoutClick}
          style={{ cursor: 'pointer' }}
          title="Cerrar Sesión"
        >
          <img src={logOut} alt="Cerrar sesión" />
        </span>
      </div>

      {/* MENÚ PRINCIPAL */}
      <nav className="nav">
        <ul className="list">
          {/* EQUIPMENT — opción madre del sistema */}
          <li className="list__item list__item--click">
            <div
              className={`list__buttom list__buttom--click ${activeMenu === 'equipment' ? 'arrow' : ''}`}
              onClick={() => handleGroupClick('equipment')}
            >
              <img src={layerPlus} alt="equipment" className="list__img" />
              <span className={`nav__link ${equipmentActive ? 'nav__link--active' : ''}`}>
                Equipment
              </span>
              <img src={arrow} alt="item1" className="list__arrow" />
            </div>

            <ul className={`list__show ${activeMenu === 'equipment' ? 'list__show--open' : ''}`}>
              <li className="list__inside">
                <Link
                  to="/equipment"
                  className={`nav__link nav__link--inside ${location.pathname === '/equipment' ? 'nav__link--active' : ''}`}
                >
                  Inventory
                </Link>
              </li>

              <li className="list__inside">
                <Link
                  to="/equipment/new"
                  className={`nav__link nav__link--inside ${isPathActive('/equipment/new') ? 'nav__link--active' : ''}`}
                >
                  New Equipment
                </Link>
              </li>

              <li className="list__inside">
                <Link
                  to="/equipment/catalogs"
                  className={`nav__link nav__link--inside ${isPathActive('/equipment/catalogs') ? 'nav__link--active' : ''}`}
                >
                  Catalogs
                </Link>
              </li>
            </ul>
          </li>

          {/* MAINTENANCE — menú principal con sus dos frentes */}
          <li className="list__item list__item--click">
            <div
              className={`list__buttom list__buttom--click ${
                activeMenu === 'maintenance' ? 'arrow' : ''
              }`}
              onClick={() => handleGroupClick('maintenance')}
            >
              <img src={gear} alt="maintenance" className="list__img" />
              <span
                className={`nav__link ${
                  maintenanceActive ? 'nav__link--active' : ''
                }`}
              >
                Maintenance
              </span>
              <img src={arrow} alt="item1" className="list__arrow" />
            </div>

            <ul
              className={`list__show ${
                activeMenu === 'maintenance' ? 'list__show--open' : ''
              }`}
            >
              <li className="list__inside">
                <Link
                  to="/equipment/maintenance/activos"
                  className={`nav__link nav__link--inside ${
                    isPathActive('/equipment/maintenance/activos')
                      ? 'nav__link--active'
                      : ''
                  }`}
                >
                  Activos
                </Link>
              </li>
              <li className="list__inside">
                <Link
                  to="/equipment/maintenance/monitoring"
                  className={`nav__link nav__link--inside ${
                    isPathActive('/equipment/maintenance/monitoring')
                      ? 'nav__link--active'
                      : ''
                  }`}
                >
                  Monitoring
                </Link>
              </li>
            </ul>
          </li>

          {/* ASSIGNMENTS — carga y descarga de equipos del almacén */}
          {puedeAssignments && (
            <li className="list__item list__item--click">
              <div
                className={`list__buttom list__buttom--click ${
                  activeMenu === 'assignments' ? 'arrow' : ''
                }`}
                onClick={() => handleGroupClick('assignments')}
              >
                <img src={employee} alt="assignments" className="list__img" />
                <span
                  className={`nav__link ${
                    isPathActive('/assignments') ? 'nav__link--active' : ''
                  }`}
                >
                  Assignments
                </span>
                <img src={arrow} alt="item1" className="list__arrow" />
              </div>

              <ul
                className={`list__show ${
                  activeMenu === 'assignments' ? 'list__show--open' : ''
                }`}
              >
                <li className="list__inside">
                  <Link
                    to="/assignments"
                    className={`nav__link nav__link--inside ${
                      location.pathname === '/assignments'
                        ? 'nav__link--active'
                        : ''
                    }`}
                  >
                    Current
                  </Link>
                </li>

                <li className="list__inside">
                  <Link
                    to="/assignments/new"
                    className={`nav__link nav__link--inside ${
                      isPathActive('/assignments/new')
                        ? 'nav__link--active'
                        : ''
                    }`}
                  >
                    New
                  </Link>
                </li>

                <li className="list__inside">
                  <Link
                    to="/assignments/cases"
                    className={`nav__link nav__link--inside ${
                      isPathActive('/assignments/cases')
                        ? 'nav__link--active'
                        : ''
                    }`}
                  >
                    Cases
                  </Link>
                </li>
              </ul>
            </li>
          )}

          {/* OPERACIONES — pendientes, turno y acta de entrega */}
          {puedeAssignments && (
            <li className="list__item list__item--click">
              <div
                className={`list__buttom list__buttom--click ${
                  activeMenu === 'operaciones' ? 'arrow' : ''
                }`}
                onClick={() => handleGroupClick('operaciones')}
              >
                <img src={inquiries} alt="operaciones" className="list__img" />
                <span
                  className={`nav__link ${
                    isPathActive('/operaciones') ? 'nav__link--active' : ''
                  }`}
                >
                  Operaciones
                  {pendientesCriticos > 0 && (
                    <ToolBadge className="nav__badge--alerta">
                      {pendientesCriticos}
                    </ToolBadge>
                  )}
                </span>
                <img src={arrow} alt="item1" className="list__arrow" />
              </div>

              <ul
                className={`list__show ${
                  activeMenu === 'operaciones' ? 'list__show--open' : ''
                }`}
              >
                <li className="list__inside">
                  <Link
                    to="/operaciones"
                    className={`nav__link nav__link--inside ${
                      location.pathname === '/operaciones'
                        ? 'nav__link--active'
                        : ''
                    }`}
                  >
                    Mi turno
                  </Link>
                </li>
              </ul>
            </li>
          )}

          {/* TOOLS — notas personales y chat (solo Almacenista) */}
          {puedeTools && (
            <li className="list__item list__item--click">
              <div
                className={`list__buttom list__buttom--click ${activeMenu === 'tools' ? 'arrow' : ''}`}
                onClick={() => handleGroupClick('tools')}
              >
                <img src={tools2} alt="tools" className="list__img" />
                <span
                  className={`nav__link ${['/tasks', '/chat'].includes(location.pathname) ? 'nav__link--active' : ''}`}
                >
                  Tools
                </span>
                <img src={arrow} alt="item1" className="list__arrow" />
              </div>

              <ul className={`list__show ${activeMenu === 'tools' ? 'list__show--open' : ''}`}>
                <li className="list__inside">
                  <Link
                    to="/tasks"
                    className={`nav__link nav__link--inside ${isPathActive('/tasks') ? 'nav__link--active' : ''}`}
                  >
                    Tasks
                  </Link>
                </li>

                <li className="list__inside" style={{ position: 'relative' }}>
                  <Link
                    to="/chat"
                    className={`nav__link nav__link--inside ${isPathActive('/chat') ? 'nav__link--active' : ''}`}
                    onClick={() => limpiarContadorGlobal()}
                  >
                    Chat
                    {totalNoLeidos > 0 && <ToolBadge>{totalNoLeidos}</ToolBadge>}
                  </Link>
                </li>
              </ul>
            </li>
          )}

          {/* MAIN PLANNER — consulta de solo lectura del día actual.
              Va al final del menú: son pantallas de consulta. */}
          <li className="list__item list__item--click">
            <div className="list__buttom list__buttom--click">
              <img src={plan} alt="main planner" className="list__img" />
              <Link
                to="/mainplanner"
                className={`nav__link nav__link--planner ${
                  isPathActive('/mainplanner') ? 'nav__link--active' : ''
                }`}
              >
                Main Planner
              </Link>
            </div>
          </li>

          <li className="list__item list__item--click">
            <div className="list__buttom list__buttom--click">
              <img src={plan} alt="main planner plus" className="list__img" />
              <Link
                to="/mainplanner-plus"
                className={`nav__link nav__link--planner ${
                  isPathActive('/mainplanner-plus') ||
                  location.pathname === '/mainplanner+'
                    ? 'nav__link--active'
                    : ''
                }`}
              >
                Main Planner +
              </Link>
            </div>
          </li>
        </ul>
      </nav>
    </div>
  );
}

// Estilizados
const SidebarBadge = styled.span`
  position: absolute;
  top: -12px;
  right: -8px;
  background-color: #EB464B;
  color: white;
  font-size: 0.95rem;
  padding: 1px 5px;
  border-radius: 50%;
  font-weight: bold;
  min-width: 22px;
  height: 22px;
  display: flex;
  justify-content: center;
  align-items: center;
  box-shadow: 0 2px 4px rgba(0,0,0,0.3);
`;

const ToolBadge = styled.span`
  background-color: #4CAF50;
  color: white;
  font-size: 0.65rem;
  padding: 2px 6px;
  border-radius: 10px;
  font-weight: bold;
  margin-left: 8px;
`;

Sidebar.propTypes = {
  onLogout: PropTypes.func,
  collapsed: PropTypes.bool,
  onToggleCollapsed: PropTypes.func,
  puedeTools: PropTypes.bool,
  puedeAssignments: PropTypes.bool,
};

export default Sidebar;
