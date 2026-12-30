CREATE DATABASE IF NOT EXISTS escuela_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE escuela_db;
CREATE TABLE roles (
    id_rol INT AUTO_INCREMENT PRIMARY KEY,
    nombre_rol VARCHAR(50) NOT NULL UNIQUE
);

CREATE TABLE usuarios (
    id_usuario INT AUTO_INCREMENT PRIMARY KEY,
    nombre_completo VARCHAR(100) NOT NULL,
    email VARCHAR(100) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    id_rol INT NOT NULL,
    estado TINYINT(1) DEFAULT 1,
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (id_rol) REFERENCES roles(id_rol)
);

CREATE TABLE grados (
    id_grado INT AUTO_INCREMENT PRIMARY KEY,
    nombre_grado VARCHAR(50) NOT NULL,
    seccion VARCHAR(10) NOT NULL,
    anio_lectivo INT NOT NULL,
    cupo_maximo INT DEFAULT 35
);

CREATE TABLE materias (
    id_materia INT AUTO_INCREMENT PRIMARY KEY,
    nombre_materia VARCHAR(80) NOT NULL,
    id_grado INT NOT NULL,
    id_docente INT NOT NULL,
    FOREIGN KEY (id_grado) REFERENCES grados(id_grado),
    FOREIGN KEY (id_docente) REFERENCES usuarios(id_usuario)
);

CREATE TABLE estudiantes (
    id_estudiante INT AUTO_INCREMENT PRIMARY KEY,
    identidad VARCHAR(20) NOT NULL UNIQUE,
    nombres VARCHAR(80) NOT NULL,
    apellidos VARCHAR(80) NOT NULL,
    fecha_nacimiento DATE NOT NULL,
    encargado_nombre VARCHAR(100) NOT NULL,
    encargado_telefono VARCHAR(20) NOT NULL,
    estado TINYINT(1) DEFAULT 1
);

CREATE TABLE matriculas (
    id_matricula INT AUTO_INCREMENT PRIMARY KEY,
    id_estudiante INT NOT NULL,
    id_grado INT NOT NULL,
    fecha_matricula DATE NOT NULL,
    monto_matricula DECIMAL(10,2) NOT NULL,
    estado_matricula ENUM('Activa', 'Retirada') DEFAULT 'Activa',
    FOREIGN KEY (id_estudiante) REFERENCES estudiantes(id_estudiante),
    FOREIGN KEY (id_grado) REFERENCES grados(id_grado),
    UNIQUE KEY uk_estudiante_grado (id_estudiante, id_grado)
);

CREATE TABLE pagos (
    id_pago INT AUTO_INCREMENT PRIMARY KEY,
    id_matricula INT NOT NULL,
    concepto VARCHAR(80) NOT NULL,
    monto DECIMAL(10,2) NOT NULL,
    fecha_pago DATETIME DEFAULT CURRENT_TIMESTAMP,
    metodo_pago ENUM('Efectivo', 'Transferencia', 'Tarjeta') NOT NULL,
    recibo_numero VARCHAR(30) NOT NULL UNIQUE,
    FOREIGN KEY (id_matricula) REFERENCES matriculas(id_matricula)
);

CREATE TABLE notas (
    id_nota INT AUTO_INCREMENT PRIMARY KEY,
    id_matricula INT NOT NULL,
    id_materia INT NOT NULL,
    parcial_1 DECIMAL(5,2) DEFAULT 0.00,
    parcial_2 DECIMAL(5,2) DEFAULT 0.00,
    parcial_3 DECIMAL(5,2) DEFAULT 0.00,
    parcial_4 DECIMAL(5,2) DEFAULT 0.00,
    promedio_final DECIMAL(5,2) GENERATED ALWAYS AS ((parcial_1 + parcial_2 + parcial_3 + parcial_4) / 4) STORED,
    FOREIGN KEY (id_matricula) REFERENCES matriculas(id_matricula),
    FOREIGN KEY (id_materia) REFERENCES materias(id_materia),
    UNIQUE KEY uk_matricula_materia (id_matricula, id_materia)
);

CREATE TABLE IF NOT EXISTS auditoria (
    id_auditoria INT AUTO_INCREMENT PRIMARY KEY,
    id_usuario INT NULL,
    usuario_nombre VARCHAR(120) NOT NULL,
    rol VARCHAR(40) NOT NULL,
    accion VARCHAR(30) NOT NULL,
    entidad VARCHAR(50) NOT NULL,
    id_registro INT NULL,
    detalle VARCHAR(255) NULL,
    fecha_hora TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_auditoria_fecha (fecha_hora),
    INDEX idx_auditoria_entidad (entidad)
);

CREATE TABLE IF NOT EXISTS asistencias (
    id_asistencia INT AUTO_INCREMENT PRIMARY KEY,
    id_matricula INT NOT NULL,
    fecha DATE NOT NULL,
    estado ENUM('Presente', 'Ausente', 'Tardanza', 'Justificada') NOT NULL DEFAULT 'Presente',
    observacion VARCHAR(150) NULL,
    id_usuario_registro INT NULL,
    FOREIGN KEY (id_matricula) REFERENCES matriculas(id_matricula),
    UNIQUE KEY uk_matricula_fecha (id_matricula, fecha),
    INDEX idx_asistencia_fecha (fecha)
);

INSERT INTO roles (nombre_rol) VALUES ('Secretaria'), ('Docente'), ('Director');

-- Hash bcrypt para "123456"
INSERT INTO usuarios (nombre_completo, email, password_hash, id_rol) VALUES
('Ana María López (Secretaría)', 'secretaria@escuela.edu', '$2b$10$NX/.fAG2gHVq8Jrl4Z76H.3t3Kp7M4g0trOZpJEBSqQ7IC1YXBwby', 1),
('Prof. Carlos Mendoza', 'docente@escuela.edu', '$2b$10$NX/.fAG2gHVq8Jrl4Z76H.3t3Kp7M4g0trOZpJEBSqQ7IC1YXBwby', 2),
('Dirección General', 'director@escuela.edu', '$2b$10$NX/.fAG2gHVq8Jrl4Z76H.3t3Kp7M4g0trOZpJEBSqQ7IC1YXBwby', 3);

INSERT INTO grados (nombre_grado, seccion, anio_lectivo) VALUES
('Séptimo Grado', 'A', 2026),
('Octavo Grado', 'A', 2026),
('Noveno Grado', 'B', 2026);

INSERT INTO materias (nombre_materia, id_grado, id_docente) VALUES
('Matemáticas', 1, 2),
('Ciencias Naturales', 1, 2),
('Español', 2, 2),
('Inglés', 2, 2),
('Matemáticas', 3, 2),
('Inglés', 3, 2);

INSERT INTO estudiantes (identidad, nombres, apellidos, fecha_nacimiento, encargado_nombre, encargado_telefono) VALUES
('0801-2012-00123', 'Sofía Valentina', 'Castillo', '2012-05-14', 'Roberto Castillo', '9988-7766'),
('0801-2012-00456', 'Mateo Alejandro', 'Reyes', '2012-08-22', 'Elena Reyes', '8877-6655');

INSERT INTO matriculas (id_estudiante, id_grado, fecha_matricula, monto_matricula) VALUES
(1, 1, '2026-02-01', 1500.00),
(2, 1, '2026-02-02', 1500.00);

INSERT INTO pagos (id_matricula, concepto, monto, metodo_pago, recibo_numero) VALUES
(1, 'Matrícula 2026', 1500.00, 'Efectivo', 'REC-0001'),
(1, 'Mensualidad Febrero', 1200.00, 'Transferencia', 'REC-0002');

INSERT INTO notas (id_matricula, id_materia, parcial_1, parcial_2, parcial_3, parcial_4) VALUES
(1, 1, 88.00, 92.00, 90.00, 94.00),
(2, 1, 75.00, 80.00, 78.00, 82.00);
