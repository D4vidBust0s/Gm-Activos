import { api } from "./client";

export const assignmentsApi = {
  getAll: (params, config) =>
    api.get("/equipment-assignments", { ...config, params }).then((r) => r.data),
  release: (id, payload, config) =>
    api.patch(`/equipment-assignments/${id}/liberar`, payload, config).then((r) => r.data),
};
