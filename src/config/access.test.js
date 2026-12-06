import assert from "node:assert/strict";
import { test } from "node:test";

import { ROLES_ALMACEN, esRolAlmacen, usuarioPermitido } from "./access.js";

test("el único rol de almacén es Almacenista", () => {
  assert.deepEqual(ROLES_ALMACEN, ["Almacenista"]);
});

test("la grafía heredada del rol no tiene acceso", () => {
  assert.equal(esRolAlmacen({ rol: "Almacenista" }), true);
  assert.equal(esRolAlmacen({ rol: "almacenista" }), true);
  assert.equal(esRolAlmacen({ rol: "Almaceneista" }), false);
  assert.equal(usuarioPermitido({ rol: "Almaceneista" }), false);
});

test("un rol de gestión sigue rechazado", () => {
  assert.equal(usuarioPermitido({ rol: "Administrador" }), false);
  assert.equal(usuarioPermitido(null), false);
});
