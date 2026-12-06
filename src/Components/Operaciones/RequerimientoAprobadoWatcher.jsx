import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import PropTypes from "prop-types";
import {
  FiArrowRight,
  FiBell,
  FiCalendar,
  FiClock,
  FiPackage,
  FiUsers,
  FiX,
} from "react-icons/fi";

import { assignmentsApi } from "../../api/assignments";
import { imagenEquipoSrc } from "../../api/equipment";
import { useRealtimeEvent } from "../../hooks/useRealtimeEvent";
import {
  diaDeFecha,
  etiquetaDia,
  formatearNumero,
  hoyISO,
  sumarDiasISO,
} from "../../utils/dashboardView";
import { formatearDia } from "../../utils/operacionesView";
import {
  claveOrigen,
  esAprobacionRequerimiento,
  horarioOrigen,
  resumenAlerta,
} from "../../utils/requerimientoAlertas";
import "./RequerimientoAprobado.css";

const VENTANA_DUPLICADOS_MS = 90 * 1000;
const INTERVALO_RESPALDO_MS = 120000;
const MAXIMO_EN_COLA = 4;
const DIAS_VENTANA = 30;

const fechaLegible = (valor) => {
  const dia = diaDeFecha(valor);
  if (!dia) return "Sin fecha";

  const relativa = etiquetaDia(dia);
  const fecha = formatearDia(dia);
  return relativa ? `${relativa} · ${fecha}` : fecha;
};

/** Miniatura del equipo con respaldo cuando no hay imagen o falla la carga. */
function MiniaturaEquipo({ equipo }) {
  const src = equipo?.imagen ? imagenEquipoSrc(equipo, "thumb") : "";
  const [fallo, setFallo] = useState(false);

  useEffect(() => {
    setFallo(false);
  }, [src]);

  return (
    <span className="requerimiento-aviso__thumb">
      {src && !fallo ? (
        <img
          src={src}
          alt={`Equipo ${equipo?.placa || ""}`}
          loading="lazy"
          onError={() => setFallo(true)}
        />
      ) : (
        <FiPackage aria-hidden="true" />
      )}
    </span>
  );
}

MiniaturaEquipo.propTypes = {
  equipo: PropTypes.shape({
    placa: PropTypes.string,
    descripcion: PropTypes.string,
    imagen: PropTypes.object,
  }),
};

/**
 * Aviso global de Programmers/Requirements aprobados en GM Citytv.
 *
 * Escucha `programmer:changed` y `requirements:changed`; si la decisión deja el
 * origen en Aprobada/Agendado, consulta su detalle y muestra un modal encima de
 * cualquier pantalla. El sondeo de respaldo (2 min) recupera los avisos que se
 * hayan emitido mientras el socket estaba caído.
 */
export default function RequerimientoAprobadoWatcher() {
  const navigate = useNavigate();
  const [cola, setCola] = useState([]);

  const vistosRef = useRef(new Set());
  const notificadosRef = useRef(new Map());
  const sembradoRef = useRef(false);
  const solicitudRef = useRef(0);
  const dialogoRef = useRef(null);

  const cargarElegibles = useCallback(async () => {
    const hoy = hoyISO();
    const data = await assignmentsApi.getEligibleOrigins({
      desde: hoy,
      hasta: sumarDiasISO(hoy, DIAS_VENTANA),
    });

    return Array.isArray(data?.origenes) ? data.origenes : [];
  }, []);

  const notificar = useCallback(async (tipo, id) => {
    if (!tipo || !id) return;

    const clave = claveOrigen(tipo, id);
    const ahora = Date.now();
    const ultimoAviso = notificadosRef.current.get(clave) ?? 0;
    if (ahora - ultimoAviso < VENTANA_DUPLICADOS_MS) return;

    // Se marca antes de consultar: el evento y el sondeo pueden coincidir.
    notificadosRef.current.set(clave, ahora);
    vistosRef.current.add(clave);

    try {
      const detalle = await assignmentsApi.getEligibleOrigin(tipo, id);
      const resumen = resumenAlerta(detalle);

      setCola((previa) =>
        previa.length >= MAXIMO_EN_COLA
          ? previa
          : [...previa, { ...resumen, clave, recibidoEn: new Date() }]
      );
    } catch {
      // El origen dejó de ser elegible (rechazado, editado o ya asignado).
      notificadosRef.current.delete(clave);
    }
  }, []);

  const sembrar = useCallback(async () => {
    if (sembradoRef.current) return;

    const lista = await cargarElegibles();
    lista.forEach((origen) =>
      vistosRef.current.add(claveOrigen(origen.tipo, origen.id))
    );
    sembradoRef.current = true;
  }, [cargarElegibles]);

  const revisarElegibles = useCallback(async () => {
    if (!sembradoRef.current) return;

    const solicitud = solicitudRef.current + 1;
    solicitudRef.current = solicitud;

    const lista = await cargarElegibles();
    if (solicitudRef.current !== solicitud) return;

    const clavesVigentes = new Set(
      lista.map((origen) => claveOrigen(origen.tipo, origen.id))
    );
    setCola((previa) =>
      previa.filter((alerta) => clavesVigentes.has(alerta.clave))
    );

    const nuevos = lista.filter((origen) => {
      const clave = claveOrigen(origen.tipo, origen.id);
      if (vistosRef.current.has(clave)) return false;
      vistosRef.current.add(clave);
      return true;
    });

    for (const origen of nuevos) {
      await notificar(origen.tipo, origen.id);
    }
  }, [cargarElegibles, notificar]);

  useEffect(() => {
    let activo = true;

    const iniciar = async () => {
      try {
        await sembrar();
      } catch {
        /* Sin API al abrir: el intervalo reintenta la semilla */
      }
    };

    iniciar();

    const intervalo = setInterval(async () => {
      if (!activo) return;

      try {
        if (!sembradoRef.current) {
          await sembrar();
          return;
        }
        await revisarElegibles();
      } catch {
        /* Sondeo silencioso: el socket sigue siendo la vía principal */
      }
    }, INTERVALO_RESPALDO_MS);

    return () => {
      activo = false;
      clearInterval(intervalo);
    };
  }, [sembrar, revisarElegibles]);

  const manejarEvento = useCallback(
    (payload, tipo) => {
      const id = String(payload?.id ?? "");
      if (!id) return;

      const clave = claveOrigen(tipo, id);
      const estado = String(payload?.estado ?? "");
      const sigueAprobado = estado === "Aprobada" || estado === "Agendado";

      // El origen desapareció: no debe quedar un aviso que abra una pantalla
      // con un requerimiento inexistente.
      if (payload?.action === "deleted") {
        setCola((previa) => previa.filter((alerta) => alerta.clave !== clave));
        notificadosRef.current.delete(clave);
        vistosRef.current.delete(clave);
        return;
      }

      // Una edición que lo reabrió o una decisión que lo rechazó invalidan el
      // aviso que estuviera en cola.
      if (estado && !sigueAprobado) {
        setCola((previa) => previa.filter((alerta) => alerta.clave !== clave));
        return;
      }

      if (esAprobacionRequerimiento(payload)) notificar(tipo, id);
    },
    [notificar]
  );

  useRealtimeEvent("programmer:changed", (payload) =>
    manejarEvento(payload, "Programmer")
  );
  useRealtimeEvent("requirements:changed", (payload) =>
    manejarEvento(payload, "Requirement")
  );
  useRealtimeEvent("connect", () => {
    if (!sembradoRef.current) {
      sembrar().catch(() => {});
      return;
    }
    revisarElegibles().catch(() => {});
  });

  const alerta = cola[0] ?? null;

  const cerrar = useCallback(() => {
    setCola((previa) => previa.slice(1));
  }, []);

  const preparar = useCallback(() => {
    if (!alerta) return;

    const params = new URLSearchParams({
      origenTipo: alerta.tipo,
      origenId: alerta.id,
    });

    setCola((previa) => previa.slice(1));
    navigate(`/assignments/new?${params.toString()}`);
  }, [alerta, navigate]);

  // Escape cierra el aviso actual y el diálogo recibe el foco (sin activar
  // accidentalmente "Preparar entrega" con Enter).
  useEffect(() => {
    if (!alerta) return undefined;

    const alPresionar = (evento) => {
      if (evento.key === "Escape") cerrar();
    };

    document.addEventListener("keydown", alPresionar);
    const foco = setTimeout(() => dialogoRef.current?.focus(), 80);

    return () => {
      document.removeEventListener("keydown", alPresionar);
      clearTimeout(foco);
    };
  }, [alerta, cerrar]);

  if (!alerta) return null;

  const esProgrammer = alerta.tipo === "Programmer";

  return (
    <div
      className="requerimiento-aviso-overlay"
      role="presentation"
      onMouseDown={(evento) => {
        if (evento.target === evento.currentTarget) cerrar();
      }}
    >
      <section
        ref={dialogoRef}
        tabIndex={-1}
        className="requerimiento-aviso"
        role="dialog"
        aria-modal="true"
        aria-labelledby="requerimiento-aviso-titulo"
      >
        <header className="requerimiento-aviso__head">
          <span className="requerimiento-aviso__icono" aria-hidden="true">
            <FiBell />
          </span>
          <div className="requerimiento-aviso__titulo">
            <span className="requerimiento-aviso__eyebrow">
              Aprobado en GM Citytv
            </span>
            <h2 id="requerimiento-aviso-titulo">
              Nuevo {esProgrammer ? "Programmer" : "Requirement"} por alistar
            </h2>
          </div>
          <button
            type="button"
            className="requerimiento-aviso__cerrar"
            onClick={cerrar}
            aria-label="Cerrar aviso"
            title="Cerrar aviso"
          >
            <FiX aria-hidden="true" />
          </button>
        </header>

        <div className="requerimiento-aviso__cuerpo">
          <div className="requerimiento-aviso__codigo">
            <span
              className={`requerimiento-aviso__tipo ${
                esProgrammer ? "is-programmer" : "is-requirement"
              }`}
            >
              {alerta.tipo}
            </span>
            <strong>{alerta.codigo}</strong>
            {alerta.estado && (
              <span className="requerimiento-aviso__estado">
                {alerta.estado}
              </span>
            )}
          </div>

          <p className="requerimiento-aviso__nombre">{alerta.nombre}</p>

          <dl className="requerimiento-aviso__datos">
            <div>
              <dt>
                <FiCalendar aria-hidden="true" /> Fecha
              </dt>
              <dd>{fechaLegible(alerta.fecha)}</dd>
            </div>
            <div>
              <dt>
                <FiClock aria-hidden="true" /> Horario
              </dt>
              <dd>{horarioOrigen(alerta.horaInicio, alerta.horaFin)}</dd>
            </div>
            <div>
              <dt>
                <FiUsers aria-hidden="true" /> Personal
              </dt>
              <dd>{formatearNumero(alerta.personal)}</dd>
            </div>
            <div>
              <dt>
                <FiPackage aria-hidden="true" /> Equipos
              </dt>
              <dd>{formatearNumero(alerta.equipos)}</dd>
            </div>
          </dl>

          {alerta.equiposDetalle.length > 0 && (
            <div className="requerimiento-aviso__equipos">
              <span className="requerimiento-aviso__seccion">
                Equipos solicitados
              </span>
              <ul>
                {alerta.equiposDetalle.map((equipo) => (
                  <li key={equipo.id || equipo.placa}>
                    <MiniaturaEquipo equipo={equipo} />
                    <div>
                      <strong>{equipo.placa || "Sin placa"}</strong>
                      <small>{equipo.descripcion || "Sin descripción"}</small>
                    </div>
                  </li>
                ))}
              </ul>
              {alerta.equipos > alerta.equiposDetalle.length && (
                <span className="requerimiento-aviso__mas">
                  +{alerta.equipos - alerta.equiposDetalle.length} equipo(s)
                  más en el requerimiento
                </span>
              )}
            </div>
          )}

          <p className="requerimiento-aviso__nota">
            {alerta.equipos > 0
              ? "Los equipos ya están reservados. El almacenista que los aliste debe confirmar la entrega al trabajador."
              : "El requerimiento no tiene equipos solicitados. Revisa el personal y agrega equipos si hace falta."}
          </p>
        </div>

        <footer className="requerimiento-aviso__acciones">
          <span className="requerimiento-aviso__contador">
            {cola.length > 1 ? `1 de ${cola.length} avisos` : ""}
          </span>

          <button
            type="button"
            className="requerimiento-aviso__btn"
            onClick={cerrar}
          >
            Ahora no
          </button>
          <button
            type="button"
            className="requerimiento-aviso__btn requerimiento-aviso__btn--primario"
            onClick={preparar}
          >
            Preparar entrega <FiArrowRight aria-hidden="true" />
          </button>
        </footer>
      </section>
    </div>
  );
}
