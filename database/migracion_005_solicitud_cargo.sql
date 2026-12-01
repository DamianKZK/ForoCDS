-- Migración 005: solicitud de acceso como comité o coordinador.
-- Al registrarse, una persona puede pedir el cargo; queda como alumno hasta que un
-- administrador lo apruebe (o rechace) desde Administración → Usuarios.

USE forocds;

ALTER TABLE usuarios
  ADD COLUMN cargo_solicitado ENUM('comite','coordinador') NULL DEFAULT NULL;
