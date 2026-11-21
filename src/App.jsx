import { useState, useEffect } from "react";
import { Toaster } from "react-hot-toast";
import Swal from "sweetalert2";

import Login from "./pages/Login/Login";
import MainPage from "./pages/MainPage/MainPage";
import TaskReminderProvider from "./context/TaskReminderProvider";
import { leerSesionPermitida } from "./config/access";

export default function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  // Al cargar, solo se restaura una sesión válida para el almacén.
  // Una sesión de GM Citytv (u otro rol) no sirve en GM-Activos.
  useEffect(() => {
    const usuario = leerSesionPermitida();

    if (usuario) {
      setIsLoggedIn(true);
      return;
    }

    const habiaSesion = Boolean(localStorage.getItem("userAuth"));
    localStorage.removeItem("userAuth");

    if (habiaSesion) {
      Swal.fire({
        icon: "warning",
        title: "Sesión cerrada",
        text: "La sesión guardada no tiene acceso a GM-Activos. Este sistema es exclusivo del rol Almacenista.",
        confirmButtonColor: "#890000",
      });
    }
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("userAuth");
    setIsLoggedIn(false);
  };

  return (
    <>
      {/* Un solo contenedor de avisos para todo el sistema.
          Misma posición que el login original de GM Citytv (centro superior). */}
      <Toaster position="top-center" />

      {isLoggedIn ? (
        // El proveedor conserva los recordatorios pendientes y alimenta el aviso superior
        <TaskReminderProvider>
          <MainPage onLogout={handleLogout} />
        </TaskReminderProvider>
      ) : (
        // Pantalla de Login si no hay sesión activa
        <Login onLoginSuccess={() => setIsLoggedIn(true)} />
      )}
    </>
  );
}
