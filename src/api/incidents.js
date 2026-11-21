import { api } from "./client";

/** Casos especiales de equipos: /equipment-incidents */
export const incidentsApi = {
  getAll: (params, config) =>
    api
      .get("/equipment-incidents", { ...config, params })
      .then((r) => r.data),

  getById: (id, config) =>
    api.get(`/equipment-incidents/${id}`, config).then((r) => r.data),

  addNote: (id, texto, config) =>
    api
      .post(`/equipment-incidents/${id}/notas`, { texto }, config)
      .then((r) => r.data),

  close: (id, payload, config) =>
    api
      .patch(`/equipment-incidents/${id}/cerrar`, payload, config)
      .then((r) => r.data),
};
