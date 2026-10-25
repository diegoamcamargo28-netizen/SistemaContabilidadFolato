USE folatokfe_db;

-- 1) Finalidad en los movimientos (ejecutar una sola vez)
ALTER TABLE movimientos
  ADD COLUMN IF NOT EXISTS finalidad ENUM('corporativa','didactica','emocional') NULL AFTER estado;

-- 2) Propuesta para guardar recetas y lotes en la base de datos
CREATE TABLE IF NOT EXISTS tamanos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  diametro_cm TINYINT NOT NULL UNIQUE,
  factor_area DECIMAL(6,3) NOT NULL            -- diametro^2 / 25
);
INSERT IGNORE INTO tamanos (diametro_cm, factor_area) VALUES (5,1.000),(6,1.440),(7,1.960),(8,2.560);

CREATE TABLE IF NOT EXISTS ingredientes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(80) NOT NULL,
  grupo ENUM('masa','relleno','cobertura','colorante','decoracion') NOT NULL,
  unidad ENUM('g','ml','u') NOT NULL,
  costo_unitario DECIMAL(12,4) NOT NULL,        -- costo por g, ml o unidad
  activo TINYINT(1) DEFAULT 1
);

CREATE TABLE IF NOT EXISTS receta_ingredientes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  ingrediente_id INT NOT NULL,
  cantidad_lote DECIMAL(10,2) NOT NULL,         -- cantidad para un lote de 30 en 5 cm
  escala ENUM('fija','area') NOT NULL DEFAULT 'fija',
  FOREIGN KEY (ingrediente_id) REFERENCES ingredientes(id)
);

CREATE TABLE IF NOT EXISTS lotes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  fecha DATE NOT NULL,
  tamano_id INT NOT NULL,
  finalidad ENUM('corporativa','didactica','emocional') NOT NULL,
  galletas INT NOT NULL DEFAULT 30,
  costo_directo DECIMAL(12,2) NOT NULL,
  costo_indirecto DECIMAL(12,2) NOT NULL,
  precio_unitario DECIMAL(10,2) NOT NULL,
  FOREIGN KEY (tamano_id) REFERENCES tamanos(id)
);
