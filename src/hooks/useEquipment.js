import { useCallback, useEffect, useRef, useState } from 'react';

import { equipmentApi } from '../api/equipment';
import { resumenDesdeEquipos } from '../utils/equipmentView';
import { useRealtimeEvent } from './useRealtimeEvent';

/**
 * Listado y resumen del inventario. Se recarga cuando otro usuario cambia un
 * equipo (socket) o cuando cambian los filtros.
 */
export const useEquipment = (filtros = {}) => {
  const {
    q = '',
    categoriaId = '',
    subcategoriaId = '',
    ubicacionId = '',
    estado = '',
    motivoInactivo = '',
    custodia = '',
    enabled = true,
  } = filtros;

  const [equipos, setEquipos] = useState([]);
  const [resumen, setResumen] = useState(null);
  const [cargando, setCargando] = useState(enabled);
  const [error, setError] = useState(null);
  const activoRef = useRef(true);
  const solicitudRef = useRef(0);

  const recargar = useCallback(async () => {
    const solicitud = solicitudRef.current + 1;
    solicitudRef.current = solicitud;

    if (!enabled) {
      setEquipos([]);
      setResumen(null);
      setError(null);
      setCargando(false);
      return;
    }

    try {
      setError(null);

      const params = {};
      if (q.trim()) params.q = q.trim();
      if (categoriaId) params.categoriaId = categoriaId;
      if (subcategoriaId) params.subcategoriaId = subcategoriaId;
      if (ubicacionId) params.ubicacionId = ubicacionId;
      if (estado) params.estado = estado;
      if (motivoInactivo) params.motivoInactivo = motivoInactivo;
      if (custodia) params.custodia = custodia;

      const [lista, datosResumen] = await Promise.all([
        equipmentApi.getAll(params),
        equipmentApi.getResumen(),
      ]);

      if (!activoRef.current || solicitudRef.current !== solicitud) return;

      const equiposLista = Array.isArray(lista) ? lista : [];
      setEquipos(equiposLista);
      setResumen(datosResumen ?? resumenDesdeEquipos(equiposLista));
    } catch (err) {
      if (!activoRef.current || solicitudRef.current !== solicitud) return;
      setError(err?.message || 'No se pudo cargar el inventario');
    } finally {
      if (activoRef.current && solicitudRef.current === solicitud) {
        setCargando(false);
      }
    }
  }, [
    q,
    categoriaId,
    subcategoriaId,
    ubicacionId,
    estado,
    motivoInactivo,
    custodia,
    enabled,
  ]);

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

  useRealtimeEvent('equipment:changed', recargarSiActivo);
  useRealtimeEvent('equipment-assignment:changed', recargarSiActivo);
  useRealtimeEvent('connect', recargarSiActivo);

  return { equipos, resumen, cargando, error, recargar };
};
