# Manual de Usuario — Sistema de Gestión Escolar 2026

> **Nota para entrega final:** Inserte las capturas de pantalla de cada módulo sobre la URL pública desplegada en los espacios indicados.

## 1. Inicio de Sesión
- URL de acceso: `http://localhost:3000` *(o URL pública asignada)*.
- Ingrese su **Correo Electrónico** y **Contraseña** y presione **Iniciar Sesión**.
- Credenciales de prueba:
  - **Secretaría:** `secretaria@escuela.edu` / `123456`
  - **Docente:** `docente@escuela.edu` / `123456`

*(Espacio para captura: Pantalla de inicio de sesión)*

---

## 2. Perfil Secretaría

Al iniciar sesión como **Secretaría**, verá los 4 indicadores del Dashboard (*Estudiantes Activos, Matrículas 2026, Ingresos Recaudados, Promedio Académico*) y 6 pestañas:

1. **1. Estudiantes (CRUD):**
   - Complete identidad, nombres, apellidos, fecha de nacimiento, encargado y teléfono, y presione **Guardar Estudiante**.
   - Use **Editar** para modificar datos y **Baja** para desactivar un estudiante.
2. **2. Matrículas:**
   - Seleccione estudiante, grado y monto, y presione **Matricular**. El sistema valida el cupo máximo del grado y vincula automáticamente las materias.
   - Use **Editar** para cambiar monto o estado (`Activa` / `Retirada`) y **Eliminar** si no posee pagos.
3. **3. Caja y Pagos:**
   - Seleccione una matrícula activa, ingrese concepto, monto (`> 0`) y método (`Efectivo`, `Transferencia`, `Tarjeta`), y presione **Cobrar**.
   - Use **Editar** para corregir un recibo o **Anular** para eliminarlo.
4. **4. Usuarios:**
   - Registre nuevos usuarios asignando rol (`Secretaría` o `Docente`), edite sus datos o desactívelos *(el sistema impide desactivar al usuario en sesión)*.
5. **5. Grados y Materias:**
   - Administre grados (nombre, sección, año lectivo, cupo máximo) y materias (nombre, grado y docente asignado).
6. **6. Reportes y Consultas:**
   - Genere los 3 reportes con filtros y totales: **Consulta de Matrículas**, **Consulta de Caja e Ingresos** y **Rendimiento Académico**.
   - Exporte cualquier reporte a **Excel** o **PDF** con los botones correspondientes.

*(Espacio para capturas: Panel de Secretaría, CRUDs y pestaña de Reportes)*

---

## 3. Perfil Docente

Al iniciar sesión como **Docente**:
1. Seleccione el **Grado / Sección** en el menú desplegable.
2. Consulte la **Lista Oficial de Estudiantes Matriculados** (exportable a Excel o impresión/PDF).
3. En **Cuadro de Calificaciones (0 - 100)**, ingrese las notas de **I, II, III y IV Parcial** y presione **Guardar**. El promedio final se calcula automáticamente.

*(Espacio para captura: Panel Docente y cuadro de calificaciones)*
