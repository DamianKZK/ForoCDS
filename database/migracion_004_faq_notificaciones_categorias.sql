-- Migración 004: preguntas frecuentes (FAQ) alimentadas desde la base,
-- tabla de notificaciones (si no existe) y categorías nuevas.
-- Se puede ejecutar más de una vez sin romper nada, EXCEPTO el ALTER TABLE
-- de posts: si ya tiene la columna en_faq, ese bloque marcará error y se omite.

USE forocds;

-- 1) Notificaciones (RF5). En entornos donde ya existe (por ejemplo tu base local) no hace nada.
CREATE TABLE IF NOT EXISTS notificaciones (
  id INT AUTO_INCREMENT PRIMARY KEY,
  usuario_id INT NOT NULL,
  post_id INT NULL,
  mensaje VARCHAR(255) NOT NULL,
  leida TINYINT(1) NOT NULL DEFAULT 0,
  fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_notif_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE,
  CONSTRAINT fk_notif_post FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 2) Preguntas frecuentes (RF3 y RF4): el admin agrega una consulta resuelta al listado.
ALTER TABLE posts
  ADD COLUMN en_faq TINYINT(1) NOT NULL DEFAULT 0,
  ADD COLUMN fecha_faq DATETIME NULL;

-- 3) Categorías extra (RF2). INSERT IGNORE evita duplicados porque nombre es UNIQUE.
INSERT IGNORE INTO categorias (nombre, descripcion) VALUES
  ('Aulas', 'Salones, edificios y horarios de espacios'),
  ('Documentos', 'Constancias, kárdex y otros documentos'),
  ('Becas', 'Convocatorias y apoyos económicos');
