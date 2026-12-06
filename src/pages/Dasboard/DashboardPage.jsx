import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import PropTypes from "prop-types";
import {
  FiActivity,
  FiAlertOctagon,
  FiAlertTriangle,
  FiArrowRight,
  FiBarChart2,
  FiCalendar,
  FiCheckCircle,
  FiClock,
  FiInbox,
  FiPackage,
  FiPlus,
  FiRefreshCw,
  FiSend,
  FiShield,
  FiTool,
  FiTrendingUp,
  FiUsers,
} from "react-icons/fi";

import { useOperaciones } from "../../context/OperacionesContext";
import { useDashboard } from "../../hooks/useDashboard";
import { useRealtimeStatus } from "../../hooks/useRealtimeStatus";
import SeverityBadge from "../../Components/Operaciones/SeverityBadge";
import {
  estadoOrigen,
  etiquetaDia,
  fechaLarga,
  formatearNumero,
  partesFecha,
  porcentaje,
  resumenCasos,
  resumenCierres,
  resumenInventario,
  resumenOrigenes,
} from "../../utils/dashboardView";
import {
  etiquetaEstadoTurno,
  formatearEdad,
  refPendiente,
  textoVencimiento,
} from "../../utils/operacionesView";
import "./Dashboard.css";

const TONO_ESTADO_ASSIGNMENT = {
  Pendiente: "ambar",
  Activa: "azul",
  Cerrada: "ok",
  Anulada: "gris",
};

const TONO_TIPO_ORIGEN = {
  Programmer: "programmer",
  Requirement: "requirement",
};

const horaCorta = (fecha) =>
  new Intl.DateTimeFormat("es-CO", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(fecha);

const fechaConHora = (valor) => {
  if (!valor) return "—";

  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return "—";

  return new Intl.DateTimeFormat("es-CO", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(fecha);
};

function Barra({ valor, tono = "marca", etiqueta }) {
  const seguro = Math.max(0, Math.min(100, Number(valor) || 0));

  return (
    <div
      className={`dashboard-barra dashboard-barra--${tono}`}
      role="progressbar"
      aria-label={etiqueta}
      aria-valuenow={seguro}
      aria-valuemin="0"
      aria-valuemax="100"
    >
      <span style={{ width: `${seguro}%` }} />
    </div>
  );
}

function Anillo({ valor, etiqueta }) {
  const seguro = Math.max(0, Math.min(100, Number(valor) || 0));
  const radio = 46;
  const circunferencia = 2 * Math.PI * radio;
  const desplazamiento = circunferencia * (1 - seguro / 100);

  return (
    <div className="dashboard-anillo">
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle
          className="dashboard-anillo__pista"
          cx="60"
          cy="60"
          r={radio}
        />
        <circle
          className="dashboard-anillo__valor"
          cx="60"
          cy="60"
          r={radio}
          strokeDasharray={circunferencia}
          strokeDashoffset={desplazamiento}
        />
      </svg>
      <div className="dashboard-anillo__texto">
        <strong>{seguro}%</strong>
        <span>{etiqueta}</span>
      </div>
    </div>
  );
}

function Kpi({ etiqueta, valor, nota, avance, tono, Icono, cargando, ayuda }) {
  return (
    <article className={`dashboard-kpi dashboard-kpi--${tono}`} title={ayuda}>
      <header className="dashboard-kpi__head">
        <span className="dashboard-kpi__icono" aria-hidden="true">
          <Icono />
        </span>
        <span className="dashboard-kpi__etiqueta">{etiqueta}</span>
      </header>
      <strong className="dashboard-kpi__valor">
        {cargando ? "—" : valor}
      </strong>
      <Barra valor={cargando ? 0 : avance} tono={tono} etiqueta={etiqueta} />
      <p className="dashboard-kpi__nota">{cargando ? "Cargando…" : nota}</p>
    </article>
  );
}

Barra.propTypes = {
  valor: PropTypes.number,
  tono: PropTypes.string,
  etiqueta: PropTypes.string,
};

Anillo.propTypes = {
  valor: PropTypes.number,
  etiqueta: PropTypes.string,
};

Kpi.propTypes = {
  etiqueta: PropTypes.string.isRequired,
  valor: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  nota: PropTypes.string,
  avance: PropTypes.number,
  tono: PropTypes.string,
  Icono: PropTypes.elementType.isRequired,
  cargando: PropTypes.bool,
  ayuda: PropTypes.string,
};

export default function DashboardPage() {
  const {
    resumen: resumenOps,
    turno,
    usuario,
    recargar: recargarOps,
  } = useOperaciones();
  const {
    equipos,
    assignments,
    recientes,
    origenes,
    casos,
    desempeno,
    pendientes,
    cargando,
    actualizando,
    error,
    actualizadoEn,
    recargar,
  } = useDashboard();
  const conectado = useRealtimeStatus();
  const [dias, setDias] = useState(7);

  const inventario = useMemo(() => resumenInventario(equipos ?? {}), [equipos]);
  const prioridadSemana = useMemo(
    () => resumenOrigenes(origenes, { dias: 7 }),
    [origenes]
  );
  const prioridad = useMemo(
    () => resumenOrigenes(origenes, { dias }),
    [origenes, dias]
  );
  const prioridadMes = useMemo(
    () => resumenOrigenes(origenes, { dias: 30 }),
    [origenes]
  );
  const cierres = useMemo(() => resumenCierres(desempeno), [desempeno]);
  const casosResumen = useMemo(() => resumenCasos(casos), [casos]);

  const resumenAssignments = assignments ?? {};
  const criticas = Number(resumenOps?.criticas) || 0;
  const vencidas = Number(resumenOps?.vencidas) || 0;
  const porVencer = Number(resumenOps?.porVencer) || 0;
  const actasPendientes = Number(resumenOps?.actasPendientes) || 0;
  const equiposBloqueados = Number(resumenOps?.equiposBloqueados) || 0;
  const pendientesTotales = Number(resumenOps?.total) || 0;

  const actaAbierta = turno?.abierta ?? null;
  const porRecibir = Array.isArray(turno?.porRecibir) ? turno.porRecibir : [];
  const cargaAbiertas = Number(resumenOps?.carga?.abiertas) || 0;
  const umbralCarga = Number(resumenOps?.carga?.umbral) || 8;
  const capacidad = porcentaje(cargaAbiertas, umbralCarga);

  const nombre =
    [usuario?.nombres, usuario?.apellidos].filter(Boolean).join(" ") || "Almacén";

  const refrescar = () => {
    recargar();
    recargarOps();
  };

  const kpis = [
    {
      clave: "requerimientos",
      etiqueta: "Requerimientos · 7 días",
      valor: formatearNumero(prioridadSemana.total),
      nota: `${prioridadSemana.porAtender} por atender · ${formatearNumero(
        prioridadSemana.equiposPendientes
      )} equipos pendientes`,
      avance: prioridadSemana.cumplimiento,
      tono: "marca",
      Icono: FiCalendar,
      ayuda:
        "Programmers y Requirements aprobados o agendados en los próximos 7 días",
    },
    {
      clave: "entregados",
      etiqueta: "Equipos entregados",
      valor: formatearNumero(prioridadSemana.equiposEntregados),
      nota: `de ${formatearNumero(
        prioridadSemana.equiposReservados
      )} reservados · ${prioridadSemana.cumplimiento}%`,
      avance: prioridadSemana.cumplimiento,
      tono: "azul",
      Icono: FiCheckCircle,
      ayuda: "Cumplimiento de equipos de los eventos de los próximos 7 días",
    },
    {
      clave: "custodia",
      etiqueta: "En custodia",
      valor: formatearNumero(inventario.asignados),
      nota: `${inventario.enCustodia}% del inventario`,
      avance: inventario.enCustodia,
      tono: "violeta",
      Icono: FiPackage,
      ayuda: "Equipos entregados o reservados en este momento",
    },
    {
      clave: "disponibles",
      etiqueta: "Disponibles",
      valor: formatearNumero(inventario.disponibles),
      nota: `${inventario.operatividad}% listo para asignar`,
      avance: inventario.operatividad,
      tono: "verde",
      Icono: FiShield,
      ayuda: "Equipos activos sin custodia ni reserva",
    },
    {
      clave: "cierres",
      etiqueta: "Cierres · 7 días",
      valor: formatearNumero(cierres.cerradas),
      nota: `de ${formatearNumero(cierres.creadas)} creadas · ${
        cierres.porcentajeCierre
      }%`,
      avance: cierres.porcentajeCierre,
      tono: "ambar",
      Icono: FiTool,
      ayuda: "Assignments cerradas frente a las creadas en los últimos 7 días",
    },
    {
      clave: "casos",
      etiqueta: "Casos abiertos",
      valor: formatearNumero(casosResumen.pendientes),
      nota: `${formatearNumero(casosResumen.total)} en total · ${
        casosResumen.porcentajeResueltos
      }% resueltos`,
      avance: casosResumen.porcentajeResueltos,
      tono: "rojo",
      Icono: FiAlertTriangle,
      ayuda: "Casos especiales abiertos o en seguimiento",
    },
  ];

  return (
    <section className="dashboard">
      <header className="dashboard-hero">
        <div className="dashboard-hero__fondo" aria-hidden="true" />

        <div className="dashboard-hero__contenido">
          <div className="dashboard-hero__texto">
            <span className="dashboard-hero__eyebrow">
              <FiActivity aria-hidden="true" /> Centro de operaciones
            </span>
            <h1>Panel de control</h1>
            <p>
              Hola, <strong>{nombre}</strong> · {fechaLarga()}
            </p>
          </div>
        </div>

        <div className="dashboard-hero__barra">
          <nav className="dashboard-hero__acciones" aria-label="Acciones rápidas">
            <Link
              to="/assignments/new"
              className="dashboard-btn dashboard-btn--primario"
            >
              <FiPlus aria-hidden="true" /> Nueva Assignment
            </Link>
            <Link to="/operaciones" className="dashboard-btn">
              <FiAlertOctagon aria-hidden="true" /> Operaciones
            </Link>
            <Link to="/assignments/cases" className="dashboard-btn">
              <FiAlertTriangle aria-hidden="true" /> Casos
            </Link>
            <Link to="/equipment" className="dashboard-btn">
              <FiPackage aria-hidden="true" /> Inventario
            </Link>
          </nav>

          <div className="dashboard-hero__estado">
            <span
              className={`dashboard-live ${conectado ? "is-on" : "is-off"}`}
              title={
                conectado
                  ? "Los cambios llegan al instante por socket"
                  : "Sin socket: los datos se refrescan con el sondeo"
              }
            >
              <span className="dashboard-live__punto" aria-hidden="true" />
              {conectado ? "Tiempo real" : "Reconectando…"}
            </span>

            <span className="dashboard-hero__sello">
              {actualizadoEn
                ? `Actualizado ${horaCorta(actualizadoEn)}`
                : "Cargando indicadores…"}
            </span>

            <button
              type="button"
              className={`dashboard-icon-btn ${actualizando ? "is-activo" : ""}`}
              onClick={refrescar}
              title="Actualizar indicadores"
              aria-label="Actualizar indicadores"
            >
              <FiRefreshCw aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {error && (
        <p className="dashboard-alerta" role="status">
          <FiAlertTriangle aria-hidden="true" /> {error}
        </p>
      )}

      <div className="dashboard-kpis">
        {kpis.map(({ clave, ...kpi }) => (
          <Kpi key={clave} cargando={cargando} {...kpi} />
        ))}
      </div>

      <div className="dashboard-grid">
        {/* Prioridad: eventos aprobados y equipos por entregar */}
        <section className="dashboard-card dashboard-card--prioridad">
          <header className="dashboard-card__head">
            <div>
              <h2>
                <FiCalendar aria-hidden="true" /> Requerimientos y Programmers
              </h2>
              <p>
                {prioridad.total} evento(s) en los próximos {dias} días ·{" "}
                {prioridad.programmers} Programmers · {prioridad.requirements}{" "}
                Requirements
              </p>
            </div>

            <div
              className="dashboard-segmentado"
              role="group"
              aria-label="Rango de días de los requerimientos"
            >
              <button
                type="button"
                className={dias === 7 ? "is-activo" : ""}
                onClick={() => setDias(7)}
              >
                7 días
              </button>
              <button
                type="button"
                className={dias === 30 ? "is-activo" : ""}
                onClick={() => setDias(30)}
              >
                30 días
              </button>
            </div>
          </header>

          <div className="dashboard-prioridad__cifras">
            <div>
              <span>Equipos reservados</span>
              <strong>{formatearNumero(prioridad.equiposReservados)}</strong>
            </div>
            <div>
              <span>Entregados</span>
              <strong>{formatearNumero(prioridad.equiposEntregados)}</strong>
            </div>
            <div>
              <span>Por entregar</span>
              <strong>{formatearNumero(prioridad.equiposPendientes)}</strong>
            </div>
            <div>
              <span>Personal</span>
              <strong>{formatearNumero(prioridad.personal)}</strong>
            </div>
          </div>

          <div className="dashboard-progreso">
            <div className="dashboard-progreso__rotulo">
              <span>Cumplimiento de equipos</span>
              <strong>{prioridad.cumplimiento}%</strong>
            </div>
            <Barra
              valor={prioridad.cumplimiento}
              tono="marca"
              etiqueta="Cumplimiento de equipos de los requerimientos"
            />
          </div>

          {cargando ? (
            <div className="dashboard-esqueletos" aria-hidden="true">
              {[0, 1, 2, 3].map((clave) => (
                <span key={clave} className="dashboard-esqueleto" />
              ))}
            </div>
          ) : prioridad.lista.length === 0 ? (
            <p className="dashboard-vacio">
              <FiInbox aria-hidden="true" />
              No hay Programmers ni Requirements aprobados en los próximos{" "}
              {dias} días.
            </p>
          ) : (
            <ul className="dashboard-origenes">
              {prioridad.lista.slice(0, 6).map((origen) => {
                const estado = estadoOrigen(origen);
                const partes = partesFecha(origen.fecha);
                const cuando = etiquetaDia(origen.fecha);

                return (
                  <li
                    className="dashboard-origen"
                    key={`${origen.tipo}-${origen.id}`}
                  >
                    <div className="dashboard-origen__fecha" aria-hidden="true">
                      <strong>{partes.dia}</strong>
                      <span>{partes.mes}</span>
                    </div>

                    <div className="dashboard-origen__info">
                      <div className="dashboard-origen__titulo">
                        <span
                          className={`dashboard-chip dashboard-chip--${
                            TONO_TIPO_ORIGEN[origen.tipo] ?? "gris"
                          }`}
                        >
                          {origen.tipo}
                        </span>
                        <strong>{origen.codigo || origen.nombre}</strong>
                        {cuando && (
                          <span
                            className={`dashboard-origen__cuando ${
                              cuando.startsWith("Atrasado") ? "is-atrasado" : ""
                            }`}
                          >
                            {cuando}
                          </span>
                        )}
                      </div>

                      <p className="dashboard-origen__nombre">{origen.nombre}</p>

                      <div className="dashboard-origen__meta">
                        <span>
                          <FiUsers aria-hidden="true" />{" "}
                          {formatearNumero(origen.personal)} personas
                        </span>
                        <span>
                          <FiPackage aria-hidden="true" />{" "}
                          {formatearNumero(origen.equiposEnCustodia)}/
                          {formatearNumero(origen.equiposReservados)} equipos
                        </span>
                        <span>
                          <FiCalendar aria-hidden="true" />{" "}
                          {partes.dia} {partes.mes.toLowerCase()}
                        </span>
                      </div>

                      <Barra
                        valor={estado.avance}
                        tono={estado.tono}
                        etiqueta={`Avance de equipos de ${origen.codigo || origen.nombre}`}
                      />
                    </div>

                    <div className="dashboard-origen__estado">
                      <span
                        className={`dashboard-chip dashboard-chip--${estado.tono}`}
                      >
                        {estado.etiqueta}
                      </span>
                      <Link
                        to="/assignments/new"
                        className="dashboard-mini-btn"
                        title={`Preparar entrega de ${origen.codigo || origen.nombre}`}
                      >
                        Preparar <FiArrowRight aria-hidden="true" />
                      </Link>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {dias === 7 && prioridadMes.total > prioridad.total && (
            <div className="dashboard-avance">
              <span>
                <FiCalendar aria-hidden="true" /> Hay{" "}
                {prioridadMes.total - prioridad.total} evento(s) más en los
                próximos 30 días con{" "}
                {formatearNumero(prioridadMes.equiposPendientes)} equipos por
                entregar.
              </span>
              <button type="button" onClick={() => setDias(30)}>
                Ver 30 días
              </button>
            </div>
          )}

          <div className="dashboard-tipos">
            <span className="dashboard-tipos__titulo">Avance por tipo</span>
            {["Programmer", "Requirement"].map((tipo) => {
              const datos = prioridad.porTipo[tipo];

              return (
                <div className="dashboard-tipos__fila" key={tipo}>
                  <span
                    className={`dashboard-chip dashboard-chip--${
                      TONO_TIPO_ORIGEN[tipo]
                    }`}
                  >
                    {tipo}
                  </span>
                  <div className="dashboard-tipos__barra">
                    <div className="dashboard-tipos__rotulo">
                      <span>
                        {formatearNumero(datos.equiposEntregados)}/
                        {formatearNumero(datos.equiposReservados)} equipos ·{" "}
                        {datos.total} evento(s)
                      </span>
                      <strong>{datos.cumplimiento}%</strong>
                    </div>
                    <Barra
                      valor={datos.cumplimiento}
                      tono={tipo === "Programmer" ? "azul" : "violeta"}
                      etiqueta={`Cumplimiento de equipos de ${tipo}`}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <footer className="dashboard-card__pie">
            <span>
              {prioridad.lista.length > 6
                ? `+${prioridad.lista.length - 6} evento(s) más en el rango`
                : `${prioridad.completos} evento(s) con equipos completos`}
              {prioridad.sinEquipos > 0
                ? ` · ${prioridad.sinEquipos} sin equipos reservados`
                : ""}
            </span>
            <Link to="/assignments/new" className="dashboard-link">
              Preparar entrega <FiArrowRight aria-hidden="true" />
            </Link>
          </footer>
        </section>

        <div className="dashboard-columna">

        {/* Cierres de equipos del periodo */}
        <section className="dashboard-card dashboard-card--cierres">
          <header className="dashboard-card__head">
            <div>
              <h2>
                <FiTool aria-hidden="true" /> Cierres de equipos
              </h2>
              <p>Últimos 7 días · cumplimiento de custodia</p>
            </div>
          </header>

          <div className="dashboard-cierres">
            <Anillo valor={cierres.porcentajeCierre} etiqueta="de cierre" />

            <dl className="dashboard-metricas">
              <div>
                <dt>Creadas</dt>
                <dd>{formatearNumero(cierres.creadas)}</dd>
              </div>
              <div>
                <dt>Cerradas</dt>
                <dd>{formatearNumero(cierres.cerradas)}</dd>
              </div>
              <div>
                <dt>Promedio</dt>
                <dd>
                  {cierres.promedioHoras > 0
                    ? formatearEdad(cierres.promedioHoras)
                    : "—"}
                </dd>
              </div>
              <div>
                <dt>Por relevo</dt>
                <dd>{formatearNumero(cierres.porRelevo)}</dd>
              </div>
            </dl>
          </div>

          <p className="dashboard-card__nota">
            {cierres.lider
              ? `Lidera ${cierres.lider.nombre} con ${formatearNumero(
                  cierres.lider.cerradas
                )} cierre(s).`
              : "Sin cierres registrados en el periodo."}{" "}
            {cierres.abiertas > 0
              ? `${formatearNumero(cierres.abiertas)} custodia(s) del periodo siguen abiertas.`
              : ""}
          </p>

          {cierres.ranking.length > 0 && (
            <div className="dashboard-ranking">
              <span className="dashboard-ranking__titulo">
                Cierres por almacenista
              </span>
              <ul>
                {cierres.ranking.map((persona, indice) => (
                  <li key={persona.id || persona.nombre}>
                    <span className="dashboard-ranking__puesto">
                      {indice + 1}
                    </span>
                    <div>
                      <strong>{persona.nombre}</strong>
                      <small>
                        {formatearNumero(persona.cerradas)} de{" "}
                        {formatearNumero(persona.creadas)} ·{" "}
                        {persona.promedioHoras > 0
                          ? formatearEdad(persona.promedioHoras)
                          : "—"}
                      </small>
                    </div>
                    <span className="dashboard-ranking__valor">
                      {formatearNumero(persona.cerradas)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <footer className="dashboard-card__pie">
            <span>
              {formatearNumero(resumenAssignments.activas ?? 0)} activas ·{" "}
              {formatearNumero(resumenAssignments.pendientes ?? 0)} pendientes
            </span>
            <Link to="/assignments" className="dashboard-link">
              Ver Assignments <FiArrowRight aria-hidden="true" />
            </Link>
          </footer>
        </section>

        {/* Casos especiales */}
        <section className="dashboard-card dashboard-card--casos">
          <header className="dashboard-card__head">
            <div>
              <h2>
                <FiAlertTriangle aria-hidden="true" /> Casos especiales
              </h2>
              <p>Equipos con novedad reportada</p>
            </div>
          </header>

          <div className="dashboard-casos__cifras">
            <div>
              <span>Abiertos</span>
              <strong>{formatearNumero(casosResumen.abiertos)}</strong>
            </div>
            <div>
              <span>En seguimiento</span>
              <strong>{formatearNumero(casosResumen.seguimiento)}</strong>
            </div>
            <div>
              <span>Cerrados</span>
              <strong>{formatearNumero(casosResumen.cerrados)}</strong>
            </div>
          </div>

          <div
            className="dashboard-distribucion"
            role="img"
            aria-label={`Casos: ${casosResumen.abiertos} abiertos, ${casosResumen.seguimiento} en seguimiento, ${casosResumen.cerrados} cerrados`}
          >
            <span
              className="is-abierto"
              style={{ width: `${casosResumen.porcentajeAbiertos}%` }}
            />
            <span
              className="is-seguimiento"
              style={{ width: `${casosResumen.porcentajeSeguimiento}%` }}
            />
            <span
              className="is-cerrado"
              style={{ width: `${casosResumen.porcentajeCerrados}%` }}
            />
          </div>

          <p className="dashboard-card__nota">
            {casosResumen.porcentajeResueltos}% resueltos de{" "}
            {formatearNumero(casosResumen.total)} caso(s)
            {casosResumen.tipificados.dano + casosResumen.tipificados.perdida >
            0
              ? ` · ${casosResumen.tipificados.dano} daño, ${casosResumen.tipificados.perdida} pérdida`
              : ""}
            .
          </p>

          <ul className="dashboard-casos__lista">
            {casosResumen.recientes.length === 0 ? (
              <li className="dashboard-casos__vacio">
                <FiCheckCircle aria-hidden="true" /> Sin casos pendientes.
              </li>
            ) : (
              casosResumen.recientes.map((caso) => (
                <li key={caso.id}>
                  <div>
                    <strong>{caso.placa || "Sin placa"}</strong>
                    <small>
                      {caso.tipo} · {caso.trabajador?.nombre || "Sin trabajador"}
                    </small>
                  </div>
                  <span
                    className={`dashboard-chip dashboard-chip--${
                      caso.estado === "Abierto" ? "rojo" : "ambar"
                    }`}
                  >
                    {caso.estado}
                  </span>
                </li>
              ))
            )}
          </ul>

          <footer className="dashboard-card__pie">
            <span>{casos.length} registro(s) revisados</span>
            <Link to="/assignments/cases" className="dashboard-link">
              Ver casos <FiArrowRight aria-hidden="true" />
            </Link>
          </footer>
        </section>

        </div>

        {/* Inventario */}
        <section className="dashboard-card dashboard-card--inventario">
          <header className="dashboard-card__head">
            <div>
              <h2>
                <FiBarChart2 aria-hidden="true" /> Inventario por estado
              </h2>
              <p>
                {formatearNumero(inventario.total)} equipos ·{" "}
                {inventario.operatividad}% disponible
              </p>
            </div>
          </header>

          <ul className="dashboard-inventario">
            {inventario.filas.map((fila) => (
              <li key={fila.clave}>
                <div className="dashboard-inventario__rotulo">
                  <span>{fila.etiqueta}</span>
                  <strong>{formatearNumero(fila.valor)}</strong>
                </div>
                <Barra
                  valor={fila.porcentaje}
                  tono={fila.tono}
                  etiqueta={`${fila.etiqueta}: ${fila.porcentaje}%`}
                />
                <small>
                  {fila.detalle} · {fila.porcentaje}%
                </small>
              </li>
            ))}
          </ul>

          <footer className="dashboard-card__pie">
            <span>
              {formatearNumero(inventario.activos)} activos ·{" "}
              {formatearNumero(inventario.inactivos)} inactivos
            </span>
            <Link to="/equipment" className="dashboard-link">
              Ver inventario <FiArrowRight aria-hidden="true" />
            </Link>
          </footer>
        </section>

        {/* Pendientes operativos */}
        <section className="dashboard-card dashboard-card--pendientes">
          <header className="dashboard-card__head">
            <div>
              <h2>
                <FiClock aria-hidden="true" /> Pendientes operativos
              </h2>
              <p>Vencimientos y bloqueos de equipos</p>
            </div>
          </header>

          <div className="dashboard-pendientes__grid">
            <div className="is-critica">
              <span>Críticas</span>
              <strong>{formatearNumero(criticas)}</strong>
            </div>
            <div className="is-vencida">
              <span>Vencidas</span>
              <strong>{formatearNumero(vencidas)}</strong>
            </div>
            <div>
              <span>Por vencer</span>
              <strong>{formatearNumero(porVencer)}</strong>
            </div>
            <div>
              <span>Actas por recibir</span>
              <strong>{formatearNumero(actasPendientes)}</strong>
            </div>
          </div>

          <div className="dashboard-pendientes__bloqueo">
            <span className="dashboard-pendientes__icono" aria-hidden="true">
              <FiPackage />
            </span>
            <div>
              <span>Equipos bloqueados por custodia</span>
              <strong>{formatearNumero(equiposBloqueados)}</strong>
            </div>
          </div>

          <p className="dashboard-card__nota">
            {formatearNumero(pendientesTotales)} pendiente(s) en total. Un cierre
            vencido sin acta frena la entrega de equipos nuevos.
          </p>

          {pendientes.length > 0 && (
            <ul className="dashboard-urgentes">
              {pendientes.slice(0, 3).map((item) => (
                <li key={`${item.tipo}-${refPendiente(item)}`}>
                  <div>
                    <strong>{item.titulo || item.codigo}</strong>
                    <small>
                      {item.tipo} · {textoVencimiento(item)}
                    </small>
                  </div>
                  <SeverityBadge item={item} />
                </li>
              ))}
            </ul>
          )}

          <footer className="dashboard-card__pie">
            <span>
              {cargaAbiertas} de {umbralCarga} frentes en tu turno
            </span>
            <Link to="/operaciones" className="dashboard-link">
              Abrir tablero <FiArrowRight aria-hidden="true" />
            </Link>
          </footer>
        </section>

        {/* Mi turno */}
        <section className="dashboard-card dashboard-card--turno">
          <header className="dashboard-card__head">
            <div>
              <h2>
                <FiSend aria-hidden="true" /> Mi turno
              </h2>
              <p>Responsabilidad y relevo</p>
            </div>
          </header>

          <div className="dashboard-turno__estado">
            <span
              className={`dashboard-chip ${
                actaAbierta ? "dashboard-chip--marca" : "dashboard-chip--gris"
              }`}
            >
              {actaAbierta ? "Acta abierta" : "Sin acta abierta"}
            </span>
            {actaAbierta && <strong>{actaAbierta.codigo}</strong>}
          </div>

          <p className="dashboard-card__nota">
            {actaAbierta
              ? `Para ${
                  actaAbierta.entrante?.nombre || "sin asignar"
                } · ${etiquetaEstadoTurno(actaAbierta.estado)}`
              : "Al entregar el turno se congela lo pendiente y el entrante hereda la responsabilidad."}
          </p>

          <dl className="dashboard-metricas dashboard-metricas--turno">
            <div>
              <dt>Frentes abiertos</dt>
              <dd>{formatearNumero(cargaAbiertas)}</dd>
            </div>
            <div>
              <dt>Por recibir</dt>
              <dd>{formatearNumero(porRecibir.length)}</dd>
            </div>
          </dl>

          <div className="dashboard-progreso">
            <div className="dashboard-progreso__rotulo">
              <span>Capacidad usada</span>
              <strong>
                {cargaAbiertas}/{umbralCarga}
              </strong>
            </div>
            <Barra
              valor={capacidad}
              tono={capacidad >= 100 ? "rojo" : "marca"}
              etiqueta="Capacidad usada del turno"
            />
          </div>

          {porRecibir.length > 0 && (
            <ul className="dashboard-turno__recibir">
              {porRecibir.slice(0, 2).map((fila) => (
                <li key={fila.id}>
                  <div>
                    <strong>{fila.codigo}</strong>
                    <small>De {fila.saliente?.nombre || "—"}</small>
                  </div>
                  <Link to="/operaciones" className="dashboard-mini-btn">
                    Recibir <FiArrowRight aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          )}

          <footer className="dashboard-card__pie">
            <span>{porRecibir.length} acta(s) de otros almacenistas</span>
            <Link to="/operaciones" className="dashboard-link">
              Ir a Operaciones <FiArrowRight aria-hidden="true" />
            </Link>
          </footer>
        </section>
        {/* Últimas Assignments */}
        <section className="dashboard-card dashboard-card--recientes">
          <header className="dashboard-card__head">
            <div>
              <h2>
                <FiTrendingUp aria-hidden="true" /> Últimas Assignments
              </h2>
              <p>Movimientos recientes de custodia</p>
            </div>
            <Link to="/assignments" className="dashboard-link">
              Ver todas <FiArrowRight aria-hidden="true" />
            </Link>
          </header>

          <div className="dashboard-tabla-wrap">
            <table className="dashboard-tabla">
              <thead>
                <tr>
                  <th scope="col">Código</th>
                  <th scope="col">Trabajador</th>
                  <th scope="col">Origin</th>
                  <th scope="col">Estado</th>
                  <th scope="col">Equipos</th>
                  <th scope="col">Creada</th>
                </tr>
              </thead>
              <tbody>
                {cargando && recientes.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="dashboard-tabla__vacio">
                      Cargando movimientos…
                    </td>
                  </tr>
                ) : recientes.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="dashboard-tabla__vacio">
                      Todavía no hay Assignments registradas.
                    </td>
                  </tr>
                ) : (
                  recientes.map((assignment) => (
                    <tr key={assignment.id}>
                      <td className="is-codigo">{assignment.codigo}</td>
                      <td>{assignment.trabajador?.nombre || "—"}</td>
                      <td>
                        <span className="dashboard-tabla__origen">
                          {assignment.origen?.codigo || "—"}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`dashboard-chip dashboard-chip--${
                            TONO_ESTADO_ASSIGNMENT[assignment.estado] ?? "gris"
                          }`}
                        >
                          {assignment.estado}
                        </span>
                      </td>
                      <td>{assignment.equipos?.length ?? 0}</td>
                      <td className="is-fecha">
                        {fechaConHora(assignment.creadaEn)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

      </div>

      <p className="dashboard-pie">
        <FiActivity aria-hidden="true" /> Datos en vivo por socket y sondeo cada
        60 segundos · {formatearNumero(inventario.total)} equipos,{" "}
        {formatearNumero(pendientesTotales)} pendientes operativos y{" "}
        {formatearNumero(resumenAssignments.novedadesAbiertas ?? casosResumen.pendientes)}{" "}
        novedades abiertas.
      </p>
    </section>
  );
}
