import { useState, useRef } from "react";
import PropTypes from "prop-types";
import "./Login.css";
import Swal from "sweetalert2";

import GM from "../../assets/GM.png";
import logoGM from "../../assets/gm-manager-activos.png";
import { authApi } from "../../api/auth";
import { esRolGestor, usuarioPermitido, ROL_CANONICO } from "../../config/access";

export default function Login({ onLoginSuccess }) {
  const [showForm, setShowForm] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const userRef = useRef();
  const passwordRef = useRef();

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    const usuario = userRef.current.value.trim();
    const password = passwordRef.current.value.trim();

    if (!usuario || !password) {
      Swal.fire({
        icon: "warning",
        title: "Campos incompletos",
        text: "Por favor completa todos los campos",
        confirmButtonColor: "#890000",
      });
      return;
    }

    setEnviando(true);

    try {
      const data = await authApi.login(usuario, password);
      const user = data?.user;

      // Puerta de GM-Activos: exclusivo del almacén.
      if (!usuarioPermitido(user)) {
        await Swal.fire({
          icon: "error",
          title: "Acceso restringido",
          text: esRolGestor(user)
            ? `El rol ${user?.rol} pertenece a GM Citytv. GM-Activos es exclusivo del rol ${ROL_CANONICO}.`
            : `GM-Activos es exclusivo del rol ${ROL_CANONICO}.`,
          confirmButtonColor: "#890000",
        });
        return;
      }

      localStorage.setItem("userAuth", JSON.stringify(user));

      const nombre = [user?.nombres, user?.apellidos].filter(Boolean).join(" ");

      await Swal.fire({
        icon: "success",
        title: "¡Bienvenido a GM-Activos!",
        text: nombre ? `Hola, ${nombre}` : undefined,
        timer: 1600,
        timerProgressBar: true,
        showConfirmButton: false,
      });

      onLoginSuccess();
    } catch (error) {
      Swal.fire({
        icon: "error",
        title: "No se pudo iniciar sesión",
        text: error?.message || "Credenciales inválidas",
        confirmButtonColor: "#890000",
      });
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="login-container">
      {/* SECCIÓN SUPERIOR: BIENVENIDA */}
      <div className={`welcome-section ${showForm ? "hidden" : "visible"}`}>
        <div className="welcome-logo-box">
          <img src={logoGM} className="logo" alt="GM-Activos" />
        </div>
        <button className="btn-login-main" onClick={() => setShowForm(true)}>
          LOGIN
        </button>
        
      </div>

      {/* SECCIÓN INFERIOR: FORMULARIO (Se revela al hacer clic) */}
      <div className={`form-card-section ${showForm ? "show" : ""}`}>
        <div className="login-card">
          <div className="card-header-logo">
            <img src={GM} alt="Gestión Manager" />
          </div>

          <form onSubmit={handleLoginSubmit} className="formMain">
            <div className="input-group-login">
              <label>User</label>
              <input type="text" ref={userRef} className="input-login-field" />
            </div>

            <div className="input-group-login">
              <label>Password</label>
              <input type="password" ref={passwordRef} className="input-login-field" />
            </div>

            <div className="card-footer-icons">
              <span className="icon-info">ℹ️</span>
              <span className="icon-lock">🔒</span>
            </div>

            <button type="submit" className="btn-login-submit" disabled={enviando}>
              {enviando ? "VALIDANDO..." : "LOGIN"}
            </button>

            <p className="login-access-note login-access-note--card">
              Acceso exclusivo del rol {ROL_CANONICO}
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}

Login.propTypes = {
  onLoginSuccess: PropTypes.func,
};
