# Documento de Cierre y Control de Cambios — III Parcial

## 1. Control de Cambios al Diseño

| N.º | Fecha | Elemento del diseño | Cambio | Justificación | Aprobado por |
|---|---|---|---|---|---|
| CC-01 | 2026-12-10 | Pestaña 5: Grados y Materias | Se agregaron formularios y rutas CRUD para `grados` y `materias`, con vinculación automática de `notas` al crear materias. | Completar las 8+ pantallas de entrada y permitir asignar materias a grados nuevos (ej. Noveno) sin SQL manual. | Equipo / Docente |
| CC-02 | 2026-12-10 | Pestaña 6: Reportes y Consultas | Se agregaron 3 endpoints `/api/reportes/*` con filtros, resúmenes calculados y exportación a PDF (`jsPDF`) además de Excel. | Cumplir con las salidas filtradas, totales y exportación PDF/Excel del Sprint 6. | Equipo / Docente |
| CC-03 | 2026-12-10 | Módulo de Validaciones y Pruebas | Se extrajo `backend/utils/validaciones.js` y se agregó suite `tests/*.test.js` + GitHub Actions CI. | Cumplir con pruebas unitarias, funcionales y calidad del Sprint 7. | Equipo / Docente |

## 2. Resumen de Cumplimiento de Sprints (5 a 8)

- **Sprint 5 — Módulos completos:** 8 pantallas/formularios de entrada, 6 módulos con CRUD completo (Estudiantes, Matrículas, Pagos, Usuarios, Grados, Materias), validaciones en frontend y backend, y reglas de negocio activas.
- **Sprint 6 — Salidas del sistema:** Dashboard con 4 indicadores KPI y 3 reportes con filtros, totales y exportación a Excel y PDF.
- **Sprint 7 — Calidad:** 11 pruebas automatizadas (`npm test`) pasando al 100%, matriz de casos de prueba, registro de defectos corregidos y diseño responsive.
- **Sprint 8 — Cierre:** Manual de usuario, manual técnico de despliegue, README completo y flujo de CI en GitHub Actions. Pendiente únicamente publicar el despliegue desde `main` con la URL pública del servidor elegido.

## 3. Declaración de Uso de Inteligencia Artificial

En cumplimiento con los lineamientos del III Parcial, se declara el uso de asistentes de IA (Antigravity / Gemini) como apoyo para:
- Diagnóstico de estructura del proyecto y configuración de base de datos local.
- Implementación de rutas CRUD faltantes, filtros de reportes, exportación PDF y validaciones centralizadas.
- Redacción de pruebas unitarias/funcionales (`node:test`), flujo de CI y documentación técnica.

Todo el código y documentación fue revisado, probado y verificado por los integrantes del equipo.
