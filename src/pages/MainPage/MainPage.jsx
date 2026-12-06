import './MainPage.css';
import { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import PropTypes from "prop-types";

/* Componentes del shell */
import Sidebar from '../../Components/Sidebar-Section/Sidebar';
import Top from '../../Components/Body-Section/Top/Top';
import Footer from '../../Components/Body-Section/Footer/Footer';
import { puedeUsarHerramientas } from '../../config/access';

/* Páginas */
import Chat from '../../pages/Chat/ChatPage';
import Dashboard from '../../pages/Dasboard/DashboardPage';
import Tasks from '../../pages/Tasks/Task';
import EquipmentInventory from '../../pages/Equipment/EquipmentInventory';
import EquipmentNew from '../../pages/Equipment/EquipmentNew';
import EquipmentMaintenance from '../../pages/Equipment/EquipmentMaintenance';
import EquipmentMaintenanceActivos from '../../pages/Equipment/EquipmentMaintenanceActivos';
import EquipmentMaintenanceMonitoring from '../../pages/Equipment/EquipmentMaintenanceMonitoring';
import EquipmentCatalogs from '../../pages/Equipment/EquipmentCatalogs';
import AssignmentsList from '../../pages/Assignments/AssignmentsList';
import NewAssignment from '../../pages/Assignments/NewAssignment';
import AssignmentCases from '../../pages/Assignments/AssignmentCases';
import OperacionesPage from '../../pages/Operaciones/OperacionesPage';
import PlannerReadOnlyPage from '../../pages/MainPlanner/PlannerReadOnlyPage';
import GroupNoveltiesPage from '../../pages/GroupNovelties/GroupNoveltiesPage';
import NotFound from '../../pages/NotFound/NotFoundPage';
import RequerimientoAprobadoWatcher from '../../Components/Operaciones/RequerimientoAprobadoWatcher';

/* Contextos */
import { ChatProvider } from '../../context/ChatContext';
import OperacionesProvider from '../../context/OperacionesProvider';
import TurnoRecepcionGate from '../../Components/Operaciones/TurnoRecepcionGate';

/**
 * Shell de GM-Activos.
 *
 * Conserva la misma estructura visual de GM Citytv (sidebar + content + top +
 * footer de novedades), pero las rutas son las de este sistema: Equipment,
 * Tools (Tasks/Chat) y Home.
 */
function MainPage({ onLogout }) {

  const [usuario] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('userAuth') || 'null');
    } catch {
      return null;
    }
  });
  const puedeTools = puedeUsarHerramientas(usuario);

  /* Estado de la sidebar: expandida (15%) o colapsada como riel de iconos */
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem('sidebarCollapsed') === 'true';
    } catch {
      /* Almacenamiento no disponible: se usa el valor por defecto */
      return false;
    }
  });

  // Alterna entre la sidebar completa y el riel de iconos
  const handleToggleSidebar = () => setSidebarCollapsed((prev) => !prev);

  /* Guarda la preferencia de la sidebar para conservarla entre sesiones */
  useEffect(() => {
    try {
      localStorage.setItem('sidebarCollapsed', String(sidebarCollapsed));
    } catch {
      /* Sin persistencia: el estado sigue funcionando en memoria */
    }
  }, [sidebarCollapsed]);

  return (
    <ChatProvider>
      <OperacionesProvider>
        {/* Recepción obligatoria: sin recibir el turno no se monta el shell */}
        <TurnoRecepcionGate onLogout={onLogout}>
          <BrowserRouter>
          <div className={`Container${sidebarCollapsed ? ' Container--sidebar-collapsed' : ''}`}>
            <Sidebar
              onLogout={onLogout}
              collapsed={sidebarCollapsed}
              onToggleCollapsed={handleToggleSidebar}
              puedeTools={puedeTools}
              puedeAssignments={puedeTools}
            />
            <div className="content">
              <Top sidebarCollapsed={sidebarCollapsed} onToggleSidebar={handleToggleSidebar} />
              <Footer />
              <Routes>
                <Route path="/" element={<Dashboard />} />
                <Route
                  path="/chat"
                  element={puedeTools ? <Chat /> : <Navigate to="/equipment" replace />}
                />
                <Route
                  path="/tasks"
                  element={puedeTools ? <Tasks /> : <Navigate to="/equipment" replace />}
                />
                <Route path="/equipment" element={<EquipmentInventory />} />
                <Route path="/equipment/new" element={<EquipmentNew />} />
                <Route path="/equipment/catalogs" element={<EquipmentCatalogs />} />
                <Route
                  path="/mainplanner"
                  element={<PlannerReadOnlyPage variante="mainplanner" />}
                />
                <Route
                  path="/mainplanner-plus"
                  element={<PlannerReadOnlyPage variante="mainplanner-plus" />}
                />
                <Route
                  path="/mainplanner+"
                  element={<PlannerReadOnlyPage variante="mainplanner-plus" />}
                />
                <Route
                  path="/equipment/maintenance/activos"
                  element={<EquipmentMaintenanceActivos />}
                />
                <Route
                  path="/equipment/maintenance/monitoring"
                  element={<EquipmentMaintenanceMonitoring />}
                />
                <Route path="/equipment/maintenance" element={<EquipmentMaintenance />} />
                <Route
                  path="/assignments"
                  element={puedeTools ? <AssignmentsList /> : <Navigate to="/equipment" replace />}
                />
                <Route
                  path="/assignments/new"
                  element={puedeTools ? <NewAssignment /> : <Navigate to="/equipment" replace />}
                />
                <Route
                  path="/assignments/cases"
                  element={puedeTools ? <AssignmentCases /> : <Navigate to="/equipment" replace />}
                />
                <Route
                  path="/operaciones"
                  element={puedeTools ? <OperacionesPage /> : <Navigate to="/equipment" replace />}
                />
                <Route path="/group-novelties/:id/*" element={<GroupNoveltiesPage />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </div>
          </div>
          <RequerimientoAprobadoWatcher />
        </BrowserRouter>
        </TurnoRecepcionGate>
      </OperacionesProvider>
    </ChatProvider>
  );
}

export default MainPage;

MainPage.propTypes = {
  onLogout: PropTypes.func,
};
