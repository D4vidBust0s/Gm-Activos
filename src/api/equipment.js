import { api, API_URL } from "./client";

/**
 * Inventario de GM-Activos: /equipment
 * Las imágenes se sirven por endpoint para no cargar data URLs en los listados.
 */
export const equipmentApi = {
  getAll: (params, config) =>
    api.get("/equipment", { ...config, params }).then((r) => r.data),

  getById: (id, config) =>
    api.get(`/equipment/${id}`, config).then((r) => r.data),

  getResumen: (config) =>
    api.get("/equipment/resumen", config).then((r) => r.data),

  getDisponibilidad: (params, config) =>
    api.get("/equipment/disponibilidad", { ...config, params }).then((r) => r.data),

  /** Comprueba si una placa está libre antes de crear/editar el equipo. */
  checkPlate: (params, config) =>
    api
      .get("/equipment/verificar-placa", { ...config, params })
      .then((r) => r.data),

  create: (payload, config) =>
    api.post("/equipment", payload, config).then((r) => r.data),

  update: (id, payload, config) =>
    api.put(`/equipment/${id}`, payload, config).then((r) => r.data),

  changeState: (id, payload, config) =>
    api.patch(`/equipment/${id}/estado`, payload, config).then((r) => r.data),

  addObservation: (id, payload, config) =>
    api.post(`/equipment/${id}/observaciones`, payload, config).then((r) => r.data),

  updateObservation: (id, observacionId, payload, config) =>
    api
      .put(`/equipment/${id}/observaciones/${observacionId}`, payload, config)
      .then((r) => r.data),

  deleteObservation: (id, observacionId, config) =>
    api
      .delete(`/equipment/${id}/observaciones/${observacionId}`, config)
      .then((r) => r.data),

  addRestriction: (id, payload, config) =>
    api.post(`/equipment/${id}/restricciones`, payload, config).then((r) => r.data),

  updateRestriction: (id, restriccionId, payload, config) =>
    api
      .put(`/equipment/${id}/restricciones/${restriccionId}`, payload, config)
      .then((r) => r.data),

  deleteRestriction: (id, restriccionId, config) =>
    api
      .delete(`/equipment/${id}/restricciones/${restriccionId}`, config)
      .then((r) => r.data),

  getAssignments: (id, config) =>
    api.get(`/equipment/${id}/asignaciones`, config).then((r) => r.data),

  startMaintenance: (id, payload, config) =>
    api
      .post(`/equipment/${id}/mantenimientos`, payload, {
        timeout: 60000,
        ...config,
      })
      .then((r) => r.data),

  finishMaintenance: (id, mantenimientoId, payload, config) =>
    api
      .patch(`/equipment/${id}/mantenimientos/${mantenimientoId}`, payload, config)
      .then((r) => r.data),

  addMaintenanceStep: (id, mantenimientoId, texto, avance, config) =>
    api
      .post(
        `/equipment/${id}/mantenimientos/${mantenimientoId}/pasos`,
        { texto, avance },
        config
      )
      .then((r) => r.data),

  updateMaintenanceStep: (id, mantenimientoId, pasoId, texto, avance, config) =>
    api
      .put(
        `/equipment/${id}/mantenimientos/${mantenimientoId}/pasos/${pasoId}`,
        { texto, avance },
        config
      )
      .then((r) => r.data),

  deleteMaintenanceStep: (id, mantenimientoId, pasoId, config) =>
    api
      .delete(
        `/equipment/${id}/mantenimientos/${mantenimientoId}/pasos/${pasoId}`,
        config
      )
      .then((r) => r.data),

  addFollowupNote: (id, mantenimientoId, texto, config) =>
    api
      .post(
        `/equipment/${id}/mantenimientos/${mantenimientoId}/seguimiento/notas`,
        { texto },
        config
      )
      .then((r) => r.data),

  getFollowups: (config) =>
    api.get("/equipment/seguimientos", config).then((r) => r.data),

  getMaintenanceAttachments: (id, mantenimientoId, config) =>
    api
      .get(`/equipment/${id}/mantenimientos/${mantenimientoId}/adjuntos`, config)
      .then((r) => r.data),

  addMaintenanceAttachments: (
    id,
    mantenimientoId,
    adjuntos,
    pasoId = null,
    config
  ) =>
    api
      .post(
        `/equipment/${id}/mantenimientos/${mantenimientoId}/adjuntos`,
        { adjuntos, pasoId },
        { timeout: 60000, ...config }
      )
      .then((r) => r.data),

  updateMaintenanceAttachment: (id, mantenimientoId, adjuntoId, payload, config) =>
    api
      .put(
        `/equipment/${id}/mantenimientos/${mantenimientoId}/adjuntos/${adjuntoId}`,
        payload,
        { timeout: 60000, ...config }
      )
      .then((r) => r.data),

  deleteMaintenanceAttachment: (id, mantenimientoId, adjuntoId, config) =>
    api
      .delete(
        `/equipment/${id}/mantenimientos/${mantenimientoId}/adjuntos/${adjuntoId}`,
        config
      )
      .then((r) => r.data),

  closeMaintenanceFollowup: (id, mantenimientoId, nota, config) =>
    api
      .patch(
        `/equipment/${id}/mantenimientos/${mantenimientoId}/seguimiento`,
        { nota },
        config
      )
      .then((r) => r.data),

  /** Pausa justificada: renueva 48 h la ventana de "sin avance". */
  pauseMaintenance: (id, mantenimientoId, payload, config) =>
    api
      .post(
        `/equipment/${id}/mantenimientos/${mantenimientoId}/pausa`,
        payload,
        config
      )
      .then((r) => r.data),
};

/** URL absoluta del archivo de un adjunto de mantenimiento. */
export const maintenanceAttachmentSrc = (
  equipoId,
  mantenimientoId,
  adjuntoId,
  descargar = false
) => {
  const ruta = `/equipment/${equipoId}/mantenimientos/${mantenimientoId}/adjuntos/${adjuntoId}/archivo`;
  return `${API_URL}${ruta}${descargar ? "?descargar=1" : ""}`;
};

/** URL absoluta de la imagen (full o thumb) de un equipo serializado. */
export const imagenEquipoSrc = (equipo, size = "thumb") => {
  const ruta =
    size === "thumb"
      ? equipo?.imagen?.miniaturaUrl ?? equipo?.imagen?.url
      : equipo?.imagen?.url ?? equipo?.imagen?.miniaturaUrl;

  return ruta ? `${API_URL}${ruta}` : "";
};
