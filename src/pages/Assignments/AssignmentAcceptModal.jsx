import { useEffect, useMemo, useState } from "react";
import PropTypes from "prop-types";
import { toast } from "react-hot-toast";
import {
  FiAlertTriangle,
  FiCheck,
  FiClock,
  FiKey,
  FiSmartphone,
  FiUserCheck,
  FiX,
} from "react-icons/fi";

import { assignmentsApi } from "../../api/assignments";
import { useOperaciones } from "../../context/OperacionesContext";
import {
  PIN_POR_DEFECTO,
  pluralizar,
  validarFormularioAceptacion,
} from "../../utils/assignmentView";
import AssignmentAdicionales from "./AssignmentAdicionales";
import EquipmentThumb from "./EquipmentThumb";
import "./Assignments.css";

const METODOS = [
  {
    id: "almacenista",
    titulo: "Recibe el almacenista",
    descripcion: "La entrega queda registrada con el nombre de tu sesión.",
    icono: <FiUserCheck />,
  },
  {
    id: "cedula_pin",
    titulo: "Cédula + PIN del trabajador",
    descripcion: "El trabajador recibe con su cédula y su PIN de 4 dígitos.",
    icono: <FiKey />,
  },
  {
    id: "app",
    titulo: "App móvil",
    descripcion: "Aceptación desde el dispositivo del trabajador.",
    icono: <FiSmartphone />,
  },
];

/**
 * Confirmación de entrega (carga) de una Assignment.
 *
 * La recepción se puede registrar a nombre del almacenista de la sesión o del
 * trabajador con su cédula y PIN. La aceptación desde la app móvil queda
 * pendiente de vincularse.
 */
export default function AssignmentAcceptModal({
  assignment,
  onClose,
  onDone,
  onChanged,
}) {
  const { usuario } = useOperaciones();
  const [config, setConfig] = useState(null);
  const [metodo, setMetodo] = useState("almacenista");
  const [cedula, setCedula] = useState("");
  const [pin, setPin] = useState("");
  const [revisado, setRevisado] = useState(false);
  const [error, setError] = useState(null);
  const [intentosRestantes, setIntentosRestantes] = useState(null);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    let activo = true;
    assignmentsApi
      .getConfig()
      .then((data) => {
        if (activo) setConfig(data);
      })
      .catch(() => {
        if (activo) setConfig(null);
      });

    return () => {
      activo = false;
    };
  }, []);

  const equipos = useMemo(
    () => (Array.isArray(assignment?.equipos) ? assignment.equipos : []),
    [assignment]
  );

  const tieneEntregados = equipos.some(
    (equipo) => equipo.estado === "Entregado"
  );

  const nombreAlmacenista =
    [usuario?.nombres, usuario?.apellidos].filter(Boolean).join(" ").trim() ||
    usuario?.nombre ||
    usuario?.usuario ||
    "el almacenista de la sesión";

  const appDisponible = Boolean(
    config?.metodos?.find((item) => item.id === "app")?.disponible
  );

  const elegirMetodo = (nuevoMetodo) => {
    setMetodo(nuevoMetodo);
    setError(null);
  };

  const confirmar = async (evento) => {
    evento.preventDefault();
    setError(null);

    const validacion = validarFormularioAceptacion({
      metodo,
      cedula,
      pin,
      revisadoFisicamente: revisado,
    });

    if (validacion.error) {
      setError(validacion.error);
      return;
    }

    setGuardando(true);
    try {
      await assignmentsApi.accept(assignment.id, validacion.payload);
      toast.success(
        metodo === "cedula_pin"
          ? "Entrega recibida por el trabajador con cédula y PIN."
          : "Entrega registrada a nombre del almacenista."
      );
      onDone?.();
    } catch (err) {
      setError(err?.message || "No se pudo confirmar la entrega");
      setIntentosRestantes(err?.response?.data?.intentosRestantes ?? null);
    } finally {
      setGuardando(false);
    }
  };

  if (!assignment) return null;

  return (
    <div className="assignment-modal-overlay" role="dialog" aria-modal="true">
      <div className="assignment-modal assignment-modal--accept">
        <header className="assignment-modal__head">
          <div>
            <h3>Confirmar entrega</h3>
            <p>
              {assignment.codigo} ·{" "}
              {assignment.trabajadorNombre || assignment.trabajador?.nombre}
            </p>
          </div>
          <button
            type="button"
            className="assignment-icon-btn"
            onClick={onClose}
            title="Cerrar"
            aria-label="Cerrar"
          >
            <FiX />
          </button>
        </header>

        <div className="assignment-modal__body">
          <div className="assignment-equipment-summary">
            <strong>{pluralizar(equipos.length, "equipo", "equipos")}</strong>
            {equipos.length === 0 ? (
              <span className="assignment-muted">
                La Assignment no tiene equipos registrados.
              </span>
            ) : (
              <ul className="assignment-accept-equipment">
                {equipos.map((equipo, indice) => (
                  <li key={equipo.id || equipo.equipoId || `equipo-${indice}`}>
                    <EquipmentThumb equipo={equipo} />
                    <span className="assignment-accept-equipment__info">
                      <strong>{equipo.placa || "Equipo"}</strong>
                      <small>
                        {equipo.descripcion ||
                          equipo.categoria ||
                          "Sin descripción registrada"}
                      </small>
                    </span>
                    {equipo.adicional && (
                      <span className="assignment-chip assignment-chip--adicional">
                        Adicional
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <section className="assignment-section">
            <h4>Adicionales no inventariables</h4>
            <p className="assignment-muted">
              Insumos o materiales que no pertenecen al inventario. No se
              devuelven ni requieren mantenimiento; solo quedan como constancia.
            </p>
            <AssignmentAdicionales
              assignment={assignment}
              onChanged={onChanged}
            />
          </section>

          {tieneEntregados && (
            <p className="assignment-warning">
              <FiAlertTriangle /> La Assignment se reabrió porque se agregaron
              equipos. Confirma de nuevo la entrega completa.
            </p>
          )}

          <label className="assignment-check">
            <input
              type="checkbox"
              checked={revisado}
              onChange={(evento) => setRevisado(evento.target.checked)}
            />
            <span>
              El trabajador revisó físicamente los equipos y los adicionales,
              los recibió a conformidad y asume su responsabilidad.
            </span>
          </label>

          <div
            className="assignment-method-list"
            role="radiogroup"
            aria-label="¿Quién recibe los equipos?"
          >
            {METODOS.map((opcion) => {
              const deshabilitado =
                opcion.id === "app" && !appDisponible;
              const activo = metodo === opcion.id;

              return (
                <label
                  key={opcion.id}
                  className={`assignment-method-card ${
                    activo ? "is-active" : ""
                  } ${deshabilitado ? "is-disabled" : ""}`}
                >
                  <input
                    type="radio"
                    name="metodo-aceptacion"
                    value={opcion.id}
                    checked={activo}
                    disabled={deshabilitado}
                    onChange={() => elegirMetodo(opcion.id)}
                  />
                  <span className="assignment-method-card__icon">
                    {opcion.icono}
                  </span>
                  <span className="assignment-method-card__body">
                    <span className="assignment-method-card__title">
                      {opcion.titulo}
                      {deshabilitado && (
                        <span className="assignment-tag assignment-tag--pending">
                          Pendiente
                        </span>
                      )}
                    </span>
                    <span className="assignment-method-card__desc">
                      {opcion.descripcion}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>

          {metodo === "almacenista" && (
            <p className="assignment-muted">
              Quedará registrado como receptor:{" "}
              <strong>{nombreAlmacenista}</strong>.
            </p>
          )}

          {metodo === "cedula_pin" && (
            <div className="assignment-credential-grid">
              <label className="assignment-credential-field">
                <span>Cédula del trabajador</span>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  className="assignment-cedula-input"
                  placeholder="Número de cédula"
                  value={cedula}
                  onChange={(evento) => setCedula(evento.target.value)}
                  autoFocus
                />
              </label>

              <label className="assignment-credential-field">
                <span>PIN de 4 dígitos</span>
                <input
                  type="password"
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={4}
                  className="assignment-pin-input"
                  placeholder="••••"
                  value={pin}
                  onChange={(evento) => setPin(evento.target.value)}
                />
                <small>PIN inicial: {PIN_POR_DEFECTO}</small>
              </label>
            </div>
          )}

          {error && <p className="assignment-error">{error}</p>}
          {intentosRestantes !== null && intentosRestantes !== undefined && (
            <p className="assignment-muted">
              Intentos restantes: {intentosRestantes}
            </p>
          )}

          <div className="assignment-modal__note">
            <FiClock />
            <span>
              La app móvil aún no está vinculada. Mientras tanto, la recepción
              puede quedar a nombre del almacenista o validarse con la cédula y
              el PIN del trabajador.
            </span>
          </div>
        </div>

        <footer className="assignment-modal__actions">
          <button
            type="button"
            className="equipment-btn equipment-btn--ghost"
            onClick={onClose}
            disabled={guardando}
          >
            Cancelar
          </button>
          <button
            type="button"
            className="equipment-btn"
            onClick={confirmar}
            disabled={guardando}
          >
            <FiCheck /> {guardando ? "Confirmando…" : "Confirmar entrega"}
          </button>
        </footer>
      </div>
    </div>
  );
}

AssignmentAcceptModal.propTypes = {
  assignment: PropTypes.object,
  onClose: PropTypes.func,
  onDone: PropTypes.func,
  onChanged: PropTypes.func,
};
