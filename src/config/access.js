/**
 * Control de acceso de GM-Activos.
 *
 * GM-Activos es el sistema del almacén: solo entra el rol Almacenista
 * (se tolera `Almaceneista` por datos antiguos). Los roles gestores de
 * GM Citytv ya no tienen acceso. Ver D-032.
 */

export const ROL_CANONICO = "Almacenista";

export const ROLES_ALMACEN = [ROL_CANONICO, "Almaceneista"];

export const ROLES_GESTORES = [
  "Administrador",
  "Admin",
  "Superadmin",
  "Ingeniero",
  "Coordinador",
  "Jefe",
];

const normalizarRol = (valor) => String(valor ?? "").trim().toLowerCase();

/** ¿El rol del usuario pertenece al almacén? */
export const esRolAlmacen = (usuario) =>
  ROLES_ALMACEN.some((rol) => normalizarRol(rol) === normalizarRol(usuario?.rol));

/** ¿El rol del usuario es gestor de GM Citytv? (solo para explicar el rechazo) */
export const esRolGestor = (usuario) =>
  ROLES_GESTORES.some((rol) => normalizarRol(rol) === normalizarRol(usuario?.rol));

/** Sesión utilizable en GM-Activos: exclusivamente el almacén. */
export const usuarioPermitido = (usuario) =>
  Boolean(usuario) && esRolAlmacen(usuario);

/** Solo el almacén ve las herramientas personales y el chat. */
export const puedeUsarHerramientas = (usuario) => esRolAlmacen(usuario);

/** Lee y valida la sesión guardada en el navegador. */
export const leerSesionPermitida = () => {
  try {
    const guardado = localStorage.getItem("userAuth");
    if (!guardado) return null;

    const usuario = JSON.parse(guardado);
    return usuarioPermitido(usuario) ? usuario : null;
  } catch {
    return null;
  }
};
