import { useCallback, useEffect, useRef, useState } from "react";

import { isCanceled } from "../api/client";
import { plannerApi } from "../api/planner";
import { claveDia, inicioDelDia } from "../utils/plannerDate";
import {
  construirVistaPlanner,
  normalizarVariante,
} from "../utils/plannerReadOnly";
import { useRealtimeEvent } from "./useRealtimeEvent";
import { useRealtimeStatus } from "./useRealtimeStatus";

/**
 * Respaldo periódico del planner.
 *
 * El backend emite `planner:changed` en cada escritura que afecta a la vista
 * (turnos, consolidaciones, ausencias, sustituciones, personal, grupos y
 * programas), así que el socket es la vía normal de actualización. El sondeo
 * solo cubre cambios hechos fuera de la API (edición directa de la base de
 * datos, migraciones) o avisos perdidos:
 *
 * - Con el socket conectado se consulta cada minuto.
 * - Sin socket se consulta cada 15 segundos para no quedar desactualizado.
 */
export const INTERVALO_REFRESCO_MS = 60_000;
export const INTERVALO_REFRESCO_SIN_SOCKET_MS = 15_000;

/** Agrupa ráfagas de eventos para no lanzar varias lecturas seguidas. */
const ESPERA_REBOTE_MS = 400;

/**
 * Eventos que pueden alterar el planner. El backend emite `planner:changed`
 * para todas las colecciones; los demás nombres se conservan para compatibilidad
 * con versiones anteriores de la API.
 */
const EVENTOS_PLANNER = [
  "planner:changed",
  "programmer:changed",
  "shift:changed",
  "shifts:changed",
  "payroll:changed",
  "programs:changed",
  "substitutions:changed",
  "ausencias:changed",
];

const listaSegura = (valor) => (Array.isArray(valor) ? valor : []);

const valorDe = (resultado) =>
  resultado?.status === "fulfilled" ? resultado.value : [];

/**
 * Carga las fuentes del planner de solo lectura para el día actual.
 *
 * La vista se mantiene en pantalla mientras llega una actualización, de modo
 * que el refresco automático no produce parpadeos. Solo una lectura puede
 * estar en curso: si llega otro aviso mientras tanto, se repite al terminar.
 */
export const usePlannerReadOnly = (variante = "mainplanner") => {
  const varianteNormalizada = normalizarVariante(variante);
  const conectado = useRealtimeStatus();

  const [hoy, setHoy] = useState(() => inicioDelDia(new Date()));
  const [estado, setEstado] = useState({
    vista: null,
    cargando: true,
    actualizando: false,
    error: null,
    actualizadoEn: null,
  });

  const montadoRef = useRef(true);
  const enCursoRef = useRef(false);
  const pendienteRef = useRef(false);
  const vistaRef = useRef(null);
  const controladorRef = useRef(null);
  const temporizadorRef = useRef(null);
  const cargarRef = useRef(null);
  const contextoRef = useRef({
    hoy,
    variante: varianteNormalizada,
  });

  const cargar = useCallback(async () => {
    if (!montadoRef.current) return;

    // Nunca dos lecturas a la vez. Si algo cambió mientras se consultaba, se
    // encola una segunda vuelta al terminar la actual.
    if (enCursoRef.current) {
      pendienteRef.current = true;
      return;
    }

    enCursoRef.current = true;

    const controlador = new AbortController();
    controladorRef.current = controlador;
    const signal = controlador.signal;

    const { hoy: diaActual, variante: varianteActual } = contextoRef.current;
    const hayVista = Boolean(vistaRef.current);

    setEstado((anterior) => ({
      ...anterior,
      cargando: !hayVista,
      actualizando: hayVista,
    }));

    const isoDia = inicioDelDia(diaActual).toISOString();

    try {
      const criticos = await Promise.all([
        plannerApi.groups({ signal }),
        plannerApi.payroll({ signal }),
        plannerApi.shiftsDelDia(isoDia, { signal }),
        plannerApi.substitutions({ signal }),
        plannerApi.ausencias.permissions({ signal }),
        plannerApi.ausencias.breaks({ signal }),
        plannerApi.ausencias.incapacitys({ signal }),
        plannerApi.ausencias.recess({ signal }),
        plannerApi.ausencias.licenses({ signal }),
        plannerApi.ausencias.compensatories({ signal }),
      ]);

      const [
        groups,
        payroll,
        shifts,
        substitutions,
        permissions,
        breaks,
        incapacitys,
        recess,
        licenses,
        compensatories,
      ] = criticos;

      const opcionales = await Promise.allSettled([
        plannerApi.programs({ signal }),
        plannerApi.programmersDelDia(isoDia, { signal }),
        plannerApi.stacks({ signal }),
      ]);

      if (signal.aborted || !montadoRef.current) return;

      const vista = construirVistaPlanner({
        groups: listaSegura(groups),
        payroll: listaSegura(payroll),
        shifts: listaSegura(shifts),
        programs: listaSegura(valorDe(opcionales[0])),
        programmers: listaSegura(valorDe(opcionales[1])),
        stacks: listaSegura(valorDe(opcionales[2])),
        substitutions: listaSegura(substitutions),
        ausencias: {
          permissions: listaSegura(permissions),
          breaks: listaSegura(breaks),
          incapacitys: listaSegura(incapacitys),
          recess: listaSegura(recess),
          licenses: listaSegura(licenses),
          compensatories: listaSegura(compensatories),
        },
        fecha: diaActual,
        variante: varianteActual,
      });

      vistaRef.current = vista;

      setEstado({
        vista,
        cargando: false,
        actualizando: false,
        error: null,
        actualizadoEn: new Date(),
      });
    } catch (error) {
      if (isCanceled(error) || signal.aborted || !montadoRef.current) return;

      // Si ya había una vista se conserva: un fallo de red momentáneo no debe
      // borrar el planner que el usuario está consultando.
      setEstado((anterior) => ({
        ...anterior,
        cargando: false,
        actualizando: false,
        error:
          error?.message ||
          "No se pudo cargar el planner. Intenta nuevamente.",
      }));
    } finally {
      if (controladorRef.current === controlador) {
        controladorRef.current = null;
      }
      enCursoRef.current = false;

      if (pendienteRef.current && montadoRef.current) {
        pendienteRef.current = false;
        cargarRef.current?.();
      }
    }
  }, []);

  useEffect(() => {
    cargarRef.current = cargar;
  }, [cargar]);

  useEffect(() => {
    montadoRef.current = true;

    return () => {
      montadoRef.current = false;
      if (temporizadorRef.current) {
        clearTimeout(temporizadorRef.current);
        temporizadorRef.current = null;
      }
      if (controladorRef.current) controladorRef.current.abort();
    };
  }, []);

  // Carga inicial y cada cambio de día o de variante.
  useEffect(() => {
    contextoRef.current = { hoy, variante: varianteNormalizada };
    cargar();
  }, [hoy, varianteNormalizada, cargar]);

  // Solo se permite el día actual: si cambia la fecha local, se recarga.
  useEffect(() => {
    const temporizador = setInterval(() => {
      const ahora = inicioDelDia(new Date());
      setHoy((anterior) =>
        claveDia(anterior) === claveDia(ahora) ? anterior : ahora
      );
    }, 60_000);

    return () => clearInterval(temporizador);
  }, []);

  const programarRecarga = useCallback(
    (demora = ESPERA_REBOTE_MS) => {
      if (!montadoRef.current) return;

      if (temporizadorRef.current) {
        clearTimeout(temporizadorRef.current);
      }

      temporizadorRef.current = setTimeout(() => {
        temporizadorRef.current = null;
        cargar();
      }, demora);
    },
    [cargar]
  );

  // Aviso inmediato del backend cuando cambia la programación.
  useRealtimeEvent(EVENTOS_PLANNER, programarRecarga);

  // Respaldo para los cambios que no pasan por la API: sondeo periódico
  // mientras la pestaña está visible y refresco al volver a la ventana. El
  // intervalo se ajusta al estado del socket.
  useEffect(() => {
    const cadencia = conectado
      ? INTERVALO_REFRESCO_MS
      : INTERVALO_REFRESCO_SIN_SOCKET_MS;

    const intervalo = setInterval(() => {
      if (document.visibilityState === "visible") cargar();
    }, cadencia);

    const alCambiarVisibilidad = () => {
      if (document.visibilityState === "visible") programarRecarga(0);
    };
    const alEnfocar = () => programarRecarga(0);

    document.addEventListener("visibilitychange", alCambiarVisibilidad);
    window.addEventListener("focus", alEnfocar);

    return () => {
      clearInterval(intervalo);
      document.removeEventListener("visibilitychange", alCambiarVisibilidad);
      window.removeEventListener("focus", alEnfocar);
    };
  }, [cargar, programarRecarga, conectado]);

  const recargar = useCallback(() => {
    if (temporizadorRef.current) {
      clearTimeout(temporizadorRef.current);
      temporizadorRef.current = null;
    }
    cargar();
  }, [cargar]);

  return {
    ...estado,
    fecha: hoy,
    variante: varianteNormalizada,
    conectado,
    recargar,
  };
};
