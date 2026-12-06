import { useCallback, useEffect, useRef, useState } from "react";

import { assignmentsApi } from "../api/assignments";
import { equipmentApi } from "../api/equipment";
import { incidentsApi } from "../api/incidents";
import { operacionesApi } from "../api/operaciones";
import { useRealtimeEvent } from "./useRealtimeEvent";
import { hoyISO, sumarDiasISO } from "../utils/dashboardView";

const EVENTOS = [
  "assignment:changed",
  "equipment:changed",
  "equipment-incident:changed",
  "turno:changed",
  "requirements:changed",
  "programmer:changed",
];

const INTERVALO_MS = 60000;
const RETARDO_EVENTOS_MS = 400;
// El calendario de prioridades cubre un mes; la tarjeta recorta 7 o 30 días.
const DIAS_PRIORIDAD = 30;
const DIAS_CIERRES = 7;

const DATOS_INICIALES = {
  equipos: null,
  assignments: null,
  recientes: [],
  origenes: [],
  casos: [],
  desempeno: null,
  pendientes: [],
};

/**
 * Datos del dashboard: inventario, Assignments, requerimientos elegibles,
 * casos especiales y desempeño de cierres.
 *
 * Cada fuente es independiente: si una falla, las demás se siguen mostrando y
 * la pantalla avisa que algún indicador quedó desactualizado.
 */
export const useDashboard = () => {
  const [datos, setDatos] = useState(DATOS_INICIALES);
  const [cargando, setCargando] = useState(true);
  const [actualizando, setActualizando] = useState(false);
  const [error, setError] = useState(null);
  const [actualizadoEn, setActualizadoEn] = useState(null);

  const activoRef = useRef(true);
  const solicitudRef = useRef(0);
  const temporizadorRef = useRef(null);

  const cargar = useCallback(async () => {
    const solicitud = solicitudRef.current + 1;
    solicitudRef.current = solicitud;
    setActualizando(true);

    const hoy = hoyISO();

    const [equipos, assignments, origenes, casos, desempeno, pendientes] =
      await Promise.allSettled([
        equipmentApi.getResumen(),
        assignmentsApi.getAll({ page: 1, limit: 6 }),
        assignmentsApi.getEligibleOrigins({
          desde: hoy,
          hasta: sumarDiasISO(hoy, DIAS_PRIORIDAD - 1),
        }),
        incidentsApi.getAll(),
        operacionesApi.getDesempeno({
          desde: sumarDiasISO(hoy, -(DIAS_CIERRES - 1)),
          hasta: hoy,
        }),
        operacionesApi.getPendientes({ limit: 4 }),
      ]);

    if (!activoRef.current || solicitudRef.current !== solicitud) return;

    const resultados = [
      equipos,
      assignments,
      origenes,
      casos,
      desempeno,
      pendientes,
    ];
    const fallos = resultados.filter((resultado) => resultado.status === "rejected");

    setDatos((previos) => ({
      equipos:
        equipos.status === "fulfilled"
          ? equipos.value ?? previos.equipos
          : previos.equipos,
      assignments:
        assignments.status === "fulfilled"
          ? assignments.value?.resumen ?? previos.assignments
          : previos.assignments,
      recientes:
        assignments.status === "fulfilled"
          ? Array.isArray(assignments.value?.assignments)
            ? assignments.value.assignments
            : []
          : previos.recientes,
      origenes:
        origenes.status === "fulfilled"
          ? Array.isArray(origenes.value?.origenes)
            ? origenes.value.origenes
            : []
          : previos.origenes,
      casos:
        casos.status === "fulfilled"
          ? Array.isArray(casos.value?.incidentes)
            ? casos.value.incidentes
            : []
          : previos.casos,
      desempeno:
        desempeno.status === "fulfilled"
          ? desempeno.value ?? previos.desempeno
          : previos.desempeno,
      pendientes:
        pendientes.status === "fulfilled"
          ? Array.isArray(pendientes.value?.items)
            ? pendientes.value.items
            : []
          : previos.pendientes,
    }));

    if (fallos.length === resultados.length) {
      setError("No se pudieron cargar los indicadores. Revisa la conexión.");
    } else if (fallos.length > 0) {
      setError("Algunos indicadores no se pudieron actualizar.");
    } else {
      setError(null);
    }

    setActualizadoEn(new Date());
    setCargando(false);
    setActualizando(false);
  }, []);

  useEffect(() => {
    activoRef.current = true;
    cargar();

    const intervalo = setInterval(cargar, INTERVALO_MS);
    const alVolver = () => {
      if (document.visibilityState === "visible") cargar();
    };

    document.addEventListener("visibilitychange", alVolver);
    window.addEventListener("focus", alVolver);

    return () => {
      activoRef.current = false;
      clearInterval(intervalo);
      if (temporizadorRef.current) clearTimeout(temporizadorRef.current);
      document.removeEventListener("visibilitychange", alVolver);
      window.removeEventListener("focus", alVolver);
    };
  }, [cargar]);

  // Una entrega emite varios eventos seguidos: se agrupan en una sola recarga.
  const programarCarga = useCallback(() => {
    if (temporizadorRef.current) clearTimeout(temporizadorRef.current);
    temporizadorRef.current = setTimeout(() => {
      temporizadorRef.current = null;
      cargar();
    }, RETARDO_EVENTOS_MS);
  }, [cargar]);

  useRealtimeEvent(EVENTOS, programarCarga);
  useRealtimeEvent("connect", programarCarga);

  return {
    ...datos,
    cargando,
    actualizando,
    error,
    actualizadoEn,
    recargar: cargar,
  };
};
