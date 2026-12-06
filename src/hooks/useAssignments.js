import { useCallback, useEffect, useRef, useState } from "react";

import { assignmentsApi } from "../api/assignments";
import { useRealtimeEvent } from "./useRealtimeEvent";

/**
 * Listado paginado de Assignments + resumen global. Se refresca con los
 * eventos de socket y cuando la pestaña vuelve a estar visible.
 */
export const useAssignments = (filtros = {}) => {
  const {
    estado = "Actuales",
    origenTipo = "",
    evento = "",
    q = "",
    desde = "",
    hasta = "",
    page = 1,
    limit = 50,
    enabled = true,
  } = filtros;

  const [assignments, setAssignments] = useState([]);
  const [resumen, setResumen] = useState(null);
  const [total, setTotal] = useState(0);
  const [cargando, setCargando] = useState(enabled);
  const [error, setError] = useState(null);
  const activoRef = useRef(true);
  const solicitudRef = useRef(0);

  const recargar = useCallback(async () => {
    const solicitud = solicitudRef.current + 1;
    solicitudRef.current = solicitud;

    if (!enabled) {
      setAssignments([]);
      setResumen(null);
      setTotal(0);
      setError(null);
      setCargando(false);
      return;
    }

    try {
      setError(null);

      const params = { page, limit };
      if (estado) params.estado = estado;
      if (origenTipo) params.origenTipo = origenTipo;
      if (evento) params.evento = evento;
      if (q.trim()) params.q = q.trim();
      if (desde) params.desde = desde;
      if (hasta) params.hasta = hasta;

      const data = await assignmentsApi.getAll(params);

      if (!activoRef.current || solicitudRef.current !== solicitud) return;

      setAssignments(Array.isArray(data?.assignments) ? data.assignments : []);
      setResumen(data?.resumen ?? null);
      setTotal(Number(data?.total) || 0);
    } catch (err) {
      if (!activoRef.current || solicitudRef.current !== solicitud) return;
      setError(err?.message || "No se pudieron cargar las Assignments");
    } finally {
      if (activoRef.current && solicitudRef.current === solicitud) {
        setCargando(false);
      }
    }
  }, [estado, origenTipo, evento, q, desde, hasta, page, limit, enabled]);

  useEffect(() => {
    activoRef.current = true;
    setCargando(enabled);
    recargar();

    return () => {
      activoRef.current = false;
    };
  }, [recargar, enabled]);

  const recargarSiActivo = useCallback(() => {
    if (enabled) recargar();
  }, [enabled, recargar]);

  useRealtimeEvent("assignment:changed", recargarSiActivo);
  useRealtimeEvent("equipment-incident:changed", recargarSiActivo);
  useRealtimeEvent("connect", recargarSiActivo);

  useEffect(() => {
    const alEnfocar = () => {
      if (document.visibilityState === "visible") recargarSiActivo();
    };

    document.addEventListener("visibilitychange", alEnfocar);
    return () => document.removeEventListener("visibilitychange", alEnfocar);
  }, [recargarSiActivo]);

  return { assignments, resumen, total, cargando, error, recargar };
};
