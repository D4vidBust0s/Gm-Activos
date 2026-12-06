import io from "socket.io-client";

import { REALTIME_URL } from "./client";

/**
 * Conexión compartida para los avisos en vivo de la aplicación (inventario,
 * assignments, operaciones y turnos). El chat mantiene su propia conexión por
 * compatibilidad.
 *
 * La reconexión es agresiva a propósito: la API se reinicia con nodemon varias
 * veces al día y, mientras el socket está caído, se pierden los eventos. Quien
 * escucha debe recargar al recibir "connect" para recuperar ese hueco (lo hacen
 * OperacionesProvider y las pantallas de Operaciones/Assignments).
 */
export const realtimeSocket = io(REALTIME_URL, {
  autoConnect: true,
  reconnection: true,
  reconnectionAttempts: Infinity,
  reconnectionDelay: 500,
  reconnectionDelayMax: 5000,
  timeout: 10000,
});
