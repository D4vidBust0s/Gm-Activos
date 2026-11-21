import { useEffect } from 'react';

import { realtimeSocket } from '../api/realtime';

/**
 * Suscribe un handler al socket compartido y lo limpia al desmontar.
 *
 * `event` puede ser un nombre o una lista de nombres. Para evitar volver a
 * suscribirse en cada render, la lista debe ser una constante del módulo (no un
 * arreglo creado dentro del componente).
 */
export const useRealtimeEvent = (event, handler) => {
  useEffect(() => {
    if (!event || typeof handler !== 'function') return undefined;

    const eventos = Array.isArray(event) ? event.filter(Boolean) : [event];

    eventos.forEach((nombre) => realtimeSocket.on(nombre, handler));

    return () => {
      eventos.forEach((nombre) => realtimeSocket.off(nombre, handler));
    };
  }, [event, handler]);
};
