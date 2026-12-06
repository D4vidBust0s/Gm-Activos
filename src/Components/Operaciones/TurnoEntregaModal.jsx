import { useEffect, useMemo, useState } from "react";
import PropTypes from "prop-types";
import { FiSend, FiX } from "react-icons/fi";
import { toast } from "react-hot-toast";

import { authApi } from "../../api/auth";
import { operacionesApi } from "../../api/operaciones";
import { useOperaciones } from "../../context/OperacionesContext";
import {
  refPendiente,
  resumenPendientes,
  validarEntregaTurno,
} from "../../utils/operacionesView";
import SeverityBadge from "./SeverityBadge";
import "./OperacionesModales.css";
import "./TurnoEntregaModal.css";

const aItemsActa = (pendientes) =>
  (Array.isArray(pendientes) ? pendientes : []).map((item) => ({
    refId: refPendiente(item),
    tipo: item.tipo,
    codigo: item.codigo,
    titulo: item.titulo,
    placa: item.placa,
    trabajador: item.trabajador?.nombre ?? "",
    severidad: item.severidad,
    incluido: true,
    nota: "",
  }));

/**
 * Wizard de entrega de turno: elige al entrante, revisa los pendientes que
 * hereda (puede excluirlos con nota) y escribe las observaciones generales.
 */
export default function TurnoEntregaModal({ pendientes, onClose, onCreado }) {
  const { usuario, recargar } = useOperaciones();
  const [items, setItems] = useState(() => aItemsActa(pendientes));
  const [entranteId, setEntranteId] = useState("");
  const [observaciones, setObservaciones] = useState("");
  const [almacenistas, setAlmacenistas] = useState([]);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    let vigente = true;

    authApi
      .getUsers()
      .then((usuarios) => {
        if (!vigente) return;
        const propios = String(usuario?.id ?? usuario?._id ?? "");
        setAlmacenistas(
          (Array.isArray(usuarios) ? usuarios : []).filter(
            (fila) =>
              String(fila._id ?? fila.id) !== propios &&
              /almacen/i.test(String(fila.rol ?? "")) &&
              fila.activo !== false
          )
        );
      })
      .catch(() => {
        if (vigente) setAlmacenistas([]);
      });

    return () => {
      vigente = false;
    };
  }, [usuario]);

  const resumen = useMemo(() => resumenPendientes(pendientes), [pendientes]);
  const incluidos = items.filter((item) => item.incluido).length;

  const cambiar = (refId, cambios) => {
    setItems((previos) =>
      previos.map((item) => (item.refId === refId ? { ...item, ...cambios } : item))
    );
  };

  const enviar = async (evento) => {
    evento.preventDefault();

    const validacion = validarEntregaTurno({ entranteId, items });
    if (validacion.error) {
      toast.error(validacion.error);
      return;
    }

    setEnviando(true);
    try {
      const { turno } = await operacionesApi.crearTurno({
        entranteId,
        observaciones: observaciones.trim(),
        items: items.map((item) => ({
          refId: item.refId,
          incluido: item.incluido,
          nota: item.nota,
        })),
      });

      toast.success(`Acta ${turno.codigo} creada. Entrégala firmada.`);
      recargar();
      onCreado?.(turno);
      onClose?.();
    } catch (err) {
      toast.error(err?.message || "No se pudo crear el acta");
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="operaciones-modal-overlay" role="dialog" aria-modal="true">
      <form className="operaciones-modal operaciones-modal--turno" onSubmit={enviar}>
        <header className="operaciones-modal__head">
          <div className="operaciones-modal__titulo">
            <FiSend aria-hidden="true" />
            <div>
              <h3>Entregar turno</h3>
              <p>
                {resumen.total} pendiente(s) · {resumen.criticas} crítica(s). Lo que
                quede incluido pasa al almacenista que recibe.
              </p>
            </div>
          </div>
          <button
            type="button"
            className="operaciones-modal__cerrar"
            onClick={onClose}
            aria-label="Cerrar"
          >
            <FiX />
          </button>
        </header>

        <div className="turno-entrega__campos">
          <label>
            Recibe el turno
            <select
              value={entranteId}
              onChange={(evento) => setEntranteId(evento.target.value)}
              required
            >
              <option value="">Selecciona un almacenista…</option>
              {almacenistas.map((fila) => (
                <option key={fila._id ?? fila.id} value={fila._id ?? fila.id}>
                  {`${fila.nombres ?? ""} ${fila.apellidos ?? ""}`.trim()}
                </option>
              ))}
            </select>
          </label>

          <label>
            Observaciones generales
            <textarea
              rows={2}
              value={observaciones}
              onChange={(evento) => setObservaciones(evento.target.value)}
              placeholder="Novedades del turno, acuerdos, pendientes de autorización…"
            />
          </label>
        </div>

        <div className="turno-entrega__lista">
          {items.length === 0 ? (
            <p className="turno-entrega__vacio">
              No tienes pendientes abiertos. Se registrará un acta de turno limpio.
            </p>
          ) : (
            items.map((item) => (
              <article
                key={item.refId}
                className={`turno-entrega__item ${
                  item.incluido ? "" : "turno-entrega__item--excluido"
                }`}
              >
                <div className="turno-entrega__item-head">
                  <label className="turno-entrega__check">
                    <input
                      type="checkbox"
                      checked={item.incluido}
                      onChange={(evento) =>
                        cambiar(item.refId, { incluido: evento.target.checked })
                      }
                    />
                    <span>{item.titulo || item.codigo}</span>
                  </label>
                  <SeverityBadge
                    severidad={item.severidad}
                    item={{ severidad: item.severidad }}
                  />
                </div>

                <textarea
                  rows={2}
                  className="turno-entrega__nota"
                  value={item.nota}
                  onChange={(evento) => cambiar(item.refId, { nota: evento.target.value })}
                  placeholder={
                    item.incluido
                      ? item.severidad === "critica"
                        ? "Nota obligatoria por ser crítico: qué debe hacer quien recibe"
                        : "Nota para quien recibe (opcional)"
                      : "Nota obligatoria para excluirlo del acta"
                  }
                  required={!item.incluido || item.severidad === "critica"}
                />
              </article>
            ))
          )}
        </div>

        <p className="turno-entrega__resumen">
          {incluidos} de {items.length} pendientes pasan al turno siguiente. Nada se
          cierra automáticamente: el equipo se verifica físicamente.
        </p>

        <div className="operaciones-modal__acciones">
          <button
            type="button"
            className="equipment-btn equipment-btn--ghost"
            onClick={onClose}
          >
            Cancelar
          </button>
          <button type="submit" className="equipment-btn" disabled={enviando}>
            {enviando ? "Generando acta…" : "Generar acta de entrega"}
          </button>
        </div>
      </form>
    </div>
  );
}

TurnoEntregaModal.propTypes = {
  pendientes: PropTypes.array,
  onClose: PropTypes.func,
  onCreado: PropTypes.func,
};
