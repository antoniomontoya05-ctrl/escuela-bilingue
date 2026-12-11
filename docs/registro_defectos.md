# Registro de Defectos Encontrados y Correcciones — Sprint 7

| ID | Módulo / Archivo | Descripción del defecto | Severidad | Corrección aplicada | Estado |
|---|---|---|---|---|---|
| DEF-01 | `database/escuela_db.sql` | Error de sintaxis SQL en línea 3 (`db_escuela` suelto) y discrepancia entre nombre `db_escuela` y `DB_NAME=escuela_db` en `.env`. | Alta | Se eliminó la línea inválida y se unificó el script a `escuela_db`. | Corregido |
| DEF-02 | `database/escuela_db.sql` | El hash bcrypt de los usuarios de prueba correspondía a `"secret"` en lugar de `"123456"`, impidiendo iniciar sesión. | Alta | Se generó y actualizó un hash bcrypt válido para `"123456"`. | Corregido |
| DEF-03 | `backend/controllers/secretariaController.js` | `matricularEstudiante` y `guardarNotas` carecían de manejo completo de errores (`try/catch`) y validación de existencia/tipos numéricos. | Media | Se centralizaron validaciones en `backend/utils/validaciones.js` y se agregó `try/catch` en todos los controladores. | Corregido |
| DEF-04 | `backend/controllers/secretariaController.js` | Al crear una materia nueva para un grado que ya tenía alumnos matriculados, no se creaban sus filas en `notas` (ej. Noveno Grado). | Alta | `crearMateria` ahora ejecuta `INSERT IGNORE INTO notas` para todas las matrículas activas de ese grado. | Corregido |
| DEF-05 | `frontend/dashboard.html` | Las tablas de datos no estaban envueltas en `.table-responsive`, causando desbordamiento horizontal en pantallas de teléfono. | Media | Se envolvieron todas las tablas en `.table-responsive` y se ajustó la navegación de pestañas para móvil. | Corregido |
