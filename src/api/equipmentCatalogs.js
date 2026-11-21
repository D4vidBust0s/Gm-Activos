import { api, API_URL } from "./client";

export const categoriesApi = {
  getAll: (config) => api.get("/equipment-categories", config).then((r) => r.data),
  create: (payload, config) =>
    api.post("/equipment-categories", payload, config).then((r) => r.data),
  update: (id, payload, config) =>
    api.put(`/equipment-categories/${id}`, payload, config).then((r) => r.data),
  removeImage: (id, config) =>
    api.delete(`/equipment-categories/${id}/imagen`, config).then((r) => r.data),
  remove: (id, config) =>
    api.delete(`/equipment-categories/${id}`, config).then((r) => r.data),
};

export const subcategoriesApi = {
  getAll: (params, config) =>
    api.get("/equipment-subcategories", { ...config, params }).then((r) => r.data),
  create: (payload, config) =>
    api.post("/equipment-subcategories", payload, config).then((r) => r.data),
  update: (id, payload, config) =>
    api.put(`/equipment-subcategories/${id}`, payload, config).then((r) => r.data),
  removeImage: (id, config) =>
    api.delete(`/equipment-subcategories/${id}/imagen`, config).then((r) => r.data),
  remove: (id, config) =>
    api.delete(`/equipment-subcategories/${id}`, config).then((r) => r.data),
};

export const locationsApi = {
  getAll: (config) => api.get("/equipment-locations", config).then((r) => r.data),
  create: (payload, config) =>
    api.post("/equipment-locations", payload, config).then((r) => r.data),
  update: (id, payload, config) =>
    api.put(`/equipment-locations/${id}`, payload, config).then((r) => r.data),
  remove: (id, config) =>
    api.delete(`/equipment-locations/${id}`, config).then((r) => r.data),
};

const srcDesdeRuta = (ruta) => (ruta ? `${API_URL}${ruta}` : "");

export const imagenCategoriaSrc = (categoria, size = "thumb") => {
  const ruta =
    size === "thumb"
      ? categoria?.imagen?.miniaturaUrl ?? categoria?.imagen?.url
      : categoria?.imagen?.url ?? categoria?.imagen?.miniaturaUrl;
  return srcDesdeRuta(ruta);
};

export const imagenSubcategoriaSrc = (subcategoria, size = "thumb") => {
  const ruta =
    size === "thumb"
      ? subcategoria?.imagen?.miniaturaUrl ?? subcategoria?.imagen?.url
      : subcategoria?.imagen?.url ?? subcategoria?.imagen?.miniaturaUrl;
  return srcDesdeRuta(ruta);
};
