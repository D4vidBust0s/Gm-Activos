import { useCallback, useEffect, useState } from 'react';

import {
  categoriesApi,
  locationsApi,
  subcategoriesApi,
} from '../api/equipmentCatalogs';
import { useRealtimeEvent } from './useRealtimeEvent';

/** Categorías, subcategorías y ubicaciones con actualización en tiempo real. */
export const useEquipmentCatalogs = () => {
  const [categorias, setCategorias] = useState([]);
  const [subcategorias, setSubcategorias] = useState([]);
  const [ubicaciones, setUbicaciones] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);

  const recargar = useCallback(async () => {
    try {
      setError(null);
      const [listaCategorias, listaSubcategorias, listaUbicaciones] =
        await Promise.all([
          categoriesApi.getAll(),
          subcategoriesApi.getAll(),
          locationsApi.getAll(),
        ]);

      setCategorias(Array.isArray(listaCategorias) ? listaCategorias : []);
      setSubcategorias(
        Array.isArray(listaSubcategorias) ? listaSubcategorias : []
      );
      setUbicaciones(Array.isArray(listaUbicaciones) ? listaUbicaciones : []);
    } catch (err) {
      setError(err?.message || 'No se pudieron cargar los catálogos');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    recargar();
  }, [recargar]);

  useRealtimeEvent('equipment-categories:changed', recargar);
  useRealtimeEvent('equipment-subcategories:changed', recargar);
  useRealtimeEvent('equipment-locations:changed', recargar);

  return {
    categorias,
    subcategorias,
    ubicaciones,
    cargando,
    error,
    recargar,
  };
};
