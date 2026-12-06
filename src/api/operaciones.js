import { api } from "./client";

/**
 * Operaciones: tablero de pendientes y entrega de turno entre almacenistas.
 *
 * Los pendientes son la fuente única del tablero y de las reglas de bloqueo;
 * el acta congela lo que el saliente deja abierto y sus observaciones.
 */
export const operacionesApi = {
  getResumen: (config) =>
    api.get("/operaciones/resumen", config).then((r) => r.data),

  getPendientes: (params, config) =>
    api.get("/operaciones/pendientes", { ...config, params }).then((r) => r.data),

  getDesempeno: (params, config) =>
    api.get("/operaciones/desempeno", { ...config, params }).then((r) => r.data),

  getTurnoActual: (config) =>
    api.get("/operaciones/turno-actual", config).then((r) => r.data),

  getTurnos: (params, config) =>
    api.get("/operaciones/turnos", { ...config, params }).then((r) => r.data),

  getTurno: (id, config) =>
    api.get(`/operaciones/turnos/${id}`, config).then((r) => r.data),

  getActa: (id, config) =>
    api.get(`/operaciones/turnos/${id}/acta`, config).then((r) => r.data),

  crearTurno: (payload, config) =>
    api.post("/operaciones/turnos", payload, config).then((r) => r.data),

  actualizarItem: (id, itemId, payload, config) =>
    api
      .patch(`/operaciones/turnos/${id}/items/${itemId}`, payload, config)
      .then((r) => r.data),

  recibirTurno: (id, payload, config) =>
    api
      .post(`/operaciones/turnos/${id}/recibir`, payload, config)
      .then((r) => r.data),

  cerrarTurno: (id, payload, config) =>
    api
      .post(`/operaciones/turnos/${id}/cerrar`, payload, config)
      .then((r) => r.data),

  anularTurno: (id, payload, config) =>
    api
      .post(`/operaciones/turnos/${id}/anular`, payload, config)
      .then((r) => r.data),

  autorizar: (payload, config) =>
    api.post("/operaciones/autorizaciones", payload, config).then((r) => r.data),
};
