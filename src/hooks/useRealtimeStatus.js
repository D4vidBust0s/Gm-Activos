import { useEffect, useState } from 'react';

import { realtimeSocket } from '../api/realtime';

/**
 * Indica si el socket compartido está conectado. Se usa para que la pantalla
 * pueda avisar si el tiempo real está activo o si solo queda el sondeo.
 */
export const useRealtimeStatus = () => {
  const [conectado, setConectado] = useState(() =>
    Boolean(realtimeSocket.connected)
  );

  useEffect(() => {
    const alConectar = () => setConectado(true);
    const alDesconectar = () => setConectado(false);

    realtimeSocket.on('connect', alConectar);
    realtimeSocket.on('disconnect', alDesconectar);
    realtimeSocket.on('connect_error', alDesconectar);

    setConectado(Boolean(realtimeSocket.connected));

    return () => {
      realtimeSocket.off('connect', alConectar);
      realtimeSocket.off('disconnect', alDesconectar);
      realtimeSocket.off('connect_error', alDesconectar);
    };
  }, []);

  return conectado;
};
