import { api } from "./client";

/**
 * Servicio de solo lectura para el planner.
 *
 * Solo se exponen métodos GET. La pantalla de consulta no debe tener forma de
 * crear, actualizar o eliminar turnos, ausencias o sustituciones.
 */

const get = (url, config) => api.get(url, config).then((response) => response.data);

const conParams = (config, params) => ({
  ...config,
  params: { ...config?.params, ...params },
});

export const plannerApi = {
  groups: (config) => get("/groups", config),

  payroll: (config) => get("/payroll", config),

  /** Turnos guardados de un día: ?daykey=<ISO medianoche local> */
  shiftsDelDia: (daykey, config) =>
    get("/shifts/daykey", conParams(config, { daykey })),

  programs: (config) => get("/programs", config),

  /** Eventos aprobados del día. El backend espera una fecha ISO completa. */
  programmersDelDia: (fecha, config) =>
    get("/programmer", conParams(config, { fecha, soloAprobados: true })),

  stacks: (config) => get("/stacks", config),

  substitutions: (config) => get("/substitutions", config),

  ausencias: {
    permissions: (config) => get("/permissions", config),
    breaks: (config) => get("/breaks", config),
    incapacitys: (config) => get("/incapacitys", config),
    recess: (config) => get("/recess", config),
    licenses: (config) => get("/licenses", config),
    compensatories: (config) => get("/compensatories", config),
  },
};
