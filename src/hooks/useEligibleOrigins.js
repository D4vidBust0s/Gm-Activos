import { useCallback, useEffect, useRef, useState } from "react";

import { assignmentsApi } from "../api/assignments";
import { useRealtimeEvent } from "./useRealtimeEvent";

const EVENTOS_ORIGEN = ["requirements:changed", "programmer:changed"];
const EVENTOS_DISPONIBILIDAD = ["assignment:changed", "equipment:changed"];
const INTERVALO_RESPALDO_MS = 60000;

/** Lista de Programmer/Requirement aprobados o agendados. */
export const useEligibleOrigins = ({
  desde = "",
  hasta = "",
  origenTipo = "",
  q = "",
} = {}) => {
  const [origenes, setOrigenes] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const activoRef = useRef(true);
  const solicitudRef = useRef(0);

  const recargar = useCallback(async () => {
    const solicitud = solicitudRef.current + 1;
    solicitudRef.current = solicitud;

    try {
      setError(null);
      const params = {};
      if (desde) params.desde = desde;
      if (hasta) params.hasta = hasta;
      if (origenTipo) params.origenTipo = origenTipo;
      if (q.trim()) params.q = q.trim();

      const data = await assignmentsApi.getEligibleOrigins(params);
      if (!activoRef.current || solicitudRef.current !== solicitud) return;

      setOrigenes(Array.isArray(data?.origenes) ? data.origenes : []);
    } catch (err) {
      if (!activoRef.current || solicitudRef.current !== solicitud) return;
      setError(err?.message || "No se pudieron cargar los requerimientos");
    } finally {
      if (activoRef.current && solicitudRef.current === solicitud) {
        setCargando(false);
      }
    }
  }, [desde, hasta, origenTipo, q]);

  useEffect(() => {
    activoRef.current = true;
    setCargando(true);
    recargar();

    return () => {
      activoRef.current = false;
    };
  }, [recargar]);

  // Respaldo si el socket se cae o el evento se pierde.
  useEffect(() => {
    const alVolver = () => {
      if (document.visibilityState === "visible") recargar();
    };
    const intervalo = setInterval(() => {
      if (document.visibilityState === "visible") recargar();
    }, INTERVALO_RESPALDO_MS);

    document.addEventListener("visibilitychange", alVolver);
    return () => {
      clearInterval(intervalo);
      document.removeEventListener("visibilitychange", alVolver);
    };
  }, [recargar]);

  useRealtimeEvent(EVENTOS_ORIGEN, recargar);
  useRealtimeEvent(EVENTOS_DISPONIBILIDAD, recargar);
  useRealtimeEvent("connect", recargar);

  return { origenes, cargando, error, recargar };
};

/** Detalle de un origin elegible: trabajadores y equipos. */
export const useEligibleOrigin = (origenTipo, origenId) => {
  const [data, setData] = useState(null);
  const [cargando, setCargando] = useState(Boolean(origenTipo && origenId));
  const [error, setError] = useState(null);
  const [estadoError, setEstadoError] = useState(null);
  const activoRef = useRef(true);

  const recargar = useCallback(async () => {
    if (!origenTipo || !origenId) {
      setData(null);
      setError(null);
      setEstadoError(null);
      setCargando(false);
      return;
    }

    try {
      setCargando(true);
      setError(null);
      setEstadoError(null);
      const respuesta = await assignmentsApi.getEligibleOrigin(
        origenTipo,
        origenId
      );
      if (!activoRef.current) return;
      setData(respuesta);
    } catch (err) {
      if (!activoRef.current) return;
      setData(null);
      setEstadoError(err?.status ?? null);
      setError(err?.message || "No se pudo consultar el requerimiento");
    } finally {
      if (activoRef.current) setCargando(false);
    }
  }, [origenTipo, origenId]);

  useEffect(() => {
    activoRef.current = true;
    recargar();
    return () => {
      activoRef.current = false;
    };
  }, [recargar]);

  useEffect(() => {
    setData(null);
    setError(null);
    setEstadoError(null);
  }, [origenTipo, origenId]);

  // Un cambio del origen seleccionado puede eliminarlo, rechazarlo o
  // reabrirlo. La disponibilidad también cambia al crear o cerrar Assignments.
  const alCambiarOrigen = useCallback(
    (payload) => {
      const id = String(payload?.id ?? "");
      if (!id || String(id) === String(origenId)) recargar();
    },
    [origenId, recargar]
  );

  useEffect(() => {
    const alVolver = () => {
      if (document.visibilityState === "visible") recargar();
    };
    const intervalo = setInterval(() => {
      if (document.visibilityState === "visible") recargar();
    }, INTERVALO_RESPALDO_MS);

    document.addEventListener("visibilitychange", alVolver);
    return () => {
      clearInterval(intervalo);
      document.removeEventListener("visibilitychange", alVolver);
    };
  }, [recargar]);

  useRealtimeEvent(EVENTOS_ORIGEN, alCambiarOrigen);
  useRealtimeEvent(EVENTOS_DISPONIBILIDAD, recargar);
  useRealtimeEvent("connect", recargar);

  return { data, cargando, error, estadoError, recargar };
};
