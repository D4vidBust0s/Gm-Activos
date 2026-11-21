import { api } from "./client";

/**
 * Autenticación compartida con GM Citytv: /auth
 *
 * Es la misma colección de usuarios de la API corporativa. GM-Activos no crea
 * usuarios propios; solo valida el rol del almacén después del login.
 */
export const authApi = {
  login: (usuario, password) =>
    api.post("/auth/login", { usuario, password }).then((r) => r.data),

  getUsers: (config) => api.get("/auth/users", config).then((r) => r.data),

  updateUser: (id, payload, config) =>
    api.put(`/auth/user/${id}`, payload, config).then((r) => r.data),
};
