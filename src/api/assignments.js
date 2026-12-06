import { api } from "./client";

/**
 * Assignments (custodia de equipos): /assignments
 *
 * Una Assignment es distinta de una reserva (/equipment-assignments): la
 * reserva bloquea una franja, la custodia bloquea el equipo hasta la descarga.
 */
export const assignmentsApi = {
  getConfig: (config) =>
    api.get("/assignments/config", config).then((r) => r.data),

  getAll: (params, config) =>
    api.get("/assignments", { ...config, params }).then((r) => r.data),

  getEvents: (params, config) =>
    api.get("/assignments/eventos", { ...config, params }).then((r) => r.data),

  getEligibleOrigins: (params, config) =>
    api.get("/assignments/elegibles", { ...config, params }).then((r) => r.data),

  getEligibleOrigin: (origenTipo, origenId, config) =>
    api
      .get(`/assignments/elegibles/${origenTipo}/${origenId}`, config)
      .then((r) => r.data),

  getById: (id, config) =>
    api.get(`/assignments/${id}`, config).then((r) => r.data),

  getAddableEquipment: (id, params, config) =>
    api
      .get(`/assignments/${id}/equipos-disponibles`, { ...config, params })
      .then((r) => r.data),

  addEquipment: (id, payload, config) =>
    api
      .post(`/assignments/${id}/equipos`, payload, config)
      .then((r) => r.data),

  addAdicional: (id, payload, config) =>
    api
      .post(`/assignments/${id}/adicionales`, payload, config)
      .then((r) => r.data),

  removeAdicional: (id, adicionalId, config) =>
    api
      .delete(`/assignments/${id}/adicionales/${adicionalId}`, config)
      .then((r) => r.data),

  create: (payload, config) =>
    api.post("/assignments", payload, config).then((r) => r.data),

  accept: (id, payload, config) =>
    api.post(`/assignments/${id}/aceptar`, payload, config).then((r) => r.data),

  retry: (id, config) =>
    api
      .post(`/assignments/${id}/reintentar-verificacion`, {}, config)
      .then((r) => r.data),

  download: (id, payload, config) =>
    api
      .post(`/assignments/${id}/descargar`, payload, config)
      .then((r) => r.data),

  cancel: (id, payload, config) =>
    api.post(`/assignments/${id}/anular`, payload, config).then((r) => r.data),
};
