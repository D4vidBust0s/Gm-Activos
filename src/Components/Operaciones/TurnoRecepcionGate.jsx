import { useEffect, useMemo, useRef, useState } from "react";
import PropTypes from "prop-types";
import {
  FiAlertOctagon,
  FiCheckCircle,
  FiClock,
  FiLogOut,
  FiRefreshCw,
  FiShield,
} from "react-icons/fi";
import { toast } from "react-hot-toast";

import logoGM from "../../assets/gm-manager-activos.png";
import { operacionesApi } from "../../api/operaciones";
import { useOperaciones } from "../../context/OperacionesContext";
import {
  actasPorRecibir,
  descripcionEntregaTurno,
  etiquetaEstadoTurno,
  formatearEdad,
  horasDesdeEntrega,
  resumenRecepcion,
} from "../../utils/operacionesView";
import { formatearFechaHora } from "../../utils/equipmentView";
import SeverityBadge from "./SeverityBadge";
import "./TurnoRecepcionGate.css";

const nombreCompleto = (usuario) =>
  [usuario?.nombres, usuario?.apellidos].filter(Boolean).join(" ").trim();

/**
 * Puerta de recepción obligatoria.
 *
 * Mientras existan actas de turno abiertas a nombre del usuario, el shell no es
 * utilizable. En la primera carga de la sesión ni siquiera se monta; si el acta
 * llega con la sesión abierta, se superpone al shell para conservar el trabajo
 * en curso.
 */
export default function TurnoRecepcionGate({ onLogout, children }) {
  const {
    usuario,
    turno,
    cargando,
    turnoVerificado,
    errorTurno,
    errorTurnoEstado,
    reintentarTurno,
  } = useOperaciones();

  const [accesoConcedido, setAccesoConcedido] = useState(false);
  const actas = useMemo(() => actasPorRecibir(turno), [turno]);
  const acta = actas[0] ?? null;

  useEffect(() => {
    if (turnoVerificado && actas.length === 0) setAccesoConcedido(true);
  }, [turnoVerificado, actas.length]);

  const puertaVisible = !turnoVerificado || Boolean(acta);

  // Sin scroll de fondo mientras la puerta está en pantalla.
  useEffect(() => {
    if (!puertaVisible) return undefined;

    const overflowPrevio = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflowPrevio;
    };
  }, [puertaVisible]);

  if (!turnoVerificado) {
    if (!cargando && errorTurno) {
      return (
        <PantallaEstado
          modo="error"
          mensaje={errorTurno}
          sesionInvalida={errorTurnoEstado === 401 || errorTurnoEstado === 403}
          onReintentar={reintentarTurno}
          onLogout={onLogout}
        />
      );
    }

    return <PantallaEstado modo="verificando" onLogout={onLogout} />;
  }

  // Primera carga con acta pendiente: el shell no se monta.
  if (acta && !accesoConcedido) {
    return (
      <PantallaRecepcion
        key={acta.id}
        acta={acta}
        total={actas.length}
        usuario={usuario}
        onLogout={onLogout}
      />
    );
  }

  return (
    <>
      {children}
      {acta && (
        <PantallaRecepcion
          key={acta.id}
          acta={acta}
          total={actas.length}
          usuario={usuario}
          overlay
          onLogout={onLogout}
        />
      )}
    </>
  );
}

TurnoRecepcionGate.propTypes = {
  onLogout: PropTypes.func,
  children: PropTypes.node,
};

/** Pantalla de verificación o de error de la verificación inicial. */
function PantallaEstado({ modo, mensaje, sesionInvalida, onReintentar, onLogout }) {
  const tituloRef = useRef(null);
  const esError = modo === "error";

  useEffect(() => {
    tituloRef.current?.focus();
  }, [modo, mensaje]);

  return (
    <div className="turno-recepcion turno-recepcion--estado">
      <div className="turno-recepcion__card turno-recepcion__card--estado">
        <Marca />

        <div className={`turno-recepcion__icono ${esError ? "es-error" : "es-espera"}`}>
          {esError ? <FiAlertOctagon aria-hidden="true" /> : <FiClock aria-hidden="true" />}
        </div>

        <h1 ref={tituloRef} tabIndex={-1} className="turno-recepcion__titulo">
          {esError ? "No pudimos verificar tu turno" : "Verificando tu turno…"}
        </h1>

        <p className="turno-recepcion__descripcion">
          {esError
            ? mensaje ||
              "No fue posible consultar si tienes actas de entrega pendientes. Sin esa verificación no podemos darte acceso."
            : "Estamos comprobando si tienes actas de entrega pendientes antes de darte acceso al sistema."}
        </p>

        {esError && (
          <>
            <p className="turno-recepcion__nota">
              <FiShield aria-hidden="true" /> La recepción del turno es un paso
              obligatorio: no es posible omitir esta verificación.
            </p>
            <div className="turno-recepcion__acciones">
              <button
                type="button"
                className="equipment-btn equipment-btn--ghost"
                onClick={onLogout}
              >
                <FiLogOut /> {sesionInvalida ? "Volver a iniciar sesión" : "Cerrar sesión"}
              </button>
              {!sesionInvalida && (
                <button type="button" className="equipment-btn" onClick={onReintentar}>
                  <FiRefreshCw /> Reintentar
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

PantallaEstado.propTypes = {
  modo: PropTypes.oneOf(["verificando", "error"]),
  mensaje: PropTypes.string,
  sesionInvalida: PropTypes.bool,
  onReintentar: PropTypes.func,
  onLogout: PropTypes.func,
};

/** Descripción de la entrega y formulario para recibirla. */
function PantallaRecepcion({ acta, total, usuario, overlay, onLogout }) {
  const { recargarTurno } = useOperaciones();
  const tituloRef = useRef(null);
  const [revisado, setRevisado] = useState(false);
  const [observaciones, setObservaciones] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");

  const resumen = useMemo(() => resumenRecepcion(acta), [acta]);
  const items = Array.isArray(acta?.items) ? acta.items : [];
  const incluidos = items.filter((item) => item.incluido);
  const excluidos = items.filter((item) => !item.incluido);
  const recibe = nombreCompleto(usuario) || "Tú";

  useEffect(() => {
    tituloRef.current?.focus();
  }, []);

  const recibir = async (evento) => {
    evento.preventDefault();
    if (!revisado || enviando) return;

    setEnviando(true);
    setError("");

    try {
      await operacionesApi.recibirTurno(acta.id, {
        observaciones: observaciones.trim(),
      });
      toast.success(
        acta.codigo
          ? `Turno ${acta.codigo} recibido. Los pendientes pasan a tu bandeja.`
          : "Turno recibido. Los pendientes pasan a tu bandeja."
      );
      await recargarTurno();
    } catch (err) {
      if (err?.status === 409) {
        toast("El acta ya fue recibida o anulada", { icon: "ℹ️" });
        await recargarTurno();
      } else {
        setError(err?.message || "No se pudo recibir el turno");
        toast.error(err?.message || "No se pudo recibir el turno");
      }
    } finally {
      setEnviando(false);
    }
  };

  const chips = [
    { clave: "total", etiqueta: "Pendientes", valor: resumen.total },
    { clave: "criticos", etiqueta: "Críticos", valor: resumen.criticos },
    { clave: "assignments", etiqueta: "Assignments", valor: resumen.assignments },
    { clave: "mantenimientos", etiqueta: "Mantenimientos", valor: resumen.mantenimientos },
    { clave: "seguimientos", etiqueta: "Seguimientos", valor: resumen.seguimientos },
    { clave: "casos", etiqueta: "Casos", valor: resumen.casos },
  ].filter(
    (chip) =>
      chip.clave === "total" ||
      chip.clave === "criticos" ||
      Number(chip.valor) > 0
  );

  return (
    <div
      className={`turno-recepcion ${overlay ? "turno-recepcion--overlay" : ""}`}
      id="turno-recepcion"
    >
      <div className="turno-recepcion__card">
        <header className="turno-recepcion__cabecera">
          <Marca />
          {total > 1 && (
            <span className="turno-recepcion__progreso">
              Quedan {total} actas por recibir
            </span>
          )}
        </header>

        <h1 ref={tituloRef} tabIndex={-1} className="turno-recepcion__titulo">
          Recibe el turno antes de continuar
        </h1>

        <p className="turno-recepcion__descripcion">
          {descripcionEntregaTurno(acta)}{" "}
          <strong>Hace {formatearEdad(horasDesdeEntrega(acta))}.</strong> Al
          recibir, todos los pendientes abiertos pasan a tu responsabilidad,
          incluido lo que se cree después de firmada el acta.
        </p>

        <div className="turno-recepcion__meta">
          <div>
            <span>Entrega</span>
            <strong>{acta.saliente?.nombre || "Sin registrar"}</strong>
            <small>{formatearFechaHora(acta.abiertoEn)}</small>
          </div>
          <div>
            <span>Recibe</span>
            <strong>{recibe}</strong>
            <small>Recepción obligatoria</small>
          </div>
          <div>
            <span>Acta</span>
            <strong>{acta.codigo || "—"}</strong>
            <small>{etiquetaEstadoTurno(acta.estado)}</small>
          </div>
        </div>

        {acta.observaciones && (
          <section className="turno-recepcion__bloque">
            <h2>Observaciones de quien entrega</h2>
            <p className="turno-recepcion__texto">{acta.observaciones}</p>
          </section>
        )}

        <div className="turno-recepcion__chips">
          {chips.map((chip) => (
            <span
              key={chip.clave}
              className={`turno-recepcion__chip turno-recepcion__chip--${chip.clave}`}
            >
              <strong>{chip.valor}</strong> {chip.etiqueta}
            </span>
          ))}
          {resumen.excluidos > 0 && (
            <span className="turno-recepcion__chip turno-recepcion__chip--excluidos">
              <strong>{resumen.excluidos}</strong> excluido(s) del acta
            </span>
          )}
        </div>

        <section className="turno-recepcion__bloque">
          <h2>Pendientes que recibes ({incluidos.length})</h2>

          {incluidos.length === 0 ? (
            <p className="turno-recepcion__vacio">
              El acta no tiene pendientes detallados. Aun así debes recibirla para
              continuar.
            </p>
          ) : (
            <div className="turno-recepcion__lista">
              {incluidos.map((item) => (
                <article
                  key={item.id || `${item.tipo}-${item.refId || item.codigo}`}
                  className="turno-recepcion__item"
                >
                  <div className="turno-recepcion__item-head">
                    <div>
                      <strong>{item.titulo || item.codigo || "Pendiente"}</strong>
                      <small>
                        {[
                          item.tipo,
                          item.codigo ? `Código ${item.codigo}` : "",
                          item.placa,
                          item.trabajador,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </small>
                    </div>
                    <SeverityBadge severidad={item.severidadAlAbrir} />
                  </div>
                  {item.nota && (
                    <p className="turno-recepcion__nota">
                      <strong>Nota de quien entrega:</strong> {item.nota}
                    </p>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>

        {excluidos.length > 0 && (
          <details className="turno-recepcion__excluidos">
            <summary>
              {excluidos.length} ítem(s) excluido(s) del acta · se traspasan
              igualmente si siguen abiertos
            </summary>
            <ul>
              {excluidos.map((item) => (
                <li key={item.id || `${item.tipo}-${item.refId || item.codigo}`}>
                  <strong>{item.titulo || item.codigo || "Pendiente"}</strong>
                  <span>{item.tipo}</span>
                  {item.nota && <small>{item.nota}</small>}
                </li>
              ))}
            </ul>
          </details>
        )}

        <form className="turno-recepcion__form" onSubmit={recibir}>
          <label className="turno-recepcion__check">
            <input
              type="checkbox"
              checked={revisado}
              onChange={(evento) => setRevisado(evento.target.checked)}
              required
            />
            <span>
              Revisé el acta y recibo los pendientes descritos. Entiendo que
              pasan a mi responsabilidad al confirmar.
            </span>
          </label>

          <label className="turno-recepcion__campo">
            Observaciones de recepción (opcional)
            <textarea
              rows={3}
              value={observaciones}
              onChange={(evento) => setObservaciones(evento.target.value)}
              placeholder="Novedades al recibir, acuerdos con quien entrega, faltantes…"
            />
          </label>

          {error && (
            <p className="turno-recepcion__error" role="alert" aria-live="polite">
              {error}
            </p>
          )}

          <div className="turno-recepcion__acciones">
            <button
              type="button"
              className="equipment-btn equipment-btn--ghost"
              onClick={onLogout}
            >
              <FiLogOut /> Cerrar sesión
            </button>
            <button
              type="submit"
              className="equipment-btn"
              disabled={!revisado || enviando}
            >
              <FiCheckCircle />{" "}
              {enviando ? "Recibiendo…" : "Recibir turno y continuar"}
            </button>
          </div>

          <p className="turno-recepcion__pie">
            La recepción es obligatoria: el sistema no permite continuar sin ella.
          </p>
        </form>
      </div>
    </div>
  );
}

PantallaRecepcion.propTypes = {
  acta: PropTypes.object.isRequired,
  total: PropTypes.number,
  usuario: PropTypes.object,
  overlay: PropTypes.bool,
  onLogout: PropTypes.func,
};

/** Marca corporativa de la pantalla. */
function Marca() {
  return (
    <div className="turno-recepcion__marca">
      <img src={logoGM} alt="GM-Activos" />
      <div>
        <span>GM-Activos</span>
        <small>Acceso al sistema</small>
      </div>
    </div>
  );
}
