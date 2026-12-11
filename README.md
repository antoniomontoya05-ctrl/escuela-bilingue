# Sistema de Gestión Escolar (Matrícula, Pagos y Notas) — III Parcial

Aplicación web desarrollada en **Node.js (Express)**, **MySQL** y **Bootstrap 5** bajo arquitectura en capas / MVC, cubriendo los **Sprints 1 a 8** de Ingeniería de Software I.

## Arquitectura y Estructura del Proyecto

```text
├── .github/workflows/ci.yml        # Pruebas automáticas en GitHub Actions
├── backend/
│   ├── config/db.js                # Conexión MySQL (pool)
│   ├── controllers/                # Lógica de negocio (Auth, Secretaría, Docente, Reportes)
│   ├── middlewares/authMiddleware.js # Verificación JWT y permisos por rol
│   ├── routes/apiRoutes.js         # Definición de rutas REST (/api/*)
│   ├── utils/validaciones.js       # Reglas de negocio y cálculos reutilizables
│   ├── .env.example                # Plantilla de variables de entorno
│   └── server.js                   # Servidor Express
├── database/
│   └── escuela_db.sql              # Esquema de 8 tablas y datos de prueba
├── docs/
│   ├── control_cambios_y_cierre.md # Control de cambios y cierre III Parcial
│   ├── manual_tecnico.md           # Instalación y despliegue en servidor
│   ├── manual_usuario.md           # Manual de usuario por rol
│   ├── matriz_pruebas.md           # Matriz de casos de prueba (CP-01 a CP-09)
│   └── registro_defectos.md        # Registro de defectos y correcciones
├── frontend/
│   ├── app.js                      # Lógica de cliente, CRUDs, reportes y exportación
│   ├── dashboard.html              # Panel principal responsive (Secretaría y Docente)
│   └── index.html                  # Inicio de sesión
├── tests/
│   ├── unitarias.test.js           # Pruebas unitarias (node:test)
│   └── funcionales.test.js         # Pruebas funcionales HTTP (node:test)
└── package.json
```

## Módulos y Funcionalidades

- **Seguridad:** Inicio de sesión con JWT, contraseñas con hash `bcrypt`, y 2 roles (`Secretaria` y `Docente`).
- **CRUDs completos (Secretaría):** Estudiantes, Matrículas (validando cupo máximo y vinculación automática de materias), Pagos, Usuarios, Grados y Materias.
- **Gestión Académica (Docente):** Lista oficial por grado y registro de calificaciones (0–100) con cálculo automático de promedio.
- **Salidas y Reportes:** Dashboard con 4 indicadores KPI y 3 reportes con filtros, totales calculados y exportación a **Excel (`.xlsx`)** y **PDF (`.pdf`)**.
- **Calidad:** Pruebas unitarias y funcionales (`npm test`), diseño responsive y CI con GitHub Actions.

## Instalación Local

1. **Base de datos:** Inicia MySQL (XAMPP o local) e importa [database/escuela_db.sql](database/escuela_db.sql).
2. **Variables de entorno:** Copia `backend/.env.example` a `backend/.env` y configura tus credenciales de MySQL y `JWT_SECRET`.
3. **Dependencias y ejecución:**
   ```bash
   npm install
   npm start
   ```
   Abre `http://localhost:3000`.
4. **Pruebas automatizadas:**
   ```bash
   npm test
   ```

## Credenciales de Prueba

- **Rol Secretaría:** `secretaria@escuela.edu` | Contraseña: `123456`
- **Rol Docente:** `docente@escuela.edu` | Contraseña: `123456`
