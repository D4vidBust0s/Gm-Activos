import { useCallback, useEffect, useRef, useState } from "react";

import { assignmentsApi } from "../api/assignments";
import { useRealtimeEvent } from "./useRealtimeEvent";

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

  useRealtimeEvent("assignment:changed", recargar);
  useRealtimeEvent("equipment:changed", recargar);

  return { origenes, cargando, error, recargar };
};

/** Detalle de un origin elegible: trabajadores y equipos. */
export const useEligibleOrigin = (origenTipo, origenId) => {
  const [data, setData] = useState(null);
  const [cargando, setCargando] = useState(Boolean(origenTipo && origenId));
  const [error, setError] = useState(null);
  const activoRef = useRef(true);

  const recargar = useCallback(async () => {
    if (!origenTipo || !origenId) {
      setData(null);
      setCargando(false);
      return;
    }

    try {
      setCargando(true);
      setError(null);
      const respuesta = await assignmentsApi.getEligibleOrigin(
        origenTipo,
        origenId
      );
      if (!activoRef.current) return;
      setData(respuesta);
    } catch (err) {
      if (!activoRef.current) return;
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

  return { data, cargando, error, recargar };
};
