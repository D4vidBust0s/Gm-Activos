import { useEffect, useRef } from 'react';

import { realtimeSocket } from '../api/realtime';

/**
 * Suscribe un handler al socket compartido y lo limpia al desmontar.
 *
 * `event` puede ser un nombre o una lista de nombres. Para evitar volver a
 * suscribirse en cada render, la lista debe ser una constante del módulo (no un
 * arreglo creado dentro del componente).
 *
 * El handler se guarda en una ref: así la suscripción es estable aunque la
 * función cambie de identidad en cada render. Antes, cada render hacía
 * `off` + `on` y un evento que llegara justo en ese hueco se perdía.
 */
export const useRealtimeEvent = (event, handler) => {
  const handlerRef = useRef(handler);

  // Se actualiza en cada render; el listener lee siempre la versión vigente.
  handlerRef.current = handler;

  useEffect(() => {
    if (!event) return undefined;

    const eventos = Array.isArray(event) ? event.filter(Boolean) : [event];
    if (eventos.length === 0) return undefined;

    const despachar = (...args) => {
      const actual = handlerRef.current;
      if (typeof actual === 'function') actual(...args);
    };

    eventos.forEach((nombre) => realtimeSocket.on(nombre, despachar));

    return () => {
      eventos.forEach((nombre) => realtimeSocket.off(nombre, despachar));
    };
  }, [event]);
};
