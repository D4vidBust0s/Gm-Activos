import { useEffect, useState } from "react";
import PropTypes from "prop-types";
import Swal from "sweetalert2";
import { toast } from "react-hot-toast";
import { FiPlus, FiTrash2 } from "react-icons/fi";

import { assignmentsApi } from "../../api/assignments";
import {
  formatearFechaHoraAssignment,
  resumenAdicionales,
  textoAdicional,
  validarAdicional,
} from "../../utils/assignmentView";
import "./Assignments.css";

const ESTADOS_EDITABLES = ["Pendiente", "Activa"];

/**
 * Adicionales no inventariables de una Assignment: insumos o materiales que
 * solo dejan constancia de entrega. No se reservan, no se devuelven y no
 * generan mantenimiento.
 */
export default function AssignmentAdicionales({
  assignment,
  onChanged,
  readOnly = false,
}) {
  const [adicionales, setAdicionales] = useState([]);
  const [descripcion, setDescripcion] = useState("");
  const [cantidad, setCantidad] = useState("1");
  const [error, setError] = useState(null);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    setAdicionales(
      Array.isArray(assignment?.adicionales) ? assignment.adicionales : []
    );
  }, [assignment]);

  const editable =
    !readOnly &&
    Boolean(assignment) &&
    ESTADOS_EDITABLES.includes(assignment.estado) &&
    !assignment.descargaEnProceso;

  const resumen = resumenAdicionales(adicionales);

  const agregar = async (evento) => {
    evento.preventDefault();
    setError(null);

    const validacion = validarAdicional({ descripcion, cantidad });
    if (validacion.error) {
      setError(validacion.error);
      return;
    }

    setGuardando(true);
    try {
      const respuesta = await assignmentsApi.addAdicional(assignment.id, {
        descripcion: validacion.payload.descripcion,
        cantidad: validacion.payload.cantidad,
      });

      setAdicionales(
        Array.isArray(respuesta?.assignment?.adicionales)
          ? respuesta.assignment.adicionales
          : []
      );
      setDescripcion("");
      setCantidad("1");
      toast.success("Adicional registrado.");
      onChanged?.();
    } catch (err) {
      setError(err?.message || "No se pudo registrar el adicional");
    } finally {
      setGuardando(false);
    }
  };

  const quitar = async (adicional) => {
    const confirmacion = await Swal.fire({
      icon: "question",
      title: "¿Quitar este adicional?",
      text: `${textoAdicional(adicional)}. El historial conservará el registro.`,
      showCancelButton: true,
      confirmButtonText: "Sí, quitar",
      cancelButtonText: "Cancelar",
      confirmButtonColor: "#890000",
    });

    if (!confirmacion.isConfirmed) return;

    try {
      const respuesta = await assignmentsApi.removeAdicional(
        assignment.id,
        adicional.id
      );
      setAdicionales(
        Array.isArray(respuesta?.assignment?.adicionales)
          ? respuesta.assignment.adicionales
          : []
      );
      setError(null);
      toast.success("Adicional retirado.");
      onChanged?.();
    } catch (err) {
      toast.error(err?.message || "No se pudo quitar el adicional");
    }
  };

  return (
    <div className="assignment-extra">
      <div className="assignment-extra__resumen">
        <strong>
          {resumen.lineas} {resumen.lineas === 1 ? "adicional" : "adicionales"}
        </strong>
        <span>{resumen.unidades} unidades</span>
      </div>

      {editable && (
        <form className="assignment-extra__form" onSubmit={agregar}>
          <label className="assignment-field">
            Descripción (opcional)
            <input
              type="text"
              maxLength={200}
              value={descripcion}
              placeholder="Ej.: baterías, cinta, cables…"
              onChange={(evento) => setDescripcion(evento.target.value)}
            />
          </label>
          <label className="assignment-field assignment-extra__cantidad">
            Cantidad
            <input
              type="number"
              min="1"
              max="999"
              step="1"
              value={cantidad}
              onChange={(evento) => setCantidad(evento.target.value)}
            />
          </label>
          <button
            type="submit"
            className="equipment-btn equipment-btn--sm assignment-extra__add"
            disabled={guardando}
          >
            <FiPlus /> {guardando ? "Agregando…" : "Agregar"}
          </button>
        </form>
      )}

      {error && <p className="assignment-error">{error}</p>}

      {adicionales.length === 0 ? (
        <p className="assignment-muted">
          Sin adicionales registrados.
        </p>
      ) : (
        <ul className="assignment-extra__list">
          {adicionales.map((adicional) => (
            <li
              key={adicional.id}
              className="assignment-extra__row"
            >
              <div>
                <strong>
                  {adicional.descripcion || "Sin descripción"}
                </strong>
                <small>
                  {adicional.cantidad} unidades
                  {adicional.entregadoPor
                    ? ` · ${adicional.entregadoPor}`
                    : ""}
                  {adicional.entregadoEn
                    ? ` · ${formatearFechaHoraAssignment(
                        adicional.entregadoEn
                      )}`
                    : ""}
                </small>
              </div>
              {editable && (
                <button
                  type="button"
                  className="assignment-icon-btn"
                  title="Quitar adicional"
                  aria-label={`Quitar ${textoAdicional(adicional)}`}
                  onClick={() => quitar(adicional)}
                >
                  <FiTrash2 />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

AssignmentAdicionales.propTypes = {
  assignment: PropTypes.object,
  onChanged: PropTypes.func,
  readOnly: PropTypes.bool,
};
